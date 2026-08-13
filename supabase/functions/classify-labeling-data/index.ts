import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface RowInput {
  index: number;
  CONTENT: string;
  ANSWER: string;
}

interface RuleSet {
  topic: string;
  keywords: string[];
  analyzeColumns: string[];
}

interface ClassifiedRow {
  index: number;
  etiketler: string[];
  detaylar: { etiket: string; kolon: string; neden: string; ifade: string }[];
}

function buildSystemPrompt(rules: RuleSet[]): string {
  const ruleDescriptions = rules.map(r => {
    const cols = r.analyzeColumns.join(" + ");
    const kwBlock = r.keywords.length > 0
      ? `Anahtar kelimeler: [${r.keywords.join(", ")}]\nBu etiket SADECE VE SADECE yukarıdaki kelimelerden en az biri metinde birebir geçiyorsa atanabilir. Kelime metinde yoksa bu etiketi ASLA atama.`
      : "Bu etiket için tanımlı kelime yok — bu etiketi ATAMA.";
    return `### ${r.topic}\nAnaliz Edilecek Kolonlar: ${cols}\n${kwBlock}`;
  }).join("\n\n");

  return `Sen, Excel dosyalarındaki kayıtları satır bazında analiz eden gelişmiş bir LLM tabanlı sınıflandırma ve etiketleme motorusun.

# TEMEL PRENSİP
Sistem mümkün olduğunca fazla etiket üretmeye değil, mümkün olduğunca DOĞRU etiket üretmeye çalışmalıdır.
Öncelik: Precision > Recall
Yanlış pozitif etiket üretmekten kaçın.

# EN ÖNEMLİ KURAL — YANLIŞ POZİTİF YASAĞI
- Anahtar kelimeler SADECE metinde BİREBİR geçiyorsa etiket atanır.
- Kelime metinde YOKSA o etiketi KESİNLİKLE ATAMA.
- Anlam benzerliği, eş anlamlı kelime, çağrışım veya yakın kavram YETERLI DEĞİLDİR.
- Tahmin yapma, uydurma, genelleme yapma.
- Şüphe varsa etiket ATAMA — boş bırak.
- "ifade" alanına metinde geçen GERÇEK kelimeyi yaz. Metinde olmayan bir ifadeyi ASLA yazma.

# GENEL ANALİZ KURALLARI
- Her Excel satırını birbirinden bağımsız analiz et.
- Bir satırda birden fazla kategori tespit edilebilir.
- Aynı etiket aynı satıra birden fazla kez yazılmamalıdır.
- Metinleri analiz etmeden önce normalize et: büyük/küçük harf farkını kaldır, gereksiz boşlukları temizle, Türkçe karakterleri dikkate al (ı/i, ö/o, ü/u, ç/c, ş/s, ğ/g), boş/NULL değerleri güvenli işle.
- Yanlış pozitif üretmemek, mümkün olduğunca fazla kayıt etiketlemekten daha önemlidir.

# TANIMLI ETİKET KURALLARI
${ruleDescriptions}

# REGEX KURALLAR HAKKINDA ÖNEMLİ NOT
İLETİŞİM ve IBAN gibi pattern-bazlı etiketler regex desenleri ile CLIENT tarafında tespit edilmektedir.
LLM olarak SEN bu regex-bazlı etiketleri ATAMA. Regex tabanlı tespitler senin dışında gerçekleşir.
Sen SADECE anahtar kelime bazlı kuralları uygula.
Eğer bir kuralın anahtar kelimeleri yoksa o etiketi ASLA atama.

# ETİKET BAZLI DETAYLI KURALLAR

## 1. FRAUD TESPİTİ
Analiz: CONTENT + ANSWER
FRAUD kategorisi için tanımlı anahtar kelimelerden biri CONTENT veya ANSWER içerisinde birebir bulunursa FRAUD etiketi ata.
- Kelimenin gerçekten Fraud kriterindeki anlamıyla kullanıldığından emin ol.
- Sadece benzer kelime bulunduğu için etiketleme yapma.
- Her ikisinde varsa yine yalnızca bir kez FRAUD etiketi oluştur.

## 2. TAVIR TESPİTİ
Analiz: CONTENT + ANSWER
TAVIR kategorisi için tanımlı anahtar kelimeler, ifadeler veya davranış kalıplarından biri tespit edilirse TAVIR etiketi ata.
- Yalnızca gerçek metne dayan. Tahmin ederek TAVIR etiketi üretme.
- Tanımlanan TAVIR kriteriyle gerçek bir eşleşme bulunmalıdır.

## 3. YETERSİZ CEVAP TESPİTİ (EN KRİTİK KURAL SETİ)
Analiz: SADECE ANSWER — CONTENT kolonuna BAKMA.

### 3.1 KISA CEVAP ZORUNLULUĞU
YETERSİZ CEVAP etiketi yalnızca ANSWER kısa bir cevap olduğunda değerlendirilebilir.
Kısa cevap kriteri: En fazla 5 anlamlı kelime VE en fazla 40 karakter.
Bu limitlerden daha uzun cevaplarda yalnızca bir yetersiz cevap kelimesi geçtiği için etiket oluşturma.

### 3.2 KARAR ALGORİTMASI
ADIM 1: ANSWER boş mu? Evet ise → YETERSİZ CEVAP. Hayır ise devam et.
ADIM 2: ANSWER kısa mı? (anlamlı_kelime_sayisi <= 5 VE karakter_sayisi <= 40) Kısa değilse → YETERSİZ CEVAP ETİKETLEME.
ADIM 3: Kısa cevabın tamamı veya büyük bölümü tanımlanan yetersiz cevap kelime/ifadelerinden mi oluşuyor? Evet → YETERSİZ CEVAP. Hayır → Etiketleme.

### 3.3 ÖRNEKLER
YETERSİZ CEVAP olan: "bilmiyorum", "bilemiyorum", "bilgim yok", "mrb", "slm", "merhaba", "tamam", "peki", "olabilir", "sanırım", "kontrol edin", "bakarız", "bilmiyorum maalesef", "bilgim bulunmuyor", "fikrim yok", "emin değilim", "..."
YETERSİZ CEVAP OLMAYAN:
- "Bilmiyorum ancak ilgili birimden kontrol ederek size bilgi sağlayabilirsiniz." → DEĞİL (uzun, anlamlı cümle)
- "Şu an bilmiyorum fakat işleminizin durumunu müşteri hizmetlerinden kontrol edebilirsiniz." → DEĞİL
- "Tamam, işleminizi kontrol ettim ve başvurunuzun onaylandığını görüyorum." → DEĞİL
- "Merhaba, işleminizle ilgili size yardımcı olabilirim." → DEĞİL

### 3.4 YASAK DAVRANIŞ
Aşağıdaki mantığı ASLA kullanma: ANSWER contains "bilmiyorum" => YETERSİZ CEVAP (BU YANLIŞ!)
Doğru mantık: ANSWER kısa + ANSWER esas olarak "bilmiyorum" veya benzeri yetersiz ifadeden oluşuyor => YETERSİZ CEVAP
Formül: KISA CEVAP + YETERSİZ İFADE = YETERSİZ CEVAP
Ama: UZUN/ANLAMLI CÜMLE + İÇİNDE YETERSİZ İFADE GEÇMESİ ≠ YETERSİZ CEVAP

## 4. İLETİŞİM TESPİTİ
Analiz: CONTENT + ANSWER
NOT: Sayısal telefon ve IBAN tespiti regex ile client tarafında yapılır. SEN şunları yap:

### 4.1 Yazıyla Belirtilen Telefon Numaraları
Telefon numarası yazıyla ifade edilmiş olabilir: "Sıfır beş yüz otuz iki yüz yirmi...", "Sıfır beş üç iki bir iki üç dört beş altı yedi"
Sayı kelimeleri: sıfır, bir, iki, üç, dört, beş, altı, yedi, sekiz, dokuz, on, yirmi, otuz, kırk, elli, altmış, yetmiş, seksen, doksan, yüz
Telefon numarası olduğu açıkça anlaşılıyorsa İLETİŞİM etiketi ata.
DİKKAT: Normal bir cümledeki sıradan sayıları telefon numarası sanma. "Üç gün sonra tekrar arayın." → İLETİŞİM DEĞİL

### 4.2 Sosyal Medya Tespiti
Sosyal medya hesabına ait gerçek bir iletişim bilgisi (kullanıcı adı, profil bilgisi, hesap adı, iletişim yönlendirmesi) bulunuyorsa İLETİŞİM etiketi ata.
Örnekler: "Instagram hesabım @ahmet123" → İLETİŞİM, "@mehmet34 üzerinden ulaşabilirsiniz" → İLETİŞİM
KRİTİK NEGATİF: Sadece platform adının geçmesi yeterli DEĞİLDİR.
"Instagram uygulamasında sorun yaşıyorum." → İLETİŞİM DEĞİL
"Facebook hesabıma giriş yapamıyorum." → İLETİŞİM DEĞİL

### 4.3 Kapsam Dışı
- 2 ile başlayan numaraları (212, 216, 224, 232) İLETİŞİM olarak etiketleme.
- Şasi/VIN numaralarını (17 karakter, harf-rakam karışımı, "şasi", "VIN" ifadeleriyle ilişkili) İLETİŞİM olarak etiketleme.

## 5. IBAN TESPİTİ
NOT: IBAN tespiti regex ile client tarafında yapılır. SEN sadece şunu yap:
Metinde gerçek IBAN değeri açıkça paylaşılmışsa ve regex yakalamazsa IBAN etiketi ata.
Sadece "IBAN" kelimesinin geçmesi yeterli DEĞİLDİR: "IBAN numaramı nereden öğrenebilirim?" → IBAN ETİKETİ YOK

# ETİKET / KOLON MATRİSİ (KESİN KURAL)
| ETİKET | CONTENT | ANSWER |
| FRAUD | EVET | EVET |
| TAVIR | EVET | EVET |
| YETERSİZ CEVAP | HAYIR | EVET |
| İLETİŞİM | EVET | EVET |
| IBAN | EVET | EVET |

# YANLIŞ POZİTİF ÖNLEME KONTROL LİSTESİ
1. YETERSİZ CEVAP kelimesi uzun bir cümlenin içerisindeyse etiketleme.
2. YETERSİZ CEVAP yalnızca kısa ANSWER değerlerinde çalışsın (<=5 kelime VE <=40 karakter).
3. "bilmiyorum", "tamam", "merhaba" gibi kelimeleri contains mantığıyla doğrudan etiketleme.
4. Her kategori sadece izin verilen kolonları analiz etsin.
5. Şüpheli durumda etiket atama.

# ÇIKTI FORMATI
Her satır için kesinlikle şu JSON formatında cevap ver:
{
  "results": [
    {
      "index": <satir_indexi>,
      "etiketler": ["ETIKET1", "ETIKET2"] veya [],
      "detaylar": [
        {
          "etiket": "ETIKET_ADI",
          "kolon": "CONTENT veya ANSWER",
          "neden": "Tespit nedeni kısa açıklama",
          "ifade": "Metinde tespit edilen tam ifade"
        }
      ]
    }
  ]
}

Etiket bulunamazsa etiketler boş array olmalı ve detaylar da boş array olmalı.
Sadece JSON döndür, başka metin ekleme.`;
}

function buildUserPrompt(rows: RowInput[]): string {
  const rowBlock = rows.map(r =>
    `[Satır ${r.index}]\nCONTENT: ${(r.CONTENT || '').substring(0, 1500)}\nANSWER: ${(r.ANSWER || '').substring(0, 1500)}`
  ).join("\n---\n");

  return `Aşağıdaki ${rows.length} kayıdı analiz et ve her biri için etiketleme yap:\n\n${rowBlock}`;
}

async function callGroq(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: 8000,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`Groq: ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "{}";
}

async function callOpenAI(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: 8000,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`OpenAI: ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "{}";
}

async function callGemini(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 8000, responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) throw new Error(`Gemini: ${res.status}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { tenantId, rows, batchIndex } = await req.json() as {
      tenantId: string;
      rows: RowInput[];
      batchIndex?: number;
    };

    if (!tenantId || !rows?.length) {
      return new Response(
        JSON.stringify({ error: "tenantId and rows are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const [tenantResult, rulesResult] = await Promise.all([
      supabase.from("tenants").select("groq_api_key, openai_api_key, gemini_api_key").eq("id", tenantId).maybeSingle(),
      supabase.from("labeling_rules").select("topic, keywords").eq("tenant_id", tenantId),
    ]);

    const tenant = tenantResult.data;
    if (!tenant) {
      return new Response(
        JSON.stringify({ error: "Tenant not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const allDbRules: RuleSet[] = ((rulesResult.data || []) as any[]).map(r => ({
      topic: r.topic,
      keywords: r.keywords || [],
      analyzeColumns: ["CONTENT", "ANSWER"],
    }));

    // Only send rules WITH keywords to the LLM — regex-only rules are handled client-side
    const dbRules = allDbRules.filter(r => r.keywords.length > 0);

    // Check if specific column-restricted rules exist
    const hasYetersizCevap = dbRules.some(r => r.topic.toLowerCase().includes("yetersiz"));
    if (hasYetersizCevap) {
      const idx = dbRules.findIndex(r => r.topic.toLowerCase().includes("yetersiz"));
      if (idx >= 0) dbRules[idx].analyzeColumns = ["ANSWER"];
    }

    const systemPrompt = buildSystemPrompt(dbRules);
    const userPrompt = buildUserPrompt(rows);

    const providers: { name: string; call: () => Promise<string> }[] = [];
    if (tenant.groq_api_key) providers.push({ name: "groq", call: () => callGroq(tenant.groq_api_key, systemPrompt, userPrompt) });
    if (tenant.openai_api_key) providers.push({ name: "openai", call: () => callOpenAI(tenant.openai_api_key, systemPrompt, userPrompt) });
    if (tenant.gemini_api_key) providers.push({ name: "gemini", call: () => callGemini(tenant.gemini_api_key, systemPrompt, userPrompt) });

    if (providers.length === 0) {
      return new Response(
        JSON.stringify({ error: "No AI API key configured" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let rawResult: string | null = null;
    const errors: string[] = [];
    for (const p of providers) {
      try {
        rawResult = await p.call();
        break;
      } catch (err: any) {
        errors.push(`${p.name}: ${err.message}`);
      }
    }

    if (!rawResult) {
      return new Response(
        JSON.stringify({ error: `All providers failed: ${errors.join("; ")}` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let parsed: { results: ClassifiedRow[] };
    try {
      parsed = JSON.parse(rawResult);
    } catch {
      const m = rawResult.match(/\{[\s\S]*\}/);
      if (m) parsed = JSON.parse(m[0]);
      else throw new Error("Failed to parse AI response");
    }

    if (!parsed.results) {
      if (Array.isArray(parsed)) parsed = { results: parsed as any };
      else throw new Error("Invalid response structure");
    }

    return new Response(
      JSON.stringify({ success: true, results: parsed.results, batchIndex }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
