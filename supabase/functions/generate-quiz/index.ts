import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const MAX_TRANSCRIPT_CHARS = 12000;
const MAX_PER_SESSION_CHARS = 2000;

async function callGemini(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const body = {
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
    },
  };

  const models = ["gemini-2.5-flash-preview-05-20", "gemini-2.5-flash"];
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
      const parts = result.candidates?.[0]?.content?.parts;
      if (!parts || parts.length === 0) {
        lastError = `Gemini ${model} empty parts`;
        continue;
      }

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

async function callGroq(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 8192,
    }),
  });
  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`Groq ${response.status}: ${errBody.slice(0, 200)}`);
  }
  const result = await response.json();
  return result.choices[0].message.content;
}

async function callOpenAI(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 8192,
    }),
  });
  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`OpenAI ${response.status}: ${errBody.slice(0, 200)}`);
  }
  const result = await response.json();
  return result.choices[0].message.content;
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

    const anonClient = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const {
      data: { user },
      error: authError,
    } = await anonClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { tenantId, agentId, assignmentId, userId, questionCount, language } =
      await req.json();

    if (!tenantId || !agentId) {
      return new Response(
        JSON.stringify({ error: "Missing tenantId or agentId" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const [tenantRes, agentRes] = await Promise.all([
      supabase
        .from("tenants")
        .select("groq_api_key, openai_api_key, gemini_api_key")
        .eq("id", tenantId)
        .maybeSingle(),
      supabase
        .from("ai_agents")
        .select("name, name_tr, task_properties, scoring_criteria")
        .eq("id", agentId)
        .maybeSingle(),
    ]);

    const tenant = tenantRes.data;
    const agent = agentRes.data;
    if (!tenant) {
      return new Response(JSON.stringify({ error: "Tenant not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const hasAnyKey = tenant.gemini_api_key || tenant.groq_api_key || tenant.openai_api_key;
    if (!hasAnyKey) {
      return new Response(
        JSON.stringify({
          error:
            "No API key configured. Please add a Gemini, Groq, or OpenAI API key.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let sessionQuery = supabase
      .from("roleplay_sessions")
      .select("transcript")
      .eq("tenant_id", tenantId)
      .eq("agent_id", agentId)
      .eq("status", "completed")
      .not("transcript", "is", null)
      .order("completed_at", { ascending: false })
      .limit(15);

    if (assignmentId) {
      sessionQuery = sessionQuery.eq("assignment_id", assignmentId);
    }

    if (userId) {
      sessionQuery = sessionQuery.eq("user_id", userId);
    }

    const { data: sessions } = await sessionQuery;

    if (!sessions || sessions.length === 0) {
      return new Response(
        JSON.stringify({
          error:
            language === "tr"
              ? "Bu asistanla tamamlanm\u0131\u015f g\u00f6r\u00fc\u015fme bulunamad\u0131"
              : "No completed sessions found for this agent",
        }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const perSessionLimit = Math.min(
      MAX_PER_SESSION_CHARS,
      Math.floor(MAX_TRANSCRIPT_CHARS / sessions.length)
    );

    const transcriptTexts = sessions
      .map((s: any, idx: number) => {
        if (!s.transcript || !Array.isArray(s.transcript)) return "";
        const full = s.transcript
          .map((t: { role: string; text: string }) => `[${t.role}]: ${t.text}`)
          .join("\n");
        if (full.length <= perSessionLimit) return `[Session ${idx + 1}]\n${full}`;
        const half = Math.floor(perSessionLimit / 2);
        return `[Session ${idx + 1}]\n${full.slice(0, half)}\n...\n${full.slice(-half)}`;
      })
      .filter(Boolean)
      .join("\n\n");

    const truncatedTranscripts = transcriptTexts.slice(0, MAX_TRANSCRIPT_CHARS);

    const qCount = Math.min(Math.max(questionCount || 10, 3), 30);
    const lang = language === "tr" ? "Turkish" : "English";

    const scoringInfo = agent?.scoring_criteria
      ? "\nScoring criteria: " +
        (agent.scoring_criteria as any[])
          .map((c: any) => c.name)
          .join(", ")
      : "";

    const taskInfo = agent?.task_properties
      ? "\nScenario context: " + agent.task_properties.slice(0, 300)
      : "";

    const systemPrompt = `You are an expert quiz creator. Create ${qCount} quiz questions in ${lang} based on roleplay/training session transcripts.

Test understanding of: key concepts, best practices, communication techniques, product/service knowledge, customer handling, critical decision points.${scoringInfo}${taskInfo}

Return ONLY valid JSON: {"questions": [...]}

Each question must have:
- "question_text": string in ${lang}
- "question_type": "multiple_choice" or "true_false"
- "options": [{text: string, isCorrect: boolean}] - exactly ONE correct. 4 options for MC, 2 for TF.
- "explanation": brief explanation in ${lang}
- "points": 10

Mix: ~70% multiple_choice, ~30% true_false. Questions must be derived from transcript content.`;

    const userPrompt = `Create ${qCount} quiz questions from these ${sessions.length} training session transcripts:\n\n${truncatedTranscripts}`;

    let analysisText = "";
    const errors: string[] = [];

    // Prioritize Gemini (same model as analyze-roleplay-session)
    if (tenant.gemini_api_key) {
      try {
        analysisText = await callGemini(tenant.gemini_api_key, systemPrompt, userPrompt);
      } catch (e) {
        errors.push(`Gemini: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    if (!analysisText && tenant.groq_api_key) {
      try {
        analysisText = await callGroq(tenant.groq_api_key, systemPrompt, userPrompt);
      } catch (e) {
        errors.push(`Groq: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    if (!analysisText && tenant.openai_api_key) {
      try {
        analysisText = await callOpenAI(tenant.openai_api_key, systemPrompt, userPrompt);
      } catch (e) {
        errors.push(`OpenAI: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    if (!analysisText) {
      return new Response(
        JSON.stringify({
          error: errors.length > 0
            ? `All AI providers failed: ${errors.join("; ")}`
            : "AI returned empty result",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let parsed;
    try {
      const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No JSON found");
      }
    } catch {
      return new Response(
        JSON.stringify({ error: "Failed to parse AI response" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const questions = parsed.questions || [];

    const validatedQuestions = questions.map((q: any, idx: number) => {
      const options = (q.options || []).map((o: any) => ({
        text: o.text || "",
        isCorrect: !!o.isCorrect,
      }));

      const hasCorrect = options.some((o: any) => o.isCorrect);
      if (!hasCorrect && options.length > 0) {
        options[0].isCorrect = true;
      }

      return {
        question_text: q.question_text || q.question || "",
        question_type: q.question_type || "multiple_choice",
        options,
        correct_answer: q.correct_answer || "",
        explanation: q.explanation || "",
        points: q.points || 10,
        sort_order: idx,
      };
    });

    return new Response(
      JSON.stringify({ questions: validatedQuestions }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Internal server error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
