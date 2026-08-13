import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Turkish vowel harmony and linguistic rules
const VOWELS_BACK = ["a", "ı", "o", "u"];
const VOWELS_FRONT = ["e", "i", "ö", "ü"];
const VOWELS_ALL = [...VOWELS_BACK, ...VOWELS_FRONT];
const VOICELESS = ["p", "ç", "t", "k", "f", "h", "s", "ş"];
const VOICED_PAIRS: Record<string, string> = { p: "b", ç: "c", t: "d", k: "ğ" };
const SOFTENING_MAP: Record<string, string> = { p: "b", ç: "c", t: "d", k: "ğ" };

interface Correction {
  original: string;
  corrected: string;
  position: number;
  rule: string;
  category: string;
}

interface NormalizationResult {
  outputText: string;
  corrections: Correction[];
  metrics: {
    totalErrors: number;
    vowelHarmonyErrors: number;
    consonantErrors: number;
    punctuationErrors: number;
    capitalizationErrors: number;
    conjunctionErrors: number;
    spellingErrors: number;
  };
}

// Common Turkish STT errors and their corrections
const COMMON_CORRECTIONS: Record<string, string> = {
  "bişey": "bir şey",
  "bişi": "bir şey",
  "herşey": "her şey",
  "hiçbişey": "hiçbir şey",
  "birşey": "bir şey",
  "nerdeyse": "neredeyse",
  "herkez": "herkes",
  "yanlız": "yalnız",
  "herzaman": "her zaman",
  "hicbir": "hiçbir",
  "hicbirsey": "hiçbir şey",
  "birsey": "bir şey",
  "birsürü": "bir sürü",
  "herhangibi": "herhangi bir",
  "herhangibirsey": "herhangi bir şey",
  "nasi": "nasıl",
  "nasıki": "nasıl ki",
  "halbuki": "hâlbuki",
  "ozaman": "o zaman",
  "bazense": "bazen de",
  "burdayım": "buradayım",
  "burda": "burada",
  "şurda": "şurada",
  "orda": "orada",
  "nerde": "nerede",
  "gelicek": "gelecek",
  "gidiyerum": "gidiyorum",
  "yapıycam": "yapacağım",
  "edicek": "edecek",
  "olucak": "olacak",
  "gidecez": "gideceğiz",
  "yapacaz": "yapacağız",
  "gelecez": "geleceğiz",
  "diycek": "diyecek",
  "söylicek": "söyleyecek",
};

// Conjunction rules: "de/da" as conjunction vs suffix
const CONJUNCTION_PATTERNS = [
  { pattern: /\b(\w+)(de|da)\s/gi, check: "conjunction_deda" },
  { pattern: /\b(\w+)(ki)\s/gi, check: "conjunction_ki" },
];

function getLastVowel(word: string): string {
  const lower = word.toLowerCase();
  for (let i = lower.length - 1; i >= 0; i--) {
    if (VOWELS_ALL.includes(lower[i])) return lower[i];
  }
  return "";
}

function isBackVowelWord(word: string): boolean {
  const lastVowel = getLastVowel(word);
  return VOWELS_BACK.includes(lastVowel);
}

function checkVowelHarmony(word: string): { valid: boolean; suggestion: string } {
  const lower = word.toLowerCase();
  if (lower.length < 4) return { valid: true, suggestion: word };

  const syllables: string[] = [];
  let current = "";
  for (const char of lower) {
    current += char;
    if (VOWELS_ALL.includes(char)) {
      syllables.push(current);
      current = "";
    }
  }
  if (current) {
    if (syllables.length > 0) {
      syllables[syllables.length - 1] += current;
    } else {
      syllables.push(current);
    }
  }

  if (syllables.length < 2) return { valid: true, suggestion: word };

  let valid = true;
  for (let i = 1; i < syllables.length; i++) {
    const prevVowel = getLastVowel(syllables[i - 1]);
    const currVowel = getLastVowel(syllables[i]);
    if (!prevVowel || !currVowel) continue;

    const prevBack = VOWELS_BACK.includes(prevVowel);
    const currBack = VOWELS_BACK.includes(currVowel);

    if (prevBack !== currBack) {
      valid = false;
      break;
    }
  }

  return { valid, suggestion: word };
}

function fixPunctuation(text: string): { text: string; corrections: Correction[] } {
  const corrections: Correction[] = [];
  let result = text;

  // Add period at end if missing
  if (result.trim() && !/[.!?…]$/.test(result.trim())) {
    corrections.push({
      original: result.trim().slice(-10),
      corrected: result.trim().slice(-10) + ".",
      position: result.length,
      rule: "Cumle sonu noktalama eksik",
      category: "punctuation",
    });
    result = result.trim() + ".";
  }

  // Fix spacing before punctuation
  result = result.replace(/\s+([.,;:!?])/g, (match, punct) => {
    corrections.push({
      original: match,
      corrected: punct,
      position: result.indexOf(match),
      rule: "Noktalama isaretinden once bosluk",
      category: "punctuation",
    });
    return punct;
  });

  // Fix missing space after punctuation
  result = result.replace(/([.,;:!?])([A-Za-zÇçĞğİıÖöŞşÜü])/g, (match, punct, letter) => {
    const fixed = punct + " " + letter;
    corrections.push({
      original: match,
      corrected: fixed,
      position: result.indexOf(match),
      rule: "Noktalama isaretinden sonra bosluk eksik",
      category: "punctuation",
    });
    return fixed;
  });

  return { text: result, corrections };
}

function fixCapitalization(text: string): { text: string; corrections: Correction[] } {
  const corrections: Correction[] = [];
  let result = text;

  // Capitalize first letter of sentences
  result = result.replace(/(^|[.!?]\s+)([a-zçğıöşü])/g, (match, prefix, letter) => {
    const fixed = prefix + letter.toLocaleUpperCase("tr-TR");
    if (match !== fixed) {
      corrections.push({
        original: match,
        corrected: fixed,
        position: result.indexOf(match),
        rule: "Cumle basi buyuk harf",
        category: "capitalization",
      });
    }
    return fixed;
  });

  return { text: result, corrections };
}

function fixCommonErrors(text: string): { text: string; corrections: Correction[] } {
  const corrections: Correction[] = [];
  let result = text;

  const words = result.split(/\s+/);
  const fixedWords: string[] = [];

  for (const word of words) {
    const cleanWord = word.replace(/[.,;:!?]/g, "").toLowerCase();
    const trailing = word.slice(cleanWord.length);

    if (COMMON_CORRECTIONS[cleanWord]) {
      const corrected = COMMON_CORRECTIONS[cleanWord];
      corrections.push({
        original: word,
        corrected: corrected + trailing,
        position: result.indexOf(word),
        rule: "Yaygin STT hatasi duzeltme",
        category: "spelling",
      });
      fixedWords.push(corrected + trailing);
    } else {
      fixedWords.push(word);
    }
  }

  result = fixedWords.join(" ");
  return { text: result, corrections };
}

function fixConjunctions(text: string): { text: string; corrections: Correction[] } {
  const corrections: Correction[] = [];
  let result = text;

  // "de/da" as conjunction should be separate: "ben de", "o da"
  // Common patterns where de/da is wrongly attached
  const pronounPatterns = [
    { wrong: /\b(ben)(de|da)\b/gi, correct: "$1 $2", rule: "Baglac de/da ayri yazilir" },
    { wrong: /\b(sen)(de|da)\b/gi, correct: "$1 $2", rule: "Baglac de/da ayri yazilir" },
    { wrong: /\b(o)(da)\b/gi, correct: "$1 $2", rule: "Baglac de/da ayri yazilir" },
    { wrong: /\b(biz)(de|da)\b/gi, correct: "$1 $2", rule: "Baglac de/da ayri yazilir" },
    { wrong: /\b(onlar)(da)\b/gi, correct: "$1 $2", rule: "Baglac de/da ayri yazilir" },
  ];

  for (const p of pronounPatterns) {
    const matches = result.match(p.wrong);
    if (matches) {
      for (const m of matches) {
        const fixed = m.replace(p.wrong, p.correct);
        if (m !== fixed) {
          corrections.push({
            original: m,
            corrected: fixed,
            position: result.indexOf(m),
            rule: p.rule,
            category: "conjunction",
          });
        }
      }
      result = result.replace(p.wrong, p.correct);
    }
  }

  return { text: result, corrections };
}

function normalizeText(inputText: string): NormalizationResult {
  const startTime = Date.now();
  let text = inputText.trim();
  const allCorrections: Correction[] = [];

  // Step 1: Fix common STT errors
  const commonResult = fixCommonErrors(text);
  text = commonResult.text;
  allCorrections.push(...commonResult.corrections);

  // Step 2: Fix conjunctions
  const conjResult = fixConjunctions(text);
  text = conjResult.text;
  allCorrections.push(...conjResult.corrections);

  // Step 3: Fix punctuation
  const punctResult = fixPunctuation(text);
  text = punctResult.text;
  allCorrections.push(...punctResult.corrections);

  // Step 4: Fix capitalization
  const capResult = fixCapitalization(text);
  text = capResult.text;
  allCorrections.push(...capResult.corrections);

  // Step 5: Normalize multiple spaces
  text = text.replace(/\s{2,}/g, " ");

  const metrics = {
    totalErrors: allCorrections.length,
    vowelHarmonyErrors: allCorrections.filter((c) => c.category === "vowel_harmony").length,
    consonantErrors: allCorrections.filter((c) => c.category === "consonant_mutation").length,
    punctuationErrors: allCorrections.filter((c) => c.category === "punctuation").length,
    capitalizationErrors: allCorrections.filter((c) => c.category === "capitalization").length,
    conjunctionErrors: allCorrections.filter((c) => c.category === "conjunction").length,
    spellingErrors: allCorrections.filter((c) => c.category === "spelling").length,
  };

  return {
    outputText: text,
    corrections: allCorrections,
    metrics,
  };
}

async function normalizeWithLLM(
  inputText: string,
  apiKey: string,
  provider: string
): Promise<NormalizationResult> {
  const systemPrompt = `Sen bir Turkce dil uzmanisin. Sana verilen metin bir Speech-to-Text (STT) sisteminden gelen ham metindir. Bu metindeki hatalari duzelt:

1. Unlu uyumu hatalari (buyuk ve kucuk unlu uyumu)
2. Unsuz yumusamasi/sertlesmesi hatalari
3. Bitisik/ayri yazim hatalari (de/da, ki baglaci, bilesik kelimeler)
4. Noktalama eksiklikleri (cumle sonu nokta, virgul)
5. Buyuk/kucuk harf hatalari (cumle basi, ozel isimler)
6. Ek hatalari (yanlis ekler, eksik ekler)
7. Konusma diline ozgu kisaltmalar (burda->burada, nasi->nasil)

ONEMLI KURALLAR:
- Metnin anlamini DEGISTIRME
- Sadece dilbilgisi ve yazim hatalarini duzelt
- Yanitini JSON formatinda ver

Yanit formati:
{
  "outputText": "duzeltilmis metin",
  "corrections": [
    {"original": "hatali kisim", "corrected": "dogru kisim", "rule": "kural aciklamasi", "category": "kategori"}
  ]
}

Kategoriler: vowel_harmony, consonant_mutation, spelling, punctuation, conjunction, suffix, capitalization`;

  let response: Response;

  if (provider === "openai") {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: inputText },
        ],
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });
  } else if (provider === "gemini") {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: systemPrompt + "\n\nMetin:\n" + inputText }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      }
    );
  } else if (provider === "groq") {
    response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: inputText },
        ],
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });
  } else {
    throw new Error(`Unsupported provider: ${provider}`);
  }

  const data = await response.json();

  let llmOutput: string;
  if (provider === "gemini") {
    llmOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  } else {
    llmOutput = data?.choices?.[0]?.message?.content || "{}";
  }

  let parsed: { outputText?: string; corrections?: Correction[] };
  try {
    parsed = JSON.parse(llmOutput);
  } catch {
    parsed = { outputText: inputText, corrections: [] };
  }

  const corrections = (parsed.corrections || []).map((c: Correction, i: number) => ({
    ...c,
    position: i,
    category: c.category || "spelling",
    rule: c.rule || "LLM duzeltme",
  }));

  const metrics = {
    totalErrors: corrections.length,
    vowelHarmonyErrors: corrections.filter((c: Correction) => c.category === "vowel_harmony").length,
    consonantErrors: corrections.filter((c: Correction) => c.category === "consonant_mutation").length,
    punctuationErrors: corrections.filter((c: Correction) => c.category === "punctuation").length,
    capitalizationErrors: corrections.filter((c: Correction) => c.category === "capitalization").length,
    conjunctionErrors: corrections.filter((c: Correction) => c.category === "conjunction").length,
    spellingErrors: corrections.filter((c: Correction) => c.category === "spelling").length,
  };

  return {
    outputText: parsed.outputText || inputText,
    corrections,
    metrics,
  };
}

interface DictEntry {
  word: string;
  correct_form: string;
  category: string;
}

function normalizeWithDictionary(
  inputText: string,
  dictEntries: DictEntry[]
): NormalizationResult {
  let text = inputText.trim();
  const allCorrections: Correction[] = [];

  for (const entry of dictEntries) {
    const escapedWord = entry.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escapedWord}\\b`, "gi");
    let match;
    while ((match = regex.exec(text)) !== null) {
      allCorrections.push({
        original: match[0],
        corrected: entry.correct_form,
        position: match.index,
        rule: `Sozluk duzeltmesi: "${entry.word}" → "${entry.correct_form}"`,
        category: "spelling",
      });
    }
    text = text.replace(regex, entry.correct_form);
  }

  const metrics = {
    totalErrors: allCorrections.length,
    vowelHarmonyErrors: 0,
    consonantErrors: 0,
    punctuationErrors: 0,
    capitalizationErrors: 0,
    conjunctionErrors: 0,
    spellingErrors: allCorrections.length,
  };

  return {
    outputText: text,
    corrections: allCorrections,
    metrics,
  };
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "No authorization header" }, 401);
    }

    const token = authHeader.replace("Bearer ", "");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);
    if (userError || !user) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const { data: userProfile } = await supabaseAdmin
      .from("user_profiles")
      .select("tenant_id, role")
      .eq("id", user.id)
      .maybeSingle();

    const body = await req.json();
    const { action } = body;

    switch (action) {
      case "normalize": {
        const { text, mode, source, title, sessionId } = body;
        if (!text || !text.trim()) {
          return jsonResponse({ error: "Text is required" }, 400);
        }

        const startTime = Date.now();
        let result: NormalizationResult;

        if (mode === "llm") {
          // Get API key from tenant
          const { data: tenant } = userProfile?.tenant_id
            ? await supabaseAdmin
                .from("tenants")
                .select("openai_api_key, gemini_api_key, groq_api_key")
                .eq("id", userProfile.tenant_id)
                .maybeSingle()
            : { data: null };

          let apiKey = "";
          let provider = "";

          if (body.provider === "openai" && tenant?.openai_api_key) {
            apiKey = tenant.openai_api_key;
            provider = "openai";
          } else if (body.provider === "gemini" && tenant?.gemini_api_key) {
            apiKey = tenant.gemini_api_key;
            provider = "gemini";
          } else if (body.provider === "groq" && tenant?.groq_api_key) {
            apiKey = tenant.groq_api_key;
            provider = "groq";
          } else if (tenant?.groq_api_key) {
            apiKey = tenant.groq_api_key;
            provider = "groq";
          } else if (tenant?.gemini_api_key) {
            apiKey = tenant.gemini_api_key;
            provider = "gemini";
          } else if (tenant?.openai_api_key) {
            apiKey = tenant.openai_api_key;
            provider = "openai";
          }

          if (!apiKey) {
            return jsonResponse({ error: "No AI API key configured. Please configure OpenAI, Gemini, or Groq API key in settings." }, 400);
          }

          result = await normalizeWithLLM(text, apiKey, provider);
        } else if (mode === "dictionary") {
          const { data: dictEntries } = await supabaseAdmin
            .from("normalization_dictionaries")
            .select("word, correct_form, category")
            .eq("tenant_id", userProfile?.tenant_id);

          if (!dictEntries || dictEntries.length === 0) {
            return jsonResponse({ error: "Sozlukte kelime bulunamadi. Lutfen once Sozluk bolumunden kelime ekleyin." }, 400);
          }

          result = normalizeWithDictionary(text, dictEntries);
        } else {
          result = normalizeText(text);
        }

        const processingTime = Date.now() - startTime;

        // Save or update session
        if (sessionId) {
          await supabaseAdmin
            .from("normalization_sessions")
            .update({
              output_text: result.outputText,
              status: "completed",
              error_count: result.metrics.totalErrors,
              corrections: result.corrections,
              metrics: result.metrics,
              processing_time_ms: processingTime,
              updated_at: new Date().toISOString(),
            })
            .eq("id", sessionId);
        } else {
          const { data: session } = await supabaseAdmin
            .from("normalization_sessions")
            .insert({
              user_id: user.id,
              tenant_id: userProfile?.tenant_id || null,
              title: title || `Normalizasyon ${new Date().toLocaleDateString("tr-TR")}`,
              input_text: text,
              output_text: result.outputText,
              source: source || "manual",
              status: "completed",
              error_count: result.metrics.totalErrors,
              corrections: result.corrections,
              metrics: result.metrics,
              processing_time_ms: processingTime,
            })
            .select("id")
            .maybeSingle();

          return jsonResponse({
            ...result,
            sessionId: session?.id,
            processingTime,
          });
        }

        return jsonResponse({
          ...result,
          sessionId,
          processingTime,
        });
      }

      case "getSessions": {
        const { page = 1, limit = 20 } = body;
        const offset = (page - 1) * limit;

        const query = supabaseAdmin
          .from("normalization_sessions")
          .select("id, title, source, status, error_count, processing_time_ms, created_at, input_text, output_text", { count: "exact" })
          .eq("tenant_id", userProfile?.tenant_id)
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1);

        const { data: sessions, count } = await query;

        return jsonResponse({ sessions: sessions || [], total: count || 0 });
      }

      case "getSession": {
        const { sessionId } = body;
        const { data: session } = await supabaseAdmin
          .from("normalization_sessions")
          .select("*")
          .eq("id", sessionId)
          .maybeSingle();

        if (!session) {
          return jsonResponse({ error: "Session not found" }, 404);
        }

        return jsonResponse(session);
      }

      case "deleteSession": {
        const { sessionId } = body;
        await supabaseAdmin
          .from("normalization_sessions")
          .delete()
          .eq("id", sessionId);

        return jsonResponse({ success: true });
      }

      case "getRules": {
        const { data: rules } = await supabaseAdmin
          .from("normalization_rules")
          .select("*")
          .eq("tenant_id", userProfile?.tenant_id)
          .order("priority", { ascending: false });

        return jsonResponse({ rules: rules || [] });
      }

      case "addRule": {
        const { name, category, pattern, replacement, priority } = body;
        const { data: rule } = await supabaseAdmin
          .from("normalization_rules")
          .insert({
            tenant_id: userProfile?.tenant_id,
            name,
            category,
            pattern,
            replacement: replacement || "",
            priority: priority || 0,
          })
          .select()
          .maybeSingle();

        return jsonResponse({ rule });
      }

      case "deleteRule": {
        const { ruleId } = body;
        await supabaseAdmin
          .from("normalization_rules")
          .delete()
          .eq("id", ruleId);

        return jsonResponse({ success: true });
      }

      case "getDictionary": {
        const { page = 1, limit = 50, search } = body;
        const offset = (page - 1) * limit;

        let query = supabaseAdmin
          .from("normalization_dictionaries")
          .select("*", { count: "exact" })
          .eq("tenant_id", userProfile?.tenant_id)
          .order("created_at", { ascending: false });

        if (search) {
          query = query.or(`word.ilike.%${search}%,correct_form.ilike.%${search}%`);
        }

        const { data: entries, count } = await query.range(offset, offset + limit - 1);

        return jsonResponse({ entries: entries || [], total: count || 0 });
      }

      case "addDictionaryEntry": {
        const { word, correctForm, category } = body;
        const { data: entry } = await supabaseAdmin
          .from("normalization_dictionaries")
          .insert({
            tenant_id: userProfile?.tenant_id,
            word,
            correct_form: correctForm,
            category: category || "general",
          })
          .select()
          .maybeSingle();

        return jsonResponse({ entry });
      }

      case "deleteDictionaryEntry": {
        const { entryId } = body;
        await supabaseAdmin
          .from("normalization_dictionaries")
          .delete()
          .eq("id", entryId);

        return jsonResponse({ success: true });
      }

      case "add_dictionary": {
        const { word, correct_form, category } = body;
        const { data: entry } = await supabaseAdmin
          .from("normalization_dictionaries")
          .upsert({
            tenant_id: userProfile?.tenant_id,
            word,
            correct_form,
            category: category || "general",
          }, { onConflict: "tenant_id,word" })
          .select()
          .maybeSingle();

        return jsonResponse({ entry });
      }

      case "import_industry_pack": {
        const { pack_id, rules } = body;
        if (!rules || !Array.isArray(rules)) {
          return jsonResponse({ error: "Rules array is required" }, 400);
        }

        const entries = rules.map((r: { word: string; correct_form: string; category: string }) => ({
          tenant_id: userProfile?.tenant_id,
          word: r.word,
          correct_form: r.correct_form,
          category: r.category || pack_id || "industry",
        }));

        const { data } = await supabaseAdmin
          .from("normalization_dictionaries")
          .upsert(entries, { onConflict: "tenant_id,word" })
          .select();

        return jsonResponse({ imported: data?.length || 0 });
      }

      case "transcribe_and_normalize": {
        return jsonResponse({
          error: "Ses dosyasi isleme su anda aktif degil. Lutfen STT API anahtarinizi ayarlayin.",
        }, 400);
      }

      default:
        return jsonResponse({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return jsonResponse({ error: msg }, 500);
  }
});
