import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const UPSTREAM_URL = "https://teknofix-saha-context-api-production.up.railway.app/api/admin/trigger-call";

interface TriggerBody {
  lead_id?: unknown;
  phone?: unknown;
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function resolveApiKey(req: Request): Promise<{ apiKey: string | null; reason?: string }> {
  const envKey = Deno.env.get("TKF_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = req.headers.get("Authorization") ?? "";

  if (supabaseUrl && anonKey && serviceKey && authHeader) {
    try {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData } = await userClient.auth.getUser();
      if (userData?.user) {
        const admin = createClient(supabaseUrl, serviceKey);
        const { data: profile } = await admin
          .from("user_profiles")
          .select("tenant_id")
          .eq("id", userData.user.id)
          .maybeSingle();
        if (profile?.tenant_id) {
          const { data: tenant } = await admin
            .from("tenants")
            .select("teknofix_api_key")
            .eq("id", profile.tenant_id)
            .maybeSingle();
          const perTenant = tenant?.teknofix_api_key?.trim();
          if (perTenant) return { apiKey: perTenant };
        }
      }
    } catch (err) {
      console.error("teknofix-trigger-call: tenant lookup failed", err);
    }
  }

  if (envKey && envKey.trim()) return { apiKey: envKey.trim() };
  const altKey = Deno.env.get("API_KEY");
  if (altKey && altKey.trim()) return { apiKey: altKey.trim() };
  return {
    apiKey: null,
    reason:
      "TeknoFix API anahtari tanimli degil. Lutfen API Yonetimi sayfasindan TeknoFix API anahtarinizi girin.",
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json(405, { success: false, safe_message: "Method not allowed" });
  }

  const { apiKey, reason } = await resolveApiKey(req);
  if (!apiKey) {
    return json(500, { success: false, safe_message: reason ?? "API anahtari bulunamadi" });
  }

  let body: TriggerBody;
  try {
    body = await req.json();
  } catch {
    return json(400, { success: false, safe_message: "Gecersiz istek govdesi" });
  }

  const lead_id = typeof body.lead_id === "string" ? body.lead_id.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";

  if (!lead_id || !phone) {
    return json(400, {
      success: false,
      safe_message: "lead_id ve phone alanlari zorunludur",
    });
  }

  try {
    const upstream = await fetch(UPSTREAM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({ lead_id, phone }),
    });

    const text = await upstream.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { raw: text };
    }

    return new Response(JSON.stringify(payload ?? { success: false, safe_message: "Bos cevap" }), {
      status: upstream.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return json(502, {
      success: false,
      safe_message: `Arama servisine ulasilamadi: ${message}`,
    });
  }
});
