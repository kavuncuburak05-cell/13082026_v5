import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Webhook-Source, X-Tenant-Id",
};

interface WebhookPayload {
  data: any | any[];
  source?: string;
  tenant_id?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get("Authorization");
    const apiKey = req.headers.get("X-API-Key");
    const webhookSource = req.headers.get("X-Webhook-Source") || "unknown";
    const headerTenantId = req.headers.get("X-Tenant-Id");

    if (!authHeader && !apiKey) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "API Key veya Authorization header gerekli"
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let tenantId: string | null = null;

    if (apiKey) {
      const { data: apiKeyData } = await supabase
        .from("api_keys")
        .select("tenant_id, is_active")
        .eq("key", apiKey)
        .maybeSingle();

      if (!apiKeyData || !apiKeyData.is_active) {
        return new Response(
          JSON.stringify({ error: "Invalid or inactive API key" }),
          {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      tenantId = apiKeyData.tenant_id;
    }

    const payload: WebhookPayload = await req.json();

    if (!payload.data) {
      return new Response(
        JSON.stringify({
          error: "Bad Request",
          message: "data alanı gerekli"
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const clientIp = req.headers.get("x-forwarded-for") ||
                     req.headers.get("x-real-ip") ||
                     "unknown";

    const headers: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      if (!key.toLowerCase().includes("authorization") &&
          !key.toLowerCase().includes("api-key")) {
        headers[key] = value;
      }
    });

    const dataArray = Array.isArray(payload.data) ? payload.data : [payload.data];

    const finalTenantId = headerTenantId || payload.tenant_id || tenantId;
    const insertRecords = [];
    const duplicates = [];

    for (const item of dataArray) {
      const phone = item.phone || item.telefon;
      const businessName = item.business_name || item.name || item.firma_adi;
      const ticaretSicilNo = item.ticaret_sicil_no || item.ticaretSicil;
      const arananFirma = item.aranan_firma || item.originalName;

      const isITOData = !!(ticaretSicilNo || item.originalName || item.uyelikDurumu ||
                          item.uyelik_durumu || item.unvan || item.ilce || item.adres);

      const detectedSource = isITOData ? 'ito' : (payload.source || webhookSource);

      let isDuplicate = false;

      if (detectedSource === 'ito' && ticaretSicilNo) {
        const { data: existing } = await supabase
          .from("webhook_data")
          .select("id, data")
          .eq("tenant_id", finalTenantId)
          .eq("source", "ito")
          .like("data->>ticaret_sicil_no", ticaretSicilNo)
          .limit(1)
          .maybeSingle();

        if (existing) {
          isDuplicate = true;
          duplicates.push({ ticaret_sicil_no: ticaretSicilNo, aranan_firma: arananFirma });
        }
      } else if (phone) {
        const { data: existing } = await supabase
          .from("webhook_data")
          .select("id, data")
          .eq("tenant_id", finalTenantId)
          .like("data->>phone", phone)
          .limit(1)
          .maybeSingle();

        if (existing) {
          isDuplicate = true;
          duplicates.push({ phone, businessName });
        }
      } else if (businessName) {
        const { data: existing } = await supabase
          .from("webhook_data")
          .select("id, data")
          .eq("tenant_id", finalTenantId)
          .ilike("data->>business_name", businessName)
          .limit(1)
          .maybeSingle();

        if (existing) {
          isDuplicate = true;
          duplicates.push({ phone: '-', businessName });
        }
      }

      if (!isDuplicate) {
        insertRecords.push({
          tenant_id: finalTenantId,
          data: item,
          source: detectedSource,
          headers: headers,
          ip_address: clientIp,
        });
      }
    }

    if (insertRecords.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: `Tüm veriler zaten mevcut (${duplicates.length} duplicate)`,
          count: 0,
          inserted: 0,
          duplicates: duplicates.length,
          duplicate_details: duplicates,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { data: insertedData, error: insertError } = await supabase
      .from("webhook_data")
      .insert(insertRecords)
      .select();

    if (insertError) {
      console.error("Insert error:", insertError);
      return new Response(
        JSON.stringify({
          error: "Database error",
          message: insertError.message
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `${insertedData.length} yeni kayıt eklendi, ${duplicates.length} duplicate atlandı`,
        count: insertedData.length,
        inserted: insertedData.length,
        duplicates: duplicates.length,
        duplicate_details: duplicates.length > 0 ? duplicates : undefined,
        ids: insertedData.map(d => d.id),
        received_at: insertedData[0]?.created_at,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(
      JSON.stringify({
        error: "Internal Server Error",
        message: error instanceof Error ? error.message : "Bilinmeyen hata"
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
