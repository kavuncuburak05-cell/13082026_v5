import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ScoringCriterion {
  name: string;
  description: string;
  maxScore: number;
}

async function callGroq(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.2,
      max_tokens: 4096,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`Groq error ${response.status}: ${errBody.slice(0, 150)}`);
  }
  const result = await response.json();
  return result.choices?.[0]?.message?.content || "";
}

async function callOpenAI(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.2,
      max_tokens: 4096,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`OpenAI error ${response.status}: ${errBody.slice(0, 150)}`);
  }
  const result = await response.json();
  return result.choices?.[0]?.message?.content || "";
}

async function callGemini(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  // Use Gemini 2.5 flash with systemInstruction for reliable JSON
  const body = {
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
    },
  };

  const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
  let lastError = "";

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        lastError = `Gemini ${model} ${response.status}: ${errBody.slice(0, 150)}`;
        continue;
      }

      const result = await response.json();

      // Gemini 2.5 can have multiple parts (thinking + response)
      const parts = result.candidates?.[0]?.content?.parts;
      if (!parts || parts.length === 0) {
        lastError = `Gemini ${model} empty parts`;
        continue;
      }

      // Get the last text part (actual response, not thinking)
      let text = "";
      for (let i = parts.length - 1; i >= 0; i--) {
        if (parts[i].text) {
          text = parts[i].text;
          break;
        }
      }

      if (!text) {
        lastError = `Gemini ${model} no text in parts`;
        continue;
      }

      return text;
    } catch (e) {
      lastError = e instanceof Error ? e.message : `Gemini ${model} failed`;
    }
  }
  throw new Error(lastError || "All Gemini models failed");
}

function extractJson(rawText: string): any {
  if (!rawText || !rawText.trim()) return null;

  let text = rawText.trim();

  // Remove BOM
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

  // Remove markdown fences (various patterns)
  text = text.replace(/^```(?:json)?\s*\n?/gim, "").replace(/\n?```\s*$/gim, "");
  text = text.trim();

  // Strategy 1: direct parse
  try { return JSON.parse(text); } catch { /* */ }

  // Strategy 2: extract between first { and last }
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;

  const extracted = text.slice(firstBrace, lastBrace + 1);
  try { return JSON.parse(extracted); } catch { /* */ }

  // Strategy 3: fix trailing commas
  const noTrailingCommas = extracted.replace(/,\s*([}\]])/g, "$1");
  try { return JSON.parse(noTrailingCommas); } catch { /* */ }

  // Strategy 4: remove control characters except whitespace
  const noControl = noTrailingCommas.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
  try { return JSON.parse(noControl); } catch { /* */ }

  // Strategy 5: escape unescaped newlines in string values
  const escapedNewlines = noControl.replace(/(?<=:\s*"[^"]*)\n/g, "\\n");
  try { return JSON.parse(escapedNewlines); } catch { /* */ }

  // Strategy 6: brute force - extract key fields via regex
  try {
    const simpleObj: any = {};
    const qualityMatch = noControl.match(/"qualityScore"\s*:\s*(\d+)/);
    if (qualityMatch) simpleObj.qualityScore = parseInt(qualityMatch[1]);
    const summaryMatch = noControl.match(/"summary"\s*:\s*"([^"]{0,500})"/);
    if (summaryMatch) simpleObj.summary = summaryMatch[1];
    // Try to extract responseQuality
    const rqMatch = noControl.match(/"responseQuality"\s*:\s*\{([^}]+)\}/);
    if (rqMatch) {
      try {
        simpleObj.responseQuality = JSON.parse(`{${rqMatch[1]}}`);
      } catch { /* */ }
    }
    // Try to extract criteriaEvaluation block
    const ceStart = noControl.indexOf('"criteriaEvaluation"');
    if (ceStart !== -1) {
      let depth = 0; let start = -1;
      for (let i = ceStart; i < noControl.length; i++) {
        if (noControl[i] === '{') { if (start === -1) start = i; depth++; }
        else if (noControl[i] === '}') { depth--; if (depth === 0 && start !== -1) { try { simpleObj.criteriaEvaluation = JSON.parse(noControl.slice(start, i + 1)); } catch { /* */ } break; } }
      }
    }
    if (simpleObj.qualityScore !== undefined) return simpleObj;
  } catch { /* */ }

  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const anonClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await anonClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { sessionId, tenantId, agentId, transcript, language } = await req.json();

    if (!sessionId || !tenantId || !transcript || transcript.length === 0) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const [tenantRes, agentRes] = await Promise.all([
      supabase
        .from("tenants")
        .select("groq_api_key, openai_api_key, gemini_api_key, resend_api_key, session_report_email, tenant_name")
        .eq("id", tenantId)
        .maybeSingle(),
      supabase
        .from("ai_agents")
        .select("name, name_tr, task_properties, scoring_criteria, analysis_prompt, analysis_language, analysis_channel")
        .eq("id", agentId)
        .maybeSingle(),
    ]);

    const tenant = tenantRes.data;
    const agent = agentRes.data;
    if (!tenant) {
      return new Response(
        JSON.stringify({ error: "Tenant not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const hasAnyKey = tenant.gemini_api_key || tenant.groq_api_key || tenant.openai_api_key;
    if (!hasAnyKey) {
      return new Response(
        JSON.stringify({ error: "No API key configured." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const analysisLang = agent?.analysis_language || language || "tr";
    const analysisChannel = agent?.analysis_channel || "user";
    const langNames: Record<string, string> = {
      tr: "Turkish", en: "English", de: "German", fr: "French",
      es: "Spanish", ar: "Arabic", ru: "Russian", pt: "Portuguese",
    };
    const langName = langNames[analysisLang] || "English";

    const fullTranscriptText = transcript
      .map((t: { role: string; text: string }) => `[${t.role}]: ${t.text}`)
      .join("\n");

    let transcriptText: string;
    let channelNote = "";
    if (analysisChannel === "user") {
      const filtered = transcript.filter((t: { role: string }) => t.role === "user");
      transcriptText = filtered.length > 0
        ? filtered.map((t: { role: string; text: string }) => `[user]: ${t.text}`).join("\n")
        : fullTranscriptText;
      channelNote = "Evaluate ONLY the user's performance.";
    } else if (analysisChannel === "assistant") {
      const filtered = transcript.filter((t: { role: string }) => t.role === "assistant");
      transcriptText = filtered.length > 0
        ? filtered.map((t: { role: string; text: string }) => `[assistant]: ${t.text}`).join("\n")
        : fullTranscriptText;
      channelNote = "Evaluate ONLY the assistant's performance.";
    } else {
      transcriptText = fullTranscriptText;
    }

    // Build scoring criteria section
    const scoringCriteria = agent?.scoring_criteria as ScoringCriterion[] | null;
    const hasScoringCriteria = Array.isArray(scoringCriteria) && scoringCriteria.length > 0;
    const totalMaxScore = hasScoringCriteria
      ? scoringCriteria.reduce((sum: number, c: ScoringCriterion) => sum + (c.maxScore || 0), 0)
      : 0;

    const hasTaskProps = !!(agent?.task_properties?.trim());
    const hasAnalysisPrompt = !!(agent?.analysis_prompt?.trim());
    const hasCriteria = hasTaskProps || hasScoringCriteria;

    // Build criteria list for prompt
    let criteriaList = "";
    if (hasScoringCriteria) {
      criteriaList = scoringCriteria!.map((c, i) =>
        `${i + 1}. "${c.name}" (max ${c.maxScore} pts)${c.description ? " - " + c.description : ""}`
      ).join("\n");
    }

    // Build the system prompt in a clearer, more structured way
    const promptParts: string[] = [
      `You are a training analyst. Respond ONLY with valid JSON. Write all text in ${langName}.`,
    ];

    if (channelNote) promptParts.push(channelNote);

    // Include custom analysis_prompt if defined
    if (hasAnalysisPrompt) {
      promptParts.push(`\nAnalysis instructions from scenario designer:\n${agent!.analysis_prompt!.trim()}`);
    }

    if (hasTaskProps) {
      promptParts.push(`\nScenario context:\n${agent!.task_properties!.trim()}`);
    }

    if (hasScoringCriteria) {
      promptParts.push(`\nYou MUST evaluate EXACTLY these ${scoringCriteria!.length} criteria (total ${totalMaxScore} pts). Use the EXACT criterion names as given:\n${criteriaList}`);
      promptParts.push(`\nFor EACH criterion above, return an object with these fields:
- "name": use the EXACT name from the list above
- "maxScore": use the EXACT maxScore from the list above
- "score": your score (0 to maxScore)
- "feedback": 1-2 sentence feedback
- "observations": array of 2-3 observations
- "evaluation": a paragraph evaluation
- "transcriptEvidence": array of exact quotes from transcript (or [null] if none)
- "recommendations": array of 2-3 improvement suggestions`);
    } else {
      promptParts.push(`\nIdentify 4-6 evaluation criteria from the conversation. For each: assign a maxScore (total 100), score it, and provide feedback, observations, evaluation, transcriptEvidence, and recommendations.`);
    }

    promptParts.push(`\nReturn this JSON structure:
{
  "qualityScore": <number 0-100>,
  "summary": "<overall summary>",
  "responseQuality": { "clarity": <0-100>, "professionalism": <0-100>, "helpfulness": <0-100>, "efficiency": <0-100> },
  "criteriaEvaluation": {
    "overallCompliance": <0-100>,
    "totalScore": <sum of all criterion scores>,
    "totalMaxScore": ${totalMaxScore || 100},
    "criteria": [ <one object per criterion as described above> ],
    "strengths": ["<strength 1>", "<strength 2>"],
    "gaps": ["<gap 1>", "<gap 2>"]
  }
}`);

    const systemPrompt = promptParts.join("\n");

    // Prepare user prompt with transcript
    const maxChars = 10000;
    let userPrompt: string;
    if (analysisChannel !== "both" && transcriptText !== fullTranscriptText) {
      const contextSlice = fullTranscriptText.slice(0, 4000);
      const evalSlice = transcriptText.slice(0, maxChars - 4000);
      userPrompt = `Context:\n${contextSlice}\n\nEvaluate:\n${evalSlice}`;
    } else {
      userPrompt = transcriptText.slice(0, maxChars);
    }

    // Call AI providers
    let analysisText = "";
    const errors: string[] = [];

    if (tenant.gemini_api_key) {
      try {
        analysisText = await callGemini(tenant.gemini_api_key, systemPrompt, userPrompt);
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "Gemini failed");
      }
    }

    if (!analysisText && tenant.groq_api_key) {
      try {
        analysisText = await callGroq(tenant.groq_api_key, systemPrompt, userPrompt);
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "Groq failed");
      }
    }

    if (!analysisText && tenant.openai_api_key) {
      try {
        analysisText = await callOpenAI(tenant.openai_api_key, systemPrompt, userPrompt);
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "OpenAI failed");
      }
    }

    if (!analysisText) {
      return new Response(
        JSON.stringify({ error: `AI analysis failed. ${errors.join("; ")}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse the JSON response
    const parsedResult = extractJson(analysisText);
    if (!parsedResult) {
      // Return more debug info
      return new Response(
        JSON.stringify({
          error: "Failed to parse AI JSON response",
          rawPreview: analysisText.slice(0, 300),
          rawLength: analysisText.length,
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Post-process criteria evaluation
    if (parsedResult.criteriaEvaluation?.criteria) {
      const transcriptLower = fullTranscriptText.toLowerCase();
      parsedResult.criteriaEvaluation.criteria = parsedResult.criteriaEvaluation.criteria.map((c: any) => {
        if (!c.transcriptEvidence || !Array.isArray(c.transcriptEvidence)) return c;
        const validated = c.transcriptEvidence.map((ev: string | null) => {
          if (!ev || typeof ev !== "string") return null;
          const evTrimmed = ev.trim().replace(/^["']|["']$/g, "");
          if (evTrimmed.length < 5) return null;
          const evLower = evTrimmed.toLowerCase();
          if (transcriptLower.includes(evLower)) return evTrimmed;
          const words = evLower.split(/\s+/).filter((w: string) => w.length > 2);
          if (words.length >= 2) {
            const matchCount = words.filter((w: string) => transcriptLower.includes(w)).length;
            if (matchCount / words.length >= 0.4) return evTrimmed;
          }
          return null;
        });
        return { ...c, transcriptEvidence: validated };
      });
    }

    // Align returned criteria with defined scoring_criteria
    if (hasScoringCriteria && scoringCriteria) {
      const aiCriteria: any[] = parsedResult.criteriaEvaluation?.criteria || [];

      // Normalize: lowercase, trim, strip punctuation/extra spaces, normalize unicode
      const norm = (s: string) => s.normalize("NFC").toLowerCase().trim()
        .replace(/[&]/g, " ").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();

      const alignedCriteria = scoringCriteria.map((sc: ScoringCriterion, idx: number) => {
        const scNorm = norm(sc.name);
        const scWords = scNorm.split(/\s+/).filter((w: string) => w.length > 1);

        // Try positional match first (AI often returns in same order)
        let match = aiCriteria[idx] && aiCriteria[idx].name ? aiCriteria[idx] : null;
        if (match) {
          const mNorm = norm(match.name);
          const mWords = mNorm.split(/\s+/).filter((w: string) => w.length > 1);
          const overlap = scWords.filter((w: string) => mWords.includes(w)).length;
          if (overlap / Math.max(scWords.length, 1) < 0.3) match = null;
        }

        // Fallback: find best match by name similarity
        if (!match) {
          match = aiCriteria.find((ac: any) => {
            if (!ac.name) return false;
            const acNorm = norm(ac.name);
            if (acNorm === scNorm) return true;
            if (acNorm.includes(scNorm) || scNorm.includes(acNorm)) return true;
            const acWords = acNorm.split(/\s+/).filter((w: string) => w.length > 1);
            if (scWords.length === 0) return false;
            const overlap = scWords.filter((w: string) => acWords.includes(w)).length;
            return overlap / scWords.length >= 0.4;
          });
        }
        if (match) {
          return {
            name: sc.name,
            maxScore: sc.maxScore,
            score: Math.min(Number(match.score) || 0, sc.maxScore),
            feedback: match.feedback || "",
            observations: Array.isArray(match.observations) ? match.observations : [],
            evaluation: match.evaluation || "",
            transcriptEvidence: Array.isArray(match.transcriptEvidence) ? match.transcriptEvidence : [null],
            recommendations: Array.isArray(match.recommendations) ? match.recommendations : [],
          };
        }
        return {
          name: sc.name,
          maxScore: sc.maxScore,
          score: 0,
          feedback: "Bu kriter icin degerlendirme yapilamadi / Could not evaluate this criterion",
          observations: [],
          evaluation: "",
          transcriptEvidence: [null],
          recommendations: [],
        };
      });
      if (!parsedResult.criteriaEvaluation) parsedResult.criteriaEvaluation = {};
      parsedResult.criteriaEvaluation.criteria = alignedCriteria;
    }

    // Recompute totals from criteria
    if (parsedResult.criteriaEvaluation?.criteria && parsedResult.criteriaEvaluation.criteria.length > 0) {
      const criteriaArr = parsedResult.criteriaEvaluation.criteria;
      const computedTotal = criteriaArr.reduce((s: number, c: any) => s + (Number(c.score) || 0), 0);
      const computedMax = criteriaArr.reduce((s: number, c: any) => s + (Number(c.maxScore) || 0), 0);
      parsedResult.criteriaEvaluation.totalScore = computedTotal;
      parsedResult.criteriaEvaluation.totalMaxScore = computedMax;
      if (computedMax > 0) {
        parsedResult.qualityScore = Math.round((computedTotal / computedMax) * 100);
        parsedResult.criteriaEvaluation.overallCompliance = parsedResult.qualityScore;
      }
    }

    // If criteria still missing but we have responseQuality, generate basic criteria from it
    if ((!parsedResult.criteriaEvaluation?.criteria || parsedResult.criteriaEvaluation.criteria.length === 0) && parsedResult.responseQuality) {
      const rq = parsedResult.responseQuality;
      const fallbackCriteria = [
        { name: "Clarity", score: rq.clarity || 0, maxScore: 100, feedback: "", observations: [], evaluation: "", transcriptEvidence: [null], recommendations: [] },
        { name: "Professionalism", score: rq.professionalism || 0, maxScore: 100, feedback: "", observations: [], evaluation: "", transcriptEvidence: [null], recommendations: [] },
        { name: "Helpfulness", score: rq.helpfulness || 0, maxScore: 100, feedback: "", observations: [], evaluation: "", transcriptEvidence: [null], recommendations: [] },
        { name: "Efficiency", score: rq.efficiency || 0, maxScore: 100, feedback: "", observations: [], evaluation: "", transcriptEvidence: [null], recommendations: [] },
      ].filter(c => c.score > 0);
      if (fallbackCriteria.length > 0) {
        if (!parsedResult.criteriaEvaluation) parsedResult.criteriaEvaluation = {};
        parsedResult.criteriaEvaluation.criteria = fallbackCriteria;
        const total = fallbackCriteria.reduce((s, c) => s + c.score, 0);
        const maxTotal = fallbackCriteria.reduce((s, c) => s + c.maxScore, 0);
        parsedResult.criteriaEvaluation.totalScore = total;
        parsedResult.criteriaEvaluation.totalMaxScore = maxTotal;
      }
    }

    // Ensure qualityScore exists
    if (parsedResult.qualityScore === undefined || parsedResult.qualityScore === null) {
      const rq = parsedResult.responseQuality;
      if (rq) {
        const vals = [rq.clarity, rq.professionalism, rq.helpfulness, rq.efficiency]
          .filter((v: any) => typeof v === "number");
        if (vals.length > 0) {
          parsedResult.qualityScore = Math.round(
            vals.reduce((a: number, b: number) => a + b, 0) / vals.length
          );
        }
      }
      if (!parsedResult.qualityScore) parsedResult.qualityScore = 50;
    }

    // Save to database
    const { error: updateError } = await supabase
      .from("roleplay_sessions")
      .update({
        quality_score: parsedResult,
        ai_feedback: {
          summary: parsedResult.summary || "",
          analyzedAt: new Date().toISOString(),
        },
      })
      .eq("id", sessionId);

    if (updateError) {
      return new Response(
        JSON.stringify({ error: "Failed to save: " + updateError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Send session report email if configured (fire-and-forget)
    if (tenant.resend_api_key && tenant.session_report_email) {
      try {
        const { data: sessionUser } = await supabase
          .from("user_profiles")
          .select("full_name, email")
          .eq("id", user.id)
          .maybeSingle();

        const criteriaResults = parsedResult.criteriaEvaluation?.criteria?.map((c: any) => ({
          name: c.name,
          score: c.score,
          maxScore: c.maxScore,
          feedback: c.feedback,
        })) || [];

        const reportEmails = tenant.session_report_email
          .split(",")
          .map((e: string) => e.trim())
          .filter((e: string) => e.length > 0);

        const totalScore = criteriaResults.reduce((s: number, c: any) => s + (c.score || 0), 0);
        const totalMax = criteriaResults.reduce((s: number, c: any) => s + (c.maxScore || 0), 0);
        const scorePct = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

        const participantName = sessionUser?.full_name || sessionUser?.email || "Katilimci";
        const agentName = agent?.name_tr || agent?.name || "Senaryo";
        const tenantName = tenant.tenant_name || "SaiPlay";

        const criteriaRowsHtml = criteriaResults.map((c: any) => {
          const pct = c.maxScore > 0 ? Math.round((c.score / c.maxScore) * 100) : 0;
          const color = pct >= 75 ? "#059669" : pct >= 50 ? "#d97706" : "#dc2626";
          return `<tr><td style="padding:10px 12px;border-bottom:1px solid #f3f4f6;color:#374151;font-size:14px;">${c.name}</td><td style="padding:10px 12px;border-bottom:1px solid #f3f4f6;text-align:center;"><span style="color:${color};font-weight:700;">${c.score}</span><span style="color:#9ca3af;">/${c.maxScore}</span></td><td style="padding:10px 12px;border-bottom:1px solid #f3f4f6;color:#6b7280;font-size:13px;">${c.feedback || ""}</td></tr>`;
        }).join("");

        const scoreColor = scorePct >= 75 ? "#059669" : scorePct >= 50 ? "#d97706" : "#dc2626";

        const htmlContent = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"><div style="max-width:700px;margin:40px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.07);"><div style="background:linear-gradient(135deg,#059669,#047857);padding:32px 24px;text-align:center;"><h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Oturum Analiz Raporu</h1><p style="margin:8px 0 0;color:#d1fae5;font-size:14px;">${tenantName}</p></div><div style="padding:32px 24px;"><table style="width:100%;margin-bottom:24px;"><tr><td><p style="margin:0 0 4px;color:#9ca3af;font-size:12px;">Katilimci</p><p style="margin:0;color:#374151;font-size:16px;font-weight:600;">${participantName}</p></td><td><p style="margin:0 0 4px;color:#9ca3af;font-size:12px;">Senaryo</p><p style="margin:0;color:#374151;font-size:16px;font-weight:600;">${agentName}</p></td><td><p style="margin:0 0 4px;color:#9ca3af;font-size:12px;">Tarih</p><p style="margin:0;color:#374151;font-size:16px;font-weight:600;">${new Date().toLocaleDateString("tr-TR")}</p></td></tr></table><div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;"><p style="margin:0 0 8px;color:#6b7280;font-size:14px;">Toplam Puan</p><p style="margin:0;font-size:36px;font-weight:800;color:${scoreColor};">${totalScore}<span style="font-size:18px;color:#9ca3af;">/${totalMax}</span></p><p style="margin:4px 0 0;color:#6b7280;font-size:13px;">(${scorePct}%)</p></div>${parsedResult.summary ? `<div style="margin-bottom:24px;"><h3 style="margin:0 0 8px;color:#374151;font-size:15px;">Ozet</h3><p style="margin:0;color:#6b7280;font-size:14px;line-height:1.6;background:#f9fafb;padding:12px;border-radius:8px;">${parsedResult.summary}</p></div>` : ""}${criteriaRowsHtml ? `<table style="width:100%;border-collapse:collapse;"><thead><tr style="background:#f9fafb;"><th style="padding:10px 12px;text-align:left;font-size:13px;color:#6b7280;border-bottom:2px solid #e5e7eb;">Kriter</th><th style="padding:10px 12px;text-align:center;font-size:13px;color:#6b7280;border-bottom:2px solid #e5e7eb;">Puan</th><th style="padding:10px 12px;text-align:left;font-size:13px;color:#6b7280;border-bottom:2px solid #e5e7eb;">Geri Bildirim</th></tr></thead><tbody>${criteriaRowsHtml}</tbody></table>` : ""}</div><div style="padding:16px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;text-align:center;"><p style="margin:0;color:#9ca3af;font-size:12px;">Bu rapor ${tenantName} SaiPlay tarafindan otomatik gonderilmistir.</p></div></div></body></html>`;

        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${tenant.resend_api_key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "SaiPlay <onboarding@resend.dev>",
            to: reportEmails,
            subject: `Oturum Raporu: ${participantName} - ${agentName} (${scorePct}%)`,
            html: htmlContent,
          }),
        });
      } catch (_) {
        // Email sending should not block the response
      }
    }

    return new Response(
      JSON.stringify({ success: true, qualityScore: parsedResult.qualityScore, summary: parsedResult.summary }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
