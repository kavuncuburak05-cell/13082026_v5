import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type PIIType = "email" | "phone" | "tckn" | "iban" | "credit_card" | "ip";

const TEXT_LIKE_EXT = [".txt", ".md", ".csv", ".json", ".log", ".text"];

function isTextLike(file: File): boolean {
  const name = file.name.toLowerCase();
  if (TEXT_LIKE_EXT.some((e) => name.endsWith(e))) return true;
  return (file.type || "").startsWith("text/");
}

function isValidTCKN(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 11) return false;
  if (digits[0] === "0") return false;
  const n = digits.split("").map((d) => parseInt(d, 10));
  const oddSum = n[0] + n[2] + n[4] + n[6] + n[8];
  const evenSum = n[1] + n[3] + n[5] + n[7];
  const tenth = (oddSum * 7 - evenSum) % 10;
  if (tenth < 0 || tenth !== n[9]) return false;
  const firstTen = n.slice(0, 10).reduce((a, b) => a + b, 0);
  return firstTen % 10 === n[10];
}

function luhnCheck(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = parseInt(digits[i], 10);
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

interface Detector {
  type: PIIType;
  regex: RegExp;
  validate?: (match: string) => boolean;
  replacement: string;
}

const DETECTORS: Detector[] = [
  {
    type: "email",
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: "[REDACTED_EMAIL]",
  },
  {
    type: "iban",
    regex: /\bTR\d{2}[ ]?(?:\d{4}[ ]?){5}\d{2}\b/gi,
    replacement: "[REDACTED_IBAN]",
  },
  {
    type: "credit_card",
    regex: /\b(?:\d[ -]?){13,19}\b/g,
    validate: luhnCheck,
    replacement: "[REDACTED_CARD]",
  },
  {
    type: "tckn",
    regex: /\b[1-9]\d{10}\b/g,
    validate: isValidTCKN,
    replacement: "[REDACTED_TCKN]",
  },
  {
    type: "phone",
    regex: /(?:\+90|0)?[ ]?\(?5\d{2}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}\b/g,
    replacement: "[REDACTED_PHONE]",
  },
  {
    type: "ip",
    regex: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\b/g,
    replacement: "[REDACTED_IP]",
  },
];

function redactPII(text: string, enabledTypes: PIIType[] | null) {
  const counts: Record<PIIType, number> = {
    email: 0, phone: 0, tckn: 0, iban: 0, credit_card: 0, ip: 0,
  };
  const enabled = enabledTypes && enabledTypes.length > 0 ? new Set(enabledTypes) : null;
  let redacted = text;
  for (const det of DETECTORS) {
    if (enabled && !enabled.has(det.type)) continue;
    redacted = redacted.replace(det.regex, (m) => {
      if (det.validate && !det.validate(m)) return m;
      counts[det.type]++;
      return det.replacement;
    });
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { redactedText: redacted, counts, totalRedactions: total };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      }
    );

    const supabaseService = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const { data: userProfile, error: profileError } = await supabaseClient
      .from("user_profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    if (profileError || !userProfile) {
      throw new Error("User profile not found");
    }

    const { data: tenant, error: tenantError } = await supabaseService
      .from("tenants")
      .select("elevenlabs_api_key, vapi_api_key, enable_pii_redaction, pii_redaction_types")
      .eq("id", userProfile.tenant_id)
      .single();

    if (tenantError || !tenant) {
      throw new Error("Tenant not found");
    }

    const formData = await req.formData();
    const agentId = formData.get("agent_id") as string;
    const platform = formData.get("platform") as string;
    const elevenlabsAgentId = formData.get("elevenlabs_agent_id") as string;
    const vapiAssistantId = formData.get("vapi_assistant_id") as string;
    let file = formData.get("file") as File;
    const tenantId = (formData.get("tenant_id") as string) || userProfile.tenant_id;

    if (!agentId || !platform || !file) {
      throw new Error("Missing required fields: agent_id, platform, or file");
    }

    let redactionAudit: {
      counts: Record<PIIType, number>;
      totalRedactions: number;
      originalSizeChars: number;
    } | null = null;

    if (tenant.enable_pii_redaction && isTextLike(file)) {
      const originalText = await file.text();
      const enabledTypes = (tenant.pii_redaction_types as PIIType[] | null) ?? null;
      const result = redactPII(originalText, enabledTypes);
      if (result.totalRedactions > 0) {
        file = new File(
          [result.redactedText],
          file.name,
          { type: file.type || "text/plain" }
        );
        redactionAudit = {
          counts: result.counts,
          totalRedactions: result.totalRedactions,
          originalSizeChars: originalText.length,
        };
      }
    }

    console.log("Uploading document:", {
      agentId,
      platform,
      elevenlabsAgentId,
      vapiAssistantId,
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
      redactionsApplied: redactionAudit?.totalRedactions ?? 0,
    });

    let documentId: string;
    let platformResult: any;

    if (platform === "elevenlabs") {
      const elevenlabsApiKey = tenant.elevenlabs_api_key;
      if (!elevenlabsApiKey) {
        throw new Error("ElevenLabs API key not configured");
      }
      if (!elevenlabsAgentId) {
        throw new Error("ElevenLabs agent ID is required");
      }

      const isTextFile = file.type.includes("text") || file.name.endsWith(".txt") || file.name.endsWith(".md");
      let elevenlabsResponse;

      if (isTextFile) {
        const fileContent = await file.text();
        elevenlabsResponse = await fetch(
          "https://api.elevenlabs.io/v1/convai/knowledge-base/text",
          {
            method: "POST",
            headers: {
              "xi-api-key": elevenlabsApiKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              text: fileContent,
              name: file.name,
            }),
          }
        );
      } else {
        const uploadFormData = new FormData();
        uploadFormData.append("file", file);
        uploadFormData.append("name", file.name);

        elevenlabsResponse = await fetch(
          "https://api.elevenlabs.io/v1/convai/knowledge-base/file",
          {
            method: "POST",
            headers: {
              "xi-api-key": elevenlabsApiKey,
            },
            body: uploadFormData,
          }
        );
      }

      if (!elevenlabsResponse.ok) {
        const error = await elevenlabsResponse.text();
        console.error("ElevenLabs API error:", error);
        throw new Error(`Failed to upload to ElevenLabs: ${error}`);
      }

      const elevenlabsData = await elevenlabsResponse.json();
      documentId = elevenlabsData.id;

      const getAgentResponse = await fetch(
        `https://api.elevenlabs.io/v1/convai/agents/${elevenlabsAgentId}`,
        {
          method: "GET",
          headers: {
            "xi-api-key": elevenlabsApiKey,
          },
        }
      );

      let existingKnowledgeBase = [];
      if (getAgentResponse.ok) {
        const agentData = await getAgentResponse.json();
        existingKnowledgeBase = agentData?.conversation_config?.agent?.prompt?.knowledge_base || [];
      }

      const docType = isTextFile ? "text" : "file";
      const newDocument = {
        type: docType,
        name: file.name,
        id: elevenlabsData.id,
        usage_mode: "auto",
      };

      const updatedKnowledgeBase = [...existingKnowledgeBase, newDocument];

      const addToAgentResponse = await fetch(
        `https://api.elevenlabs.io/v1/convai/agents/${elevenlabsAgentId}`,
        {
          method: "PATCH",
          headers: {
            "xi-api-key": elevenlabsApiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            conversation_config: {
              agent: {
                prompt: {
                  knowledge_base: updatedKnowledgeBase,
                },
              },
            },
          }),
        }
      );

      if (!addToAgentResponse.ok) {
        const error = await addToAgentResponse.text();
        throw new Error(`Failed to add document to agent: ${error}`);
      }

      platformResult = await addToAgentResponse.json();
    } else if (platform === "vapi") {
      const vapiApiKey = tenant.vapi_api_key;
      if (!vapiApiKey) {
        throw new Error("VAPI API key not configured");
      }
      if (!vapiAssistantId) {
        throw new Error("VAPI assistant ID is required");
      }

      const uploadFormData = new FormData();
      uploadFormData.append("file", file);

      const vapiResponse = await fetch(
        "https://api.vapi.ai/file",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${vapiApiKey}`,
          },
          body: uploadFormData,
        }
      );

      if (!vapiResponse.ok) {
        const error = await vapiResponse.text();
        console.error("VAPI API error:", error);
        throw new Error(`Failed to upload to VAPI: ${error}`);
      }

      const vapiData = await vapiResponse.json();
      documentId = vapiData.id;
      console.log("VAPI file uploaded:", vapiData);

      const getAssistantResponse = await fetch(
        `https://api.vapi.ai/assistant/${vapiAssistantId}`,
        {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${vapiApiKey}`,
          },
        }
      );

      if (!getAssistantResponse.ok) {
        throw new Error("Failed to get assistant details");
      }

      const assistantData = await getAssistantResponse.json();
      const existingModel = assistantData?.model || {};
      const existingKnowledgeBase = existingModel?.knowledgeBase?.fileIds || [];
      const updatedKnowledgeBase = [...existingKnowledgeBase, vapiData.id];

      const updatedModel = {
        ...existingModel,
        knowledgeBase: {
          provider: "canonical",
          fileIds: updatedKnowledgeBase,
        },
      };

      const updateAssistantResponse = await fetch(
        `https://api.vapi.ai/assistant/${vapiAssistantId}`,
        {
          method: "PATCH",
          headers: {
            "Authorization": `Bearer ${vapiApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: updatedModel,
          }),
        }
      );

      if (!updateAssistantResponse.ok) {
        const error = await updateAssistantResponse.text();
        console.error("VAPI assistant update error:", error);
        throw new Error(`Failed to add document to assistant: ${error}`);
      }

      platformResult = await updateAssistantResponse.json();
      console.log("VAPI assistant updated with file");
    } else {
      throw new Error(`Unsupported platform: ${platform}`);
    }

    const { data: document, error: insertError } = await supabaseClient
      .from("agent_knowledge_base")
      .insert({
        agent_id: agentId,
        document_name: file.name,
        document_content: null,
        document_type: file.type || "application/octet-stream",
        elevenlabs_document_id: platform === "elevenlabs" ? documentId : null,
        vapi_document_id: platform === "vapi" ? documentId : null,
        file_size: file.size,
        uploaded_by: user.id,
        tenant_id: tenantId || null,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Supabase insert error:", insertError);
      throw new Error(`Failed to save document metadata: ${insertError.message}`);
    }

    if (redactionAudit && tenantId) {
      try {
        await supabaseService.from("pii_redaction_audit").insert({
          tenant_id: tenantId,
          user_id: user.id,
          file_name: file.name,
          file_type: file.type || "unknown",
          file_size_chars: redactionAudit.originalSizeChars,
          redaction_summary: redactionAudit.counts,
          total_redactions: redactionAudit.totalRedactions,
          context: "agent_knowledge_base_edge",
        });
      } catch (auditErr) {
        console.error("PII audit log failed (non-blocking):", auditErr);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        document,
        platform_result: platformResult,
        pii_redaction: redactionAudit
          ? {
              applied: true,
              total_redactions: redactionAudit.totalRedactions,
              counts: redactionAudit.counts,
            }
          : { applied: false },
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error uploading document:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
