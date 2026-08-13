import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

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

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.tenant_id) {
      return new Response(JSON.stringify({ error: "No tenant found" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: tenant } = await adminClient
      .from("tenants")
      .select("hume_api_key")
      .eq("id", profile.tenant_id)
      .maybeSingle();

    if (!tenant?.hume_api_key) {
      return new Response(
        JSON.stringify({
          error: "Hume AI API key not configured",
          code: "NO_API_KEY",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const body = await req.json();
    const { audio, text } = body;

    if (!audio && !text) {
      return new Response(
        JSON.stringify({ error: "No audio or text provided" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const payload: Record<string, unknown> = {
      models: {
        prosody: {},
      },
      raw_text: false,
    };

    if (audio) {
      payload.data = audio;
    }
    if (text) {
      payload.raw_text = true;
      payload.models = {
        ...payload.models as Record<string, unknown>,
        language: {},
      };
      payload.data = text;
    }

    const humeResponse = await fetch(
      "https://api.hume.ai/v0/stream/models",
      {
        method: "POST",
        headers: {
          "X-Hume-Api-Key": tenant.hume_api_key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    if (!humeResponse.ok) {
      const errorText = await humeResponse.text();
      console.error("Hume API error:", humeResponse.status, errorText);
      return new Response(
        JSON.stringify({
          error: "Hume API request failed",
          status: humeResponse.status,
          details: errorText,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const humeData = await humeResponse.json();

    const emotions = extractEmotions(humeData);

    return new Response(JSON.stringify(emotions), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: String(err) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

interface EmotionScore {
  name: string;
  score: number;
}

interface EmotionResult {
  sentiment: number;
  confidence: number;
  stress: number;
  energy: number;
  engagement: number;
  dominantEmotion: string;
  topEmotions: { name: string; score: number }[];
  raw?: EmotionScore[];
}

function extractEmotions(humeData: Record<string, unknown>): EmotionResult {
  let allEmotions: EmotionScore[] = [];

  const prosody = humeData.prosody as
    | { predictions?: { emotions?: EmotionScore[] }[] }
    | undefined;
  if (prosody?.predictions) {
    for (const pred of prosody.predictions) {
      if (pred.emotions) {
        allEmotions = pred.emotions;
        break;
      }
    }
  }

  const language = humeData.language as
    | { predictions?: { emotions?: EmotionScore[] }[] }
    | undefined;
  if (language?.predictions && allEmotions.length === 0) {
    for (const pred of language.predictions) {
      if (pred.emotions) {
        allEmotions = pred.emotions;
        break;
      }
    }
  }

  if (allEmotions.length === 0) {
    return {
      sentiment: 0,
      confidence: 0.5,
      stress: 0.3,
      energy: 0.5,
      engagement: 0.5,
      dominantEmotion: "neutral",
      topEmotions: [],
    };
  }

  const emotionMap = new Map<string, number>();
  for (const e of allEmotions) {
    emotionMap.set(e.name.toLowerCase(), e.score);
  }

  const get = (name: string) => emotionMap.get(name) || 0;

  const positiveEmotions =
    get("joy") +
    get("amusement") +
    get("excitement") +
    get("interest") +
    get("love") +
    get("admiration") +
    get("gratitude") +
    get("pride") +
    get("relief") +
    get("satisfaction") +
    get("triumph");

  const negativeEmotions =
    get("anger") +
    get("contempt") +
    get("disgust") +
    get("distress") +
    get("fear") +
    get("guilt") +
    get("horror") +
    get("sadness") +
    get("shame");

  const totalSentiment = positiveEmotions + negativeEmotions || 1;
  const sentiment =
    (positiveEmotions - negativeEmotions) / totalSentiment;

  const confidence =
    Math.min(
      1,
      get("determination") * 0.3 +
        get("pride") * 0.2 +
        get("triumph") * 0.2 +
        get("satisfaction") * 0.15 +
        get("calmness") * 0.15 +
        0.2
    );

  const stress =
    Math.min(
      1,
      get("anxiety") * 0.3 +
        get("fear") * 0.2 +
        get("distress") * 0.2 +
        get("awkwardness") * 0.15 +
        get("confusion") * 0.15
    );

  const energy =
    Math.min(
      1,
      get("excitement") * 0.25 +
        get("ecstasy") * 0.2 +
        get("amusement") * 0.15 +
        get("surprise (positive)") * 0.15 +
        get("interest") * 0.15 +
        get("enthusiasm") * 0.1 +
        0.1
    );

  const engagement =
    Math.min(
      1,
      get("interest") * 0.3 +
        get("concentration") * 0.25 +
        get("contemplation") * 0.15 +
        get("realization") * 0.15 +
        get("desire") * 0.15 +
        0.1
    );

  const sorted = [...allEmotions].sort((a, b) => b.score - a.score);
  const dominantEmotion = sorted[0]?.name || "neutral";
  const topEmotions = sorted.slice(0, 5).map((e) => ({
    name: e.name,
    score: Number(e.score.toFixed(4)),
  }));

  return {
    sentiment: Number(Math.max(-1, Math.min(1, sentiment)).toFixed(4)),
    confidence: Number(confidence.toFixed(4)),
    stress: Number(stress.toFixed(4)),
    energy: Number(energy.toFixed(4)),
    engagement: Number(engagement.toFixed(4)),
    dominantEmotion,
    topEmotions,
  };
}
