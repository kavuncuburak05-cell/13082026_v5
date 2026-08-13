import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AnalysisItem {
  index: number;
  text: string;
  labels: string[];
}

interface AnalysisResult {
  summary: string;
  sentiment: { label: string; score: number; distribution: Record<string, number> };
  categories: { name: string; count: number; percentage: number }[];
  recommendations: string[];
  topIssues: { issue: string; frequency: number; severity: string }[];
  customerInsights: string[];
}

async function callGroq(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: "Sen bir veri analisti ve müşteri deneyimi uzmanısın. Türkçe cevap ver. Sadece JSON döndür." },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 4000,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`Groq error: ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "{}";
}

async function callOpenAI(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "Sen bir veri analisti ve müşteri deneyimi uzmanısın. Türkçe cevap ver. Sadece JSON döndür." },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 4000,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error: ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "{}";
}

async function callGemini(apiKey: string, prompt: string): Promise<string> {
  const model = "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Sen bir veri analisti ve müşteri deneyimi uzmanısın. Türkçe cevap ver. Sadece JSON döndür.\n\n${prompt}` }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 4000, responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) throw new Error(`Gemini error: ${res.status}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { tenantId, items, labeledTopics } = await req.json() as {
      tenantId: string;
      items: AnalysisItem[];
      labeledTopics: string[];
    };

    if (!tenantId || !items?.length) {
      return new Response(
        JSON.stringify({ error: "tenantId and items are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: tenant } = await supabase
      .from("tenants")
      .select("groq_api_key, openai_api_key, gemini_api_key")
      .eq("id", tenantId)
      .maybeSingle();

    if (!tenant) {
      return new Response(
        JSON.stringify({ error: "Tenant not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const sampleSize = Math.min(items.length, 50);
    const sampled = items.length <= sampleSize
      ? items
      : items.sort(() => Math.random() - 0.5).slice(0, sampleSize);

    const labelSummary = labeledTopics.length > 0
      ? `\nMevcut etiketler: ${labeledTopics.join(", ")}`
      : "";

    const dataBlock = sampled.map((item, i) =>
      `[${i + 1}] ${item.labels.length > 0 ? `(Etiketler: ${item.labels.join(", ")}) ` : ""}${item.text.substring(0, 500)}`
    ).join("\n");

    const prompt = `Aşağıdaki ${items.length} adet müşteri mesajı/verisi analiz edildi. ${sampleSize < items.length ? `Toplam ${items.length} kayıttan ${sampleSize} tanesi örneklem olarak seçildi.` : ""}${labelSummary}

VERİ:
${dataBlock}

Bu verileri analiz et ve aşağıdaki JSON formatında sonuç üret:

{
  "summary": "Verilerin genel özeti (3-5 cümle, ana trendleri ve bulguları özetle)",
  "sentiment": {
    "label": "Genel duygu durumu (Pozitif/Negatif/Nötr/Karışık)",
    "score": 0-100 arası puan (50=nötr, 100=çok pozitif, 0=çok negatif),
    "distribution": { "pozitif": yüzde, "negatif": yüzde, "nötr": yüzde }
  },
  "categories": [
    { "name": "Kategori adı", "count": tahmini_sayi, "percentage": yüzde }
  ],
  "recommendations": [
    "Öneri 1 - somut ve uygulanabilir",
    "Öneri 2",
    "Öneri 3"
  ],
  "topIssues": [
    { "issue": "Sorun açıklaması", "frequency": tahmini_sayi, "severity": "Yüksek/Orta/Düşük" }
  ],
  "customerInsights": [
    "İçgörü 1 - müşteri davranışı veya beklentisi hakkında",
    "İçgörü 2"
  ]
}

Toplam kayıt sayısı ${items.length} olduğunu göz önünde bulundurarak tahminlerini ölçeklendir. Kategoriler en fazla 8 tane olsun. Öneriler en fazla 5 tane olsun. Sorunlar en fazla 6 tane olsun. İçgörüler en fazla 5 tane olsun. Sadece JSON döndür.`;

    const providers: { name: string; call: () => Promise<string> }[] = [];
    if (tenant.groq_api_key) providers.push({ name: "groq", call: () => callGroq(tenant.groq_api_key, prompt) });
    if (tenant.openai_api_key) providers.push({ name: "openai", call: () => callOpenAI(tenant.openai_api_key, prompt) });
    if (tenant.gemini_api_key) providers.push({ name: "gemini", call: () => callGemini(tenant.gemini_api_key, prompt) });

    if (providers.length === 0) {
      return new Response(
        JSON.stringify({ error: "No AI API key configured for tenant" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let result: string | null = null;
    const errors: string[] = [];

    for (const provider of providers) {
      try {
        result = await provider.call();
        break;
      } catch (err: any) {
        errors.push(`${provider.name}: ${err.message}`);
      }
    }

    if (!result) {
      return new Response(
        JSON.stringify({ error: `All providers failed: ${errors.join("; ")}` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let parsed: AnalysisResult;
    try {
      parsed = JSON.parse(result);
    } catch {
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Failed to parse AI response as JSON");
      }
    }

    return new Response(
      JSON.stringify({ success: true, analysis: parsed }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
