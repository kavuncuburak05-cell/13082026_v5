import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface CriterionScore {
  criteria_id: string;
  name: string;
  max_score: number;
  score: number;
  notes: string;
}

interface AnalysisResult {
  transcript: string;
  summary: string;
  sentiment_overall: string;
  total_score: number;
  max_total: number;
  criteria_scores: CriterionScore[];
  keywords: string[];
  recommendations: string[];
}

async function transcribeWithOpenAI(fileBlob: Blob, apiKey: string, filename: string): Promise<string> {
  const form = new FormData();
  form.append("file", fileBlob, filename);
  form.append("model", "whisper-1");
  form.append("response_format", "text");
  form.append("language", "tr");

  const resp = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`OpenAI Whisper failed (${resp.status}): ${errText.slice(0, 300)}`);
  }
  return (await resp.text()).trim();
}

async function transcribeWithGroq(fileBlob: Blob, apiKey: string, filename: string): Promise<string> {
  const form = new FormData();
  form.append("file", fileBlob, filename);
  form.append("model", "whisper-large-v3");
  form.append("response_format", "text");
  form.append("language", "tr");

  const resp = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Groq Whisper failed (${resp.status}): ${errText.slice(0, 300)}`);
  }
  return (await resp.text()).trim();
}

async function scoreWithLLM(
  transcript: string,
  criteria: Array<{ id: string; name: string; description: string; max_score: number }>,
  provider: "openai" | "gemini" | "groq",
  apiKey: string,
): Promise<AnalysisResult> {
  const criteriaText = criteria
    .map((c, i) => `${i + 1}. ${c.name} (max ${c.max_score} puan): ${c.description}`)
    .join("\n");

  const criteriaJsonSchema = criteria
    .map(
      (c) => `{"criteria_id":"${c.id}","name":"${c.name}","max_score":${c.max_score},"score":<0-${c.max_score} arasi tam sayi>,"notes":"<kisa Turkce gerekce>"}`,
    )
    .join(",\n    ");

  const systemPrompt = `Sen deneyimli bir Skip-Level gorusme kalite denetcisisin ve yonetici performans analistisin. Gorusmeyi yonetici (manager) perspektifinden degerlendireceksin -- yonetici ne kadar iyi dinlemis, empati kurmus, kok nedeni bulmaya calismis ve somut cozum uretmis bunlari kontrol et.

KURALLAR:
- Sadece verilen JSON semasina uyan gecerli bir JSON dondur. Aciklama veya markdown ekleme.
- Her kriteri TAMAMEN BAGIMSIZ degerlendir.
- Gerekce yazarken transkriptten SOMUT ORNEKLER goster.
- Sifir (0) puan sadece o kriter icin HIC BIR belirti yoksa ver.
- Skala aciklamasinda verilen aralik disinda puan verme.`;

  const userPrompt = `Asagida bir yonetici-calisan Skip-Level gorusmesinin transkripti ve degerlendirilecek kriterler var. Yoneticinin performansini her kriter icin AYRI AYRI puanla. Her kriter icin gerekce yazarken transkriptten direkt alinti yap.

ONEMLI: "Agent" veya "Calisan" konusan kisidir. "Manager" veya "Yonetici" degerlendirilen kisidir. Yoneticiyi degerlendir.

TRANSKRIPT:
"""
${transcript.slice(0, 15000)}
"""

DEGERLENDIRME KRITERLERI:
${criteriaText}

Her kriter icin MUTLAKA kriter aciklamasindaki kontrol maddelerini tek tek kontrol et ve gerekce kisminda belirt. Aciklamalar Turkce olsun.

Yanit JSON semasi:
{
  "summary": "<gorusmenin 2-3 cumlelik ozeti>",
  "sentiment_overall": "<positive | neutral | negative | mixed>",
  "keywords": ["<5-8 anahtar kelime>"],
  "recommendations": ["<3-5 gelistirme onerisi>"],
  "criteria_scores": [
    ${criteriaJsonSchema}
  ]
}`;

  let rawContent = "";

  if (provider === "openai") {
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!resp.ok) throw new Error(`OpenAI scoring failed (${resp.status}): ${(await resp.text()).slice(0, 300)}`);
    const data = await resp.json();
    rawContent = data.choices?.[0]?.message?.content ?? "";
  } else if (provider === "groq") {
    const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!resp.ok) throw new Error(`Groq scoring failed (${resp.status}): ${(await resp.text()).slice(0, 300)}`);
    const data = await resp.json();
    rawContent = data.choices?.[0]?.message?.content ?? "";
  } else {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
      },
    );
    if (!resp.ok) throw new Error(`Gemini scoring failed (${resp.status}): ${(await resp.text()).slice(0, 300)}`);
    const data = await resp.json();
    rawContent = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    const match = rawContent.match(/\{[\s\S]*\}/);
    if (!match) throw new Error(`LLM did not return JSON: ${rawContent.slice(0, 200)}`);
    parsed = JSON.parse(match[0]);
  }

  const criteriaMap = new Map(criteria.map((c) => [c.id, c]));
  const scores: CriterionScore[] = (parsed.criteria_scores ?? []).map((s: any) => {
    const meta = criteriaMap.get(s.criteria_id);
    const max = meta?.max_score ?? s.max_score ?? 10;
    const raw = Number(s.score) || 0;
    const clamped = Math.max(0, Math.min(max, Math.round(raw)));
    return {
      criteria_id: s.criteria_id,
      name: meta?.name ?? s.name ?? "",
      max_score: max,
      score: clamped,
      notes: String(s.notes ?? "").slice(0, 800),
    };
  });

  const total = scores.reduce((a, b) => a + b.score, 0);
  const maxTotal = criteria.reduce((a, c) => a + c.max_score, 0);

  return {
    transcript: transcript.slice(0, 30000),
    summary: String(parsed.summary ?? ""),
    sentiment_overall: String(parsed.sentiment_overall ?? "neutral"),
    total_score: total,
    max_total: maxTotal,
    criteria_scores: scores,
    keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map(String).slice(0, 20) : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.map(String).slice(0, 10) : [],
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const started = Date.now();

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Create a user-scoped client to extract the authenticated user
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { recording_id } = await req.json();
    if (!recording_id) {
      return new Response(JSON.stringify({ error: "recording_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: recording, error: recErr } = await admin
      .from("screen_recordings")
      .select("id, tenant_id, storage_path, title, mime_type, file_size_bytes, user_id")
      .eq("id", recording_id)
      .maybeSingle();
    if (recErr || !recording) throw new Error("Recording not found");
    if (!recording.storage_path) throw new Error("Kayit dosyasi bulunamadi. Yukleme tamamlanmamis olabilir.");

    // Tenant authorization check
    const { data: callerProfile } = await admin
      .from("user_profiles")
      .select("tenant_id")
      .eq("id", userData.user.id)
      .maybeSingle();
    if (!callerProfile || callerProfile.tenant_id !== recording.tenant_id) {
      return new Response(JSON.stringify({ error: "Bu kayda erisim yetkiniz yok." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: tenant, error: tenantErr } = await admin
      .from("tenants")
      .select("openai_api_key, gemini_api_key, groq_api_key")
      .eq("id", recording.tenant_id)
      .maybeSingle();
    if (tenantErr || !tenant) throw new Error("Tenant not found");

    const openaiKey = (tenant.openai_api_key ?? "").trim();
    const geminiKey = (tenant.gemini_api_key ?? "").trim();
    const groqKey = (tenant.groq_api_key ?? "").trim();

    if (!openaiKey && !geminiKey && !groqKey) {
      throw new Error("Bu tenant icin OpenAI, Gemini veya Groq API anahtari tanimli degil.");
    }

    const { data: criteria, error: critErr } = await admin
      .from("recording_quality_criteria")
      .select("id, name, description, max_score, sort_order")
      .eq("tenant_id", recording.tenant_id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    if (critErr) throw critErr;
    if (!criteria || criteria.length === 0) {
      throw new Error("Bu tenant icin aktif kalite kriteri tanimli degil.");
    }

    const MAX_WHISPER_BYTES = 24 * 1024 * 1024; // 24MB safety margin for Whisper 25MB limit

    // Try audio-only file first (much smaller, always under Whisper limit)
    const videoPath = recording.storage_path;
    const dotIdx = videoPath.lastIndexOf(".");
    const audioPath = dotIdx !== -1
      ? `${videoPath.slice(0, dotIdx)}_audio.webm`
      : `${videoPath}_audio.webm`;

    let fileForWhisper: Blob | null = null;
    let whisperFilename = "recording_audio.webm";
    let whisperMime = "audio/webm";

    // Attempt 1: use the dedicated audio-only file
    const { data: audioSigned } = await admin.storage
      .from("screen-recordings")
      .createSignedUrl(audioPath, 60 * 60);
    if (audioSigned?.signedUrl) {
      const audioResp = await fetch(audioSigned.signedUrl);
      if (audioResp.ok) {
        const audioBlob = await audioResp.blob();
        if (audioBlob.size > 0 && audioBlob.size <= MAX_WHISPER_BYTES) {
          fileForWhisper = new Blob([audioBlob], { type: "audio/webm" });
          whisperFilename = audioPath.split("/").pop() ?? "recording_audio.webm";
          whisperMime = "audio/webm";
        }
      }
    }

    // Attempt 2: fall back to the video file if audio-only not available or empty
    if (!fileForWhisper) {
      const { data: signed, error: signErr } = await admin.storage
        .from("screen-recordings")
        .createSignedUrl(videoPath, 60 * 60);
      if (signErr || !signed?.signedUrl) throw new Error("Video URL olusturulamadi.");

      const videoResp = await fetch(signed.signedUrl);
      if (!videoResp.ok) throw new Error(`Video indirilemedi (${videoResp.status})`);
      const videoBlob = await videoResp.blob();
      const mimeType = recording.mime_type ?? "video/webm";

      if (videoBlob.size > MAX_WHISPER_BYTES) {
        throw new Error(
          `Dosya boyutu (${(videoBlob.size / (1024 * 1024)).toFixed(1)} MB) Whisper API limitini (25 MB) asiyor. Yeni kayit aldiginda ses dosyasi otomatik ayristirilacak. Eski kayitlar icin daha kisa bir kayit deneyin.`
        );
      }

      fileForWhisper = new Blob([videoBlob], { type: mimeType });
      whisperFilename = videoPath.split("/").pop() ?? "recording.webm";
      whisperMime = mimeType;
    }

    let transcript = "";
    let transcriptionProvider = "";
    if (groqKey) {
      try {
        transcript = await transcribeWithGroq(fileForWhisper, groqKey, whisperFilename);
        transcriptionProvider = "groq";
      } catch (e) {
        console.warn("Groq transcription failed, falling back:", (e as Error).message);
      }
    }
    if (!transcript && openaiKey) {
      transcript = await transcribeWithOpenAI(fileForWhisper, openaiKey, whisperFilename);
      transcriptionProvider = "openai";
    }
    if (!transcript) {
      throw new Error("Ses transkripsiyonu icin Groq veya OpenAI anahtari gerekli.");
    }
    if (transcript.length < 5) {
      throw new Error("Transkript bos veya cok kisa. Kayitta konusma tespit edilemedi.");
    }

    let scoringProvider: "openai" | "gemini" | "groq";
    let scoringKey: string;
    if (geminiKey) {
      scoringProvider = "gemini";
      scoringKey = geminiKey;
    } else if (openaiKey) {
      scoringProvider = "openai";
      scoringKey = openaiKey;
    } else {
      scoringProvider = "groq";
      scoringKey = groqKey;
    }

    const analysis = await scoreWithLLM(transcript, criteria, scoringProvider, scoringKey);

    const qualityPercentage = Math.round((analysis.total_score / Math.max(1, analysis.max_total)) * 100);

    const { data: analysisRow, error: analysisErr } = await admin
      .from("recording_ai_analyses")
      .insert({
        tenant_id: recording.tenant_id,
        recording_id: recording.id,
        analysis_type: "quality_scoring",
        status: "completed",
        transcript: analysis.transcript,
        summary: analysis.summary,
        sentiment_overall: analysis.sentiment_overall,
        keywords: analysis.keywords,
        recommendations: analysis.recommendations,
        risk_score: qualityPercentage,
        confidence_score: 0.9,
        processing_time_ms: Date.now() - started,
        emotion_analysis: analysis.criteria_scores.map((cs) => ({
          criteria: cs.name,
          score: cs.score,
          maxScore: cs.max_score,
          percentage: cs.max_score > 0 ? Math.round((cs.score / cs.max_score) * 100) : 0,
          notes: cs.notes,
        })),
      })
      .select("id")
      .maybeSingle();
    if (analysisErr) {
      console.error("Failed to insert analysis:", analysisErr);
    }

    await admin.from("recording_evaluations").delete().eq("recording_id", recording.id).is("evaluator_id", null);

    const evalRows = analysis.criteria_scores.map((s) => ({
      tenant_id: recording.tenant_id,
      recording_id: recording.id,
      criteria_id: s.criteria_id,
      evaluator_id: null,
      score: s.score,
      notes: s.notes,
    }));
    if (evalRows.length > 0) {
      const { error: evalErr } = await admin.from("recording_evaluations").insert(evalRows);
      if (evalErr) console.error("Failed to insert evaluations:", evalErr);
    }

    return new Response(
      JSON.stringify({
        success: true,
        analysis_id: analysisRow?.id ?? null,
        total_score: analysis.total_score,
        max_total: analysis.max_total,
        percentage: Math.round((analysis.total_score / Math.max(1, analysis.max_total)) * 100),
        summary: analysis.summary,
        sentiment: analysis.sentiment_overall,
        criteria_scores: analysis.criteria_scores,
        keywords: analysis.keywords,
        recommendations: analysis.recommendations,
        transcription_provider: transcriptionProvider,
        scoring_provider: scoringProvider,
        processing_time_ms: Date.now() - started,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("analyze-screen-recording error:", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message ?? "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
