import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Tenant-Id",
};

function extractResult(payload: any): any {
  if (payload?.body?.result) return payload.body.result;
  if (payload?.result) return payload.result;
  if (payload?.data?.body?.result) return payload.data.body.result;
  if (payload?.data?.result) return payload.data.result;
  return payload;
}

function deriveStatus(result: any): string {
  if (result?.appointment_confirmed === true) return "confirmed";
  if (result?.appointment_confirmed === false) return "cancelled";
  if (result?.call_status === "reached_completed") return "scheduled";
  if (result?.call_status === "not_reached" || result?.call_status === "busy") return "pending";
  if (result?.call_status === "rejected" || result?.call_status === "cancelled") return "cancelled";
  return result?.status || result?.durum || "pending";
}

function extractFields(item: any) {
  const result = extractResult(item);
  const raw = typeof item === "object" ? item : {};

  const candidateName =
    result?.candidate_name || result?.name || result?.ad_soyad || result?.isim ||
    result?.subscriber_name || result?.abone_adi ||
    raw?.candidate_name || raw?.name || null;

  const candidatePhone =
    result?.candidate_phone || result?.phone || result?.telefon ||
    result?.phone_number || result?.telefon_no ||
    raw?.candidate_phone || raw?.phone || null;

  const candidateEmail =
    result?.candidate_email || result?.email || result?.eposta ||
    raw?.candidate_email || raw?.email || null;

  const appointmentDate =
    result?.appointment_date || result?.randevu_tarihi || result?.date ||
    result?.preferred_date || result?.tercih_edilen_tarih ||
    raw?.appointment_date || raw?.date || null;

  const notes =
    result?.notes || result?.notlar || result?.aciklama ||
    raw?.notes || raw?.notlar || null;

  const status = deriveStatus(result);

  return { candidateName, candidatePhone, candidateEmail, appointmentDate, notes, status, result };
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

    const headerTenantId = req.headers.get("X-Tenant-Id");

    let payload: any;
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      payload = await req.json();
    } else if (contentType.includes("form")) {
      const formData = await req.formData();
      payload = {};
      formData.forEach((value, key) => {
        payload[key] = value;
      });
    } else {
      try {
        payload = await req.json();
      } catch {
        const text = await req.text();
        payload = { raw: text };
      }
    }

    const tenantId = headerTenantId || payload.tenant_id || null;
    const source = payload.source || "webhook";

    const topData = payload.data || payload;
    const dataArray = Array.isArray(topData) ? topData : [topData];
    const records = [];

    for (const item of dataArray) {
      const { candidateName, candidatePhone, candidateEmail, appointmentDate, notes, status, result } = extractFields(item);

      records.push({
        tenant_id: tenantId,
        data: item,
        source,
        status,
        candidate_name: candidateName,
        candidate_phone: candidatePhone,
        candidate_email: candidateEmail,
        appointment_date: appointmentDate || null,
        notes,
      });
    }

    const { data: inserted, error } = await supabase
      .from("appointment_tracking")
      .insert(records)
      .select();

    if (error) {
      console.error("Insert error:", error);
      return new Response(
        JSON.stringify({ error: "Database error", message: error.message }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `${inserted.length} kayit eklendi`,
        count: inserted.length,
        ids: inserted.map((d: any) => d.id),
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
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
