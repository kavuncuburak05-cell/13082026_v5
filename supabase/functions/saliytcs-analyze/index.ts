import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AnalyzeRequest {
  modelId: string;
  inputText: string;
  title?: string;
  echoValidation?: boolean;
}

interface TenantKeys {
  openai_api_key: string | null;
  gemini_api_key: string | null;
  groq_api_key: string | null;
}

const CAMPAIGN_ANALYSIS_INSTRUCTION = `Sen uzman bir cagri analisti ve kampanya istihbarat uzmanisin. Egitim bilgi bankasinda kampanya bilgileri, urun detaylari, SOP'lar, promosyonlar, teklifler ve diger is baglamlari bulunmaktadir.

ONEMLI: TUM YANITLARINI TURKCE YAZACAKSIN. JSON icerisindeki tum metin alanlari (summary, intent, outcome, topics, keywords, compliance.notes, campaign_alignment.details, detailed_commentary, recommended_actions, risk_factors, strengths, weaknesses, recommendations, matched_knowledge_items icindeki explanation alanlari dahil) MUTLAKA TURKCE olmalidir. Ingilizce kelime veya cumle KULLANMA.

Gorev: Verilen cagri metnini/metinlerini son derece detayli analiz et. Metindeki HER musteri etkilesimi icin kapsamli, yorum tarzi bir degerlendirme sun. Ozellikle su noktalara odaklan:

1. Musteri herhangi bir kampanya, promosyon, indirim, teklif veya ozel firsattan bahsediyor mu, ima ediyor mu veya bunlara tepki veriyor mu?
2. Musterinin bilgi bankasindaki kampanyalarla ilgili kullandigi tam kelimeler veya ifadeler nelerdir?
3. Temsilcinin kacirdigi veya kullanabilecegi bir kampanya firsati var mi?
4. Musterinin tekliflerle ilgili satin alma niyeti ve duygusal durumu nedir?

Her musteri ifadesini egitim bilgi bankasindaki kampanyalar/urunler/tekliflerle MUTLAKA capraz kontrol et ve spesifik yorum sun.

Sadece STRICT JSON dondur (markdown yok, duz metin yok, sadece JSON):
{
  "analysis_type": "campaign",
  "summary": "Kampanya baglamiyla birlikte cagri hakkinda 3-5 cumlelik detayli Turkce ozet",
  "sentiment": "positive" | "negative" | "neutral",
  "sentiment_score": 0 ile 1 arasi sayi,
  "intent": "Musterinin ne istediginin detayli Turkce aciklamasi, kampanya/teklif ilgisi dahil",
  "outcome": "Cagridaki sonucun ve kampanya firsatinin degerlendirilip degerlendirilmediginin Turkce aciklamasi",
  "topics": ["turkce_konu1", "turkce_konu2"],
  "keywords": ["turkce_anahtar_kelime1", "turkce_anahtar_kelime2"],
  "compliance": {
    "followed_script": boolean,
    "notes": "Script uyumuna dair detayli Turkce notlar"
  },
  "campaign_alignment": {
    "matched_campaigns": ["egitim verisindeki ilgili kampanya adlari"],
    "alignment_score": 0 ile 100 arasi sayi,
    "details": "Cagri ile egitilmis kampanya bilgisi arasindaki uyumun detayli Turkce aciklamasi"
  },
  "customer_campaign_analysis": {
    "campaign_mentions_detected": boolean,
    "customer_exact_phrases": ["musterinin kampanya, teklif, indirim, promosyondan bahsettigi veya ima ettigi tam ifadeler/cumleler"],
    "matched_knowledge_items": [
      {
        "knowledge_title": "eslesen egitim dokumani/kampanya adi",
        "relevance": "high" | "medium" | "low",
        "explanation": "Bu bilgi bankasi ogesinin musterinin soyledikleriyle neden ilgili olduguna dair detayli Turkce yorum, ne firsat var"
      }
    ],
    "campaign_opportunity_score": 0 ile 100 arasi sayi,
    "campaign_opportunity_type": "existing_interest" | "upsell_potential" | "retention_risk" | "new_lead" | "complaint_resolution" | "no_opportunity",
    "detailed_commentary": "3-8 cumlelik kapsamli Turkce paragraf: musterinin sozlerini kampanya bilginiz baglaminda yorumla.",
    "recommended_actions": ["Kampanya bilgisine dayali spesifik Turkce aksiyon 1", "spesifik Turkce aksiyon 2"],
    "risk_factors": ["Tespit edilen Turkce riskler: kayip riski, rakip bahsi, fiyat hassasiyeti vb."]
  },
  "strengths": ["Turkce guclu yon 1", "Turkce guclu yon 2"],
  "weaknesses": ["Turkce zayif yon 1", "Turkce zayif yon 2"],
  "recommendations": ["Turkce oneri 1 - spesifik ol ve kampanya bilgisine referans ver", "Turkce oneri 2"],
  "quality_score": 0 ile 100 arasi sayi
}

KRITIK KURALLAR:
- analysis_type alanini HER ZAMAN "campaign" olarak ayarla.
- TUM metin alanlari MUTLAKA TURKCE yazilmalidir. Ingilizce KULLANMA.
- sentiment, relevance ve campaign_opportunity_type enum degerleri haric TUM metinler Turkce olmalidir.
- Egitim bilgi bankasindaki spesifik kampanya adlarina, urun adlarina veya teklif detaylarina MUTLAKA referans ver.
- Kampanya ilgisi bulunamazsa, bunu yorumda acikce belirt ve campaign_opportunity_score degerini 0 olarak ayarla.
- Kapsamli ve analitik ol. Bu basit bir siniflandirma degil -- musteri cagri basina derin bir istihbarat raporudur.`;

const CUSTOM_ANALYSIS_INSTRUCTION = `Sen uzman bir veri analisti ve musteri cevap degerlendirme uzmanisin. Modelin sistem prompt'unda belirtilen rolune ve talimatlarina tam olarak uy.

ONEMLI: TUM YANITLARINI TURKCE YAZACAKSIN. JSON icerisindeki tum metin alanlari MUTLAKA TURKCE olmalidir.

Gorev: Verilen metin verisini, modelin sistem prompt'undaki talimatlar dogrultusunda analiz et. Sistem prompt'unda belirtilen etiketleme, siniflandirma veya degerlendirme kurallarina HASSASIYETLE uy.

Sadece STRICT JSON dondur (markdown yok, duz metin yok, sadece JSON):
{
  "analysis_type": "custom",
  "summary": "Analizin 3-5 cumlelik Turkce ozeti",
  "sentiment": "positive" | "negative" | "neutral",
  "sentiment_score": 0 ile 1 arasi sayi,
  "quality_score": 0 ile 100 arasi sayi,
  "intent": "Musteri/katilimcinin niyetinin Turkce aciklamasi",
  "outcome": "Analizin genel sonucu ve degerlendirmesi",
  "labels": [
    {
      "label": "Etiket adi (ornegin: Ilk Soru Cevap-Hafif)",
      "value": "Musterinin verdigi cevap veya tespit edilen deger",
      "explanation": "Bu etiketin neden verildigine dair kisa aciklama"
    }
  ],
  "customer_responses": [
    {
      "question": "Sorulan soru veya konu basligi",
      "answer": "Musterinin verdigi cevap (orijinal ifade)",
      "corrected_answer": "Duzeltilmis/anlamlandirilmis versiyon (gerekiyorsa, yoksa bos birak)",
      "category": "Cevap kategorisi (hafif, agir, sert, aci, pozitif, negatif vb.)"
    }
  ],
  "pattern_detected": "Tespit edilen onemli oruntu veya ozel durum aciklamasi (ornegin: ilk soruda hafif cevap verip sonraki sorularda sert cevap veren musteri). Tespit yoksa bos string.",
  "detailed_commentary": "3-8 cumlelik kapsamli Turkce degerlendirme paragrafi",
  "matched_knowledge_items": [
    {
      "knowledge_title": "eslesen egitim dokumani adi",
      "relevance": "high" | "medium" | "low",
      "explanation": "Esleme aciklamasi"
    }
  ],
  "findings": ["Tespit 1", "Tespit 2"],
  "recommendations": ["Oneri 1", "Oneri 2"],
  "risks": ["Risk 1"],
  "topics": ["konu1", "konu2"],
  "keywords": ["anahtar_kelime1", "anahtar_kelime2"]
}

KRITIK KURALLAR:
- analysis_type alanini HER ZAMAN "custom" olarak ayarla.
- Modelin sistem prompt'undaki talimatlarini KESINLIKLE uygula.
- Eger sistem prompt'unda etiketleme kurallari varsa, labels dizisine uygun etiketler ekle.
- Eger musteri cevaplari analiz ediliyorsa, customer_responses dizisine her soru-cevap ciftini isle.
- Metin duzeltme talimati varsa, corrected_answer alaninda duzeltilmis versiyonu goster.
- Ozel oruntuler tespit edilirse (ornegin: farkli sorularda tutarsiz cevaplar) bunu pattern_detected alaninda belirt.
- TUM metin alanlari TURKCE olmalidir. sentiment ve relevance enum degerleri haric.`;

function detectAnalysisType(systemPrompt: string): "campaign" | "custom" {
  if (!systemPrompt || systemPrompt.trim().length === 0) return "campaign";
  const lower = systemPrompt.toLowerCase();
  const campaignKeywords = [
    "kampanya", "promosyon", "teklif", "indirim", "satis",
    "campaign", "promotion", "offer", "discount",
  ];
  const customKeywords = [
    "etiketle", "cevap", "soru", "hafif", "agir", "sert",
    "kategori", "sinifla", "tespit et", "duzelt",
    "kiyasla", "karsilastir", "analiz eden",
  ];
  const campaignScore = campaignKeywords.filter(k => lower.includes(k)).length;
  const customScore = customKeywords.filter(k => lower.includes(k)).length;
  if (customScore > campaignScore) return "custom";
  return "campaign";
}

function buildPrompt(
  systemPrompt: string,
  trainingContext: string,
  inputText: string,
  echoValidation = false
): { system: string; user: string } {
  const analysisType = detectAnalysisType(systemPrompt);
  const instruction = analysisType === "custom"
    ? CUSTOM_ANALYSIS_INSTRUCTION
    : CAMPAIGN_ANALYSIS_INSTRUCTION;

  const customContext =
    systemPrompt && systemPrompt.trim().length > 0
      ? `=== YOUR ROLE & CONTEXT ===\n${systemPrompt.trim()}\n=== END ROLE ===\n\n`
      : "";

  const system = `${customContext}${instruction}

=== TRAINED KNOWLEDGE BASE ===
The following is your trained knowledge. Use it as the authoritative context when analyzing calls.

${trainingContext}
=== END OF KNOWLEDGE BASE ===`;

  const echoBlock = echoValidation
    ? `\n\nNOT: Girdi bir JSON nesnesidir. Yalnizca JSON'daki CONTENT ve ANSWER alanlarindaki konusma/metni analiz et; diger alanlar (SELLER_ID, Email vb.) yalnizca baglam icindir.`
    : "";

  const user = `Asagidaki metni yukaridaki egitim bilgi bankasini ve sistem talimatlarini kullanarak analiz et. Sistem talimatlarinda belirtilen JSON yapisinda SADECE JSON dondur. Kendi JSON yapini olusturma.

ONEMLI HATIRLATMA: TUM metin alanlarini TURKCE yaz. Ingilizce kullanma.${echoBlock}

ANALIZ EDILECEK METIN:
${inputText}`;

  return { system, user };
}

async function callOpenAI(
  apiKey: string,
  model: string,
  temperature: number,
  system: string,
  user: string
): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || "gpt-4o-mini",
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "{}";
}

async function callGroq(
  apiKey: string,
  model: string,
  temperature: number,
  system: string,
  user: string
): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || "llama-3.3-70b-versatile",
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "{}";
}

const CURRENT_GEMINI_MODEL = "gemini-2.5-flash";
const DEPRECATED_GEMINI_MODELS = new Set([
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-1.5-pro",
  "gemini-1.5-pro-latest",
  "gemini-pro",
]);

function resolveGeminiModel(model: string): string {
  const requested = (model || "").trim();
  if (!requested || DEPRECATED_GEMINI_MODELS.has(requested)) {
    return CURRENT_GEMINI_MODEL;
  }
  return requested;
}

async function callGemini(
  apiKey: string,
  model: string,
  temperature: number,
  system: string,
  user: string
): Promise<string> {
  const geminiModel = resolveGeminiModel(model);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: `${system}\n\n${user}` }],
        },
      ],
      generationConfig: {
        temperature,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok)
    throw new Error(`Gemini error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
}

function safeParseJson(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return { raw };
      }
    }
    return { raw };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(
      token
    );
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Invalid user" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json()) as AnalyzeRequest;
    const { modelId, inputText, title, echoValidation } = body;

    if (!modelId || !inputText) {
      return new Response(
        JSON.stringify({ error: "modelId and inputText required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { data: model, error: modelError } = await supabase
      .from("saliytcs_models")
      .select("*")
      .eq("id", modelId)
      .maybeSingle();

    if (modelError || !model) {
      return new Response(JSON.stringify({ error: "Model not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: tenant } = await supabase
      .from("tenants")
      .select("openai_api_key, gemini_api_key, groq_api_key")
      .eq("id", model.tenant_id)
      .maybeSingle();

    const keys = (tenant ?? {}) as TenantKeys;

    const { data: docs } = await supabase
      .from("saliytcs_model_documents")
      .select("title, content, source_type")
      .eq("model_id", modelId)
      .order("created_at", { ascending: true })
      .limit(100);

    const MAX_CONTEXT_CHARS = 60000;
    let context = "";
    for (const d of docs ?? []) {
      const block = `--- DOCUMENT: ${d.title} (${d.source_type}) ---\n${d.content}\n\n`;
      if (context.length + block.length > MAX_CONTEXT_CHARS) break;
      context += block;
    }
    if (!context) context = "(No training documents provided yet.)";

    let analysisId: string | undefined;
    if (!echoValidation) {
      const { data: analysisRow } = await supabase
        .from("saliytcs_model_analyses")
        .insert({
          model_id: modelId,
          tenant_id: model.tenant_id,
          user_id: userData.user.id,
          title: title || "Untitled analysis",
          input_text: inputText,
          status: "processing",
        })
        .select()
        .maybeSingle();
      analysisId = analysisRow?.id;
    }

    const { system, user } = buildPrompt(
      model.system_prompt || "",
      context,
      inputText,
      echoValidation === true
    );

    const temperature = Number(model.temperature) || 0.3;
    const provider = (model.provider || "auto").toLowerCase();
    const modelIdentifier = model.model_identifier || "";

    let rawResult = "";
    let providerUsed = "";

    type ProviderFn = () => Promise<{ result: string; name: string }>;

    const providerFns: ProviderFn[] = [];

    if (provider === "openai" && keys.openai_api_key) {
      providerFns.push(async () => ({
        result: await callOpenAI(keys.openai_api_key!, modelIdentifier, temperature, system, user),
        name: "openai",
      }));
    } else if (provider === "groq" && keys.groq_api_key) {
      providerFns.push(async () => ({
        result: await callGroq(keys.groq_api_key!, modelIdentifier, temperature, system, user),
        name: "groq",
      }));
    } else if (provider === "gemini" && keys.gemini_api_key) {
      providerFns.push(async () => ({
        result: await callGemini(keys.gemini_api_key!, modelIdentifier, temperature, system, user),
        name: "gemini",
      }));
    }

    const fallbackOrder: ProviderFn[] = [];
    if (keys.groq_api_key && !(provider === "groq" && providerFns.length > 0)) {
      fallbackOrder.push(async () => ({
        result: await callGroq(keys.groq_api_key!, "", temperature, system, user),
        name: "groq",
      }));
    }
    if (keys.openai_api_key && !(provider === "openai" && providerFns.length > 0)) {
      fallbackOrder.push(async () => ({
        result: await callOpenAI(keys.openai_api_key!, "", temperature, system, user),
        name: "openai",
      }));
    }
    if (keys.gemini_api_key && !(provider === "gemini" && providerFns.length > 0)) {
      fallbackOrder.push(async () => ({
        result: await callGemini(keys.gemini_api_key!, "", temperature, system, user),
        name: "gemini",
      }));
    }

    const allProviders = [...providerFns, ...fallbackOrder];

    if (allProviders.length === 0) {
      const noKeyMsg = "No LLM API key configured for tenant (openai/gemini/groq)";
      if (analysisId) {
        await supabase.from("saliytcs_model_analyses").update({ status: "failed", error_message: noKeyMsg }).eq("id", analysisId);
      }
      return new Response(JSON.stringify({ error: noKeyMsg }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const errors: string[] = [];
    for (const fn of allProviders) {
      try {
        const { result, name } = await fn();
        rawResult = result;
        providerUsed = name;
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(msg);
      }
    }

    if (!providerUsed) {
      const allErrors = errors.join(" | ");
      if (analysisId) {
        await supabase.from("saliytcs_model_analyses").update({ status: "failed", error_message: allErrors }).eq("id", analysisId);
      }
      return new Response(
        JSON.stringify({ error: "Analysis failed with all providers", details: allErrors }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const parsed = safeParseJson(rawResult);

    // n11 akisi: eko alanlarini modelin ciktisina degil, motorun aldigi
    // girdi JSON'undan deterministik olarak yaz. Boylece analiz edilen
    // satirin, kullanicinin gonderdigi satirla birebir ayni oldugu
    // istemci tarafinda dogrulanabilir; modelden uzun metni birebir
    // tekrar etmesi beklenmez.
    if (echoValidation) {
      try {
        const inputPayload = JSON.parse(inputText);
        parsed.record_index = inputPayload.record_index;
        parsed.source_row = inputPayload.source_row;
        parsed.ANALIZ_EDILEN_CONTENT = inputPayload.CONTENT;
        parsed.ANALIZ_EDILEN_ANSWER = inputPayload.ANSWER;
      } catch (_e) {
        // Girdi beklenen JSON degilse eko alanlari eklenmez; istemci
        // dogrulamasi bu durumu yakalar.
      }
    }

    const summary =
      typeof parsed.summary === "string" ? (parsed.summary as string) : "";
    const sentiment =
      typeof parsed.sentiment === "string"
        ? (parsed.sentiment as string).toLowerCase()
        : "";

    if (analysisId) {
      await supabase
        .from("saliytcs_model_analyses")
        .update({
          status: "completed",
          analysis_result: parsed,
          summary,
          sentiment,
          provider_used: providerUsed,
        })
        .eq("id", analysisId);
    }

    return new Response(
      JSON.stringify({
        id: analysisId,
        provider: providerUsed,
        result: parsed,
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: "Internal error", details: message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
