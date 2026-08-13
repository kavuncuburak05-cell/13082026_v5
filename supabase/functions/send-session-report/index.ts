import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await authClient.auth.getUser();
    if (userError || !user) throw new Error("Unauthorized");

    const serviceSupabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: callerProfile } = await serviceSupabase
      .from("user_profiles")
      .select("tenant_id, full_name, email")
      .eq("id", user.id)
      .maybeSingle();
    if (!callerProfile?.tenant_id) throw new Error("User profile not found");

    const { data: tenant } = await serviceSupabase
      .from("tenants")
      .select("resend_api_key, tenant_name, session_report_email")
      .eq("id", callerProfile.tenant_id)
      .maybeSingle();

    if (!tenant?.resend_api_key) {
      return new Response(
        JSON.stringify({ error: "Resend API key not configured" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!tenant.session_report_email) {
      return new Response(
        JSON.stringify({ error: "Session report email not configured" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { sessionId, qualityScore, summary, criteriaResults, agentName, userName } = body;

    if (!sessionId) throw new Error("sessionId is required");

    const tenantName = tenant.tenant_name || "SaiPlay";
    const participantName = userName || callerProfile.full_name || callerProfile.email || "Katilimci";
    const overallScore = qualityScore || 0;

    let criteriaHtml = "";
    if (Array.isArray(criteriaResults) && criteriaResults.length > 0) {
      const rows = criteriaResults.map((c: any) => {
        const pct = c.maxScore > 0 ? Math.round((c.score / c.maxScore) * 100) : 0;
        const color = pct >= 75 ? "#059669" : pct >= 50 ? "#d97706" : "#dc2626";
        return `<tr>
          <td style="padding:10px 12px;border-bottom:1px solid #f3f4f6;color:#374151;font-size:14px;">${c.name}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #f3f4f6;text-align:center;">
            <span style="color:${color};font-weight:700;">${c.score}</span>
            <span style="color:#9ca3af;">/${c.maxScore}</span>
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #f3f4f6;color:#6b7280;font-size:13px;">${c.feedback || ""}</td>
        </tr>`;
      }).join("");

      criteriaHtml = `
        <table style="width:100%;border-collapse:collapse;margin:24px 0;">
          <thead>
            <tr style="background:#f9fafb;">
              <th style="padding:10px 12px;text-align:left;font-size:13px;color:#6b7280;border-bottom:2px solid #e5e7eb;">Kriter</th>
              <th style="padding:10px 12px;text-align:center;font-size:13px;color:#6b7280;border-bottom:2px solid #e5e7eb;">Puan</th>
              <th style="padding:10px 12px;text-align:left;font-size:13px;color:#6b7280;border-bottom:2px solid #e5e7eb;">Geri Bildirim</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>`;
    }

    const totalScore = Array.isArray(criteriaResults) && criteriaResults.length > 0
      ? criteriaResults.reduce((s: number, c: any) => s + (c.score || 0), 0)
      : overallScore;
    const totalMax = Array.isArray(criteriaResults) && criteriaResults.length > 0
      ? criteriaResults.reduce((s: number, c: any) => s + (c.maxScore || 0), 0)
      : 100;
    const scorePct = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;
    const scoreColor = scorePct >= 75 ? "#059669" : scorePct >= 50 ? "#d97706" : "#dc2626";

    const htmlContent = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:700px;margin:40px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.07);">
    <div style="background:linear-gradient(135deg,#059669,#047857);padding:32px 24px;text-align:center;">
      <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Oturum Analiz Raporu</h1>
      <p style="margin:8px 0 0;color:#d1fae5;font-size:14px;">${tenantName}</p>
    </div>
    <div style="padding:32px 24px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:24px;">
        <div>
          <p style="margin:0 0 4px;color:#9ca3af;font-size:12px;text-transform:uppercase;">Katilimci</p>
          <p style="margin:0;color:#374151;font-size:16px;font-weight:600;">${participantName}</p>
        </div>
        <div>
          <p style="margin:0 0 4px;color:#9ca3af;font-size:12px;text-transform:uppercase;">Senaryo</p>
          <p style="margin:0;color:#374151;font-size:16px;font-weight:600;">${agentName || "Bilinmeyen"}</p>
        </div>
        <div>
          <p style="margin:0 0 4px;color:#9ca3af;font-size:12px;text-transform:uppercase;">Tarih</p>
          <p style="margin:0;color:#374151;font-size:16px;font-weight:600;">${new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
      </div>

      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
        <p style="margin:0 0 8px;color:#6b7280;font-size:14px;">Toplam Puan</p>
        <p style="margin:0;font-size:36px;font-weight:800;color:${scoreColor};">${totalScore}<span style="font-size:18px;color:#9ca3af;">/${totalMax}</span></p>
        <p style="margin:4px 0 0;color:#6b7280;font-size:13px;">(${scorePct}%)</p>
      </div>

      ${summary ? `
      <div style="margin-bottom:24px;">
        <h3 style="margin:0 0 8px;color:#374151;font-size:15px;">Ozet</h3>
        <p style="margin:0;color:#6b7280;font-size:14px;line-height:1.6;background:#f9fafb;padding:12px;border-radius:8px;">${summary}</p>
      </div>` : ""}

      ${criteriaHtml}
    </div>
    <div style="padding:16px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;text-align:center;">
      <p style="margin:0;color:#9ca3af;font-size:12px;">Bu rapor ${tenantName} SaiPlay platformu tarafindan otomatik gonderilmistir.</p>
    </div>
  </div>
</body>
</html>`;

    const reportEmails = tenant.session_report_email
      .split(",")
      .map((e: string) => e.trim())
      .filter((e: string) => e.length > 0);

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${tenant.resend_api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `SaiPlay <onboarding@resend.dev>`,
        to: reportEmails,
        subject: `Oturum Raporu: ${participantName} - ${agentName || "Senaryo"} (${scorePct}%)`,
        html: htmlContent,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      return new Response(
        JSON.stringify({ error: `Resend API error: ${errBody}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, sentTo: reportEmails }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
