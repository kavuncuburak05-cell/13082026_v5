import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface RequestBody {
  prompt: string;
  tone?: string;
  language?: string;
  type?: string;
  currentHtml?: string;
  preferredProvider?: string;
}

async function callOpenAI(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 4000,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

async function callGemini(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          { parts: [{ text: `${systemPrompt}\n\nUser request: ${userPrompt}` }] },
        ],
        generationConfig: {
          maxOutputTokens: 4000,
          temperature: 0.7,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

async function callGroq(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 4000,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const { data: profile } = await adminClient
      .from("user_profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.tenant_id) {
      return new Response(
        JSON.stringify({ error: "No tenant found" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: tenant } = await adminClient
      .from("tenants")
      .select("openai_api_key, gemini_api_key, groq_api_key")
      .eq("id", profile.tenant_id)
      .maybeSingle();

    const openaiKey = tenant?.openai_api_key;
    const geminiKey = tenant?.gemini_api_key;
    const groqKey = tenant?.groq_api_key;

    if (!openaiKey && !geminiKey && !groqKey) {
      return new Response(
        JSON.stringify({ error: "No AI API key configured. Please add an OpenAI, Gemini, or Groq API key in settings." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body: RequestBody = await req.json();
    const { prompt, tone = "professional", language = "tr", type = "generate", currentHtml = "", preferredProvider } = body;

    if (!prompt?.trim()) {
      return new Response(
        JSON.stringify({ error: "Prompt is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const toneMap: Record<string, string> = {
      professional: language === "tr" ? "profesyonel ve kurumsal" : "professional and corporate",
      friendly: language === "tr" ? "samimi ve dostane" : "friendly and warm",
      urgent: language === "tr" ? "acil ve harekete geçirici" : "urgent and action-driven",
      creative: language === "tr" ? "yaratıcı ve ilgi çekici" : "creative and engaging",
      formal: language === "tr" ? "resmi ve ciddi" : "formal and serious",
    };

    const toneDesc = toneMap[tone] || toneMap.professional;

    let systemPrompt = "";
    if (type === "generate") {
      systemPrompt = language === "tr"
        ? `Sen profesyonel bir e-posta pazarlama içerik yazarısın. Kullanıcının isteğine göre HTML formatında e-posta içeriği oluştur.
Kurallar:
- Sadece e-posta gövdesi HTML'i üret (<html>, <head>, <body> tagları KULLANMA)
- Inline CSS kullan
- Responsive tasarım düşün
- {{name}} ve {{email}} gibi kişiselleştirme değişkenlerini kullanabilirsin
- Ton: ${toneDesc}
- Sadece HTML kodu döndür, açıklama ekleme`
        : `You are a professional email marketing content writer. Generate email body HTML based on the user's request.
Rules:
- Only generate email body HTML (do NOT use <html>, <head>, <body> tags)
- Use inline CSS
- Think responsive design
- You can use personalization variables like {{name}} and {{email}}
- Tone: ${toneDesc}
- Return only HTML code, no explanations`;
    } else if (type === "improve") {
      systemPrompt = language === "tr"
        ? `Sen profesyonel bir e-posta pazarlama uzmanısın. Verilen HTML e-posta içeriğini kullanıcının isteğine göre geliştir.
Mevcut HTML:
${currentHtml}

Kurallar:
- Sadece geliştirilmiş HTML kodu döndür
- Inline CSS kullan
- Ton: ${toneDesc}
- Açıklama ekleme, sadece HTML döndür`
        : `You are a professional email marketing expert. Improve the given HTML email content based on the user's request.
Current HTML:
${currentHtml}

Rules:
- Return only improved HTML code
- Use inline CSS
- Tone: ${toneDesc}
- No explanations, return only HTML`;
    } else if (type === "subject") {
      systemPrompt = language === "tr"
        ? `Sen profesyonel bir e-posta pazarlama uzmanısın. Kullanıcının açıklamasına göre 5 farklı e-posta konu satırı öner.
Kurallar:
- Her satıra bir öneri yaz
- Numaralandır (1. 2. 3. 4. 5.)
- Kısa ve dikkat çekici olsun
- Ton: ${toneDesc}`
        : `You are a professional email marketing expert. Suggest 5 different email subject lines based on the user's description.
Rules:
- One suggestion per line
- Number them (1. 2. 3. 4. 5.)
- Keep them short and attention-grabbing
- Tone: ${toneDesc}`;
    }

    type Provider = { name: string; key: string; fn: (k: string, s: string, p: string) => Promise<string> };

    const allProviders: Provider[] = [];
    if (geminiKey) allProviders.push({ name: "gemini", key: geminiKey, fn: callGemini });
    if (groqKey) allProviders.push({ name: "groq", key: groqKey, fn: callGroq });
    if (openaiKey) allProviders.push({ name: "openai", key: openaiKey, fn: callOpenAI });

    if (preferredProvider) {
      const prefIdx = allProviders.findIndex(p => p.name === preferredProvider);
      if (prefIdx > 0) {
        const [pref] = allProviders.splice(prefIdx, 1);
        allProviders.unshift(pref);
      }
    }

    let result = "";
    let usedProvider = "";
    const errors: string[] = [];

    for (const provider of allProviders) {
      try {
        result = await provider.fn(provider.key, systemPrompt, prompt);
        usedProvider = provider.name;
        break;
      } catch (err) {
        errors.push(`${provider.name}: ${String(err)}`);
        continue;
      }
    }

    if (!result && errors.length > 0) {
      return new Response(
        JSON.stringify({ error: `All AI providers failed:\n${errors.join("\n")}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (type === "generate" || type === "improve") {
      result = result.replace(/```html\n?/gi, "").replace(/```\n?/g, "").trim();
    }

    return new Response(
      JSON.stringify({ content: result, type, provider: usedProvider }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("generate-email-content error:", err);
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
