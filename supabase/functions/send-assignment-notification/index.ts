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
      .select("resend_api_key, tenant_name")
      .eq("id", callerProfile.tenant_id)
      .maybeSingle();

    if (!tenant?.resend_api_key) {
      return new Response(
        JSON.stringify({ error: "Resend API key not configured" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { assignedUserIds, title, description, dueDate, durationMinutes, agentName, type } = body;

    if (!assignedUserIds || !Array.isArray(assignedUserIds) || assignedUserIds.length === 0) {
      return new Response(
        JSON.stringify({ error: "assignedUserIds is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (!title) {
      return new Response(
        JSON.stringify({ error: "title is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: assignedUsers } = await serviceSupabase
      .from("user_profiles")
      .select("id, email, full_name")
      .in("id", assignedUserIds);

    if (!assignedUsers || assignedUsers.length === 0) {
      return new Response(
        JSON.stringify({ error: "No user profiles found for the given IDs" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const assignerName = callerProfile.full_name || callerProfile.email || "Yonetici";
    const tenantName = tenant.tenant_name || "SaiPlay";
    const isTraining = type === "training";

    const results: { email: string; success: boolean; error?: string }[] = [];

    for (const assignedUser of assignedUsers) {
      if (!assignedUser.email) continue;

      const userName = assignedUser.full_name || assignedUser.email;

      const htmlContent = buildAssignmentEmailHtml({
        userName,
        assignerName,
        tenantName,
        title,
        description,
        dueDate,
        durationMinutes,
        agentName,
        isTraining,
      });

      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${tenant.resend_api_key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: `SaiPlay <onboarding@resend.dev>`,
            to: [assignedUser.email],
            subject: isTraining
              ? `Yeni Egitim Atamasi: ${title}`
              : `Yeni Gorev Atamasi: ${title}`,
            html: htmlContent,
          }),
        });

        if (!res.ok) {
          const errBody = await res.text();
          results.push({ email: assignedUser.email, success: false, error: errBody });
        } else {
          results.push({ email: assignedUser.email, success: true });
        }
      } catch (e) {
        results.push({
          email: assignedUser.email,
          success: false,
          error: e instanceof Error ? e.message : "Unknown error",
        });
      }
    }

    return new Response(
      JSON.stringify({ success: true, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function buildAssignmentEmailHtml(params: {
  userName: string;
  assignerName: string;
  tenantName: string;
  title: string;
  description?: string;
  dueDate?: string;
  durationMinutes?: number;
  agentName?: string;
  isTraining: boolean;
}): string {
  const { userName, assignerName, tenantName, title, description, dueDate, durationMinutes, agentName, isTraining } = params;

  const typeLabel = isTraining ? "Egitim" : "Gorev";
  const dueDateFormatted = dueDate
    ? new Date(dueDate).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })
    : null;

  let detailsHtml = "";
  if (agentName) {
    detailsHtml += `<tr><td style="padding:8px 12px;font-weight:600;color:#374151;border-bottom:1px solid #f3f4f6;">Senaryo</td><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #f3f4f6;">${agentName}</td></tr>`;
  }
  if (description) {
    detailsHtml += `<tr><td style="padding:8px 12px;font-weight:600;color:#374151;border-bottom:1px solid #f3f4f6;">Aciklama</td><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #f3f4f6;">${description}</td></tr>`;
  }
  if (dueDateFormatted) {
    detailsHtml += `<tr><td style="padding:8px 12px;font-weight:600;color:#374151;border-bottom:1px solid #f3f4f6;">Son Tarih</td><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #f3f4f6;">${dueDateFormatted}</td></tr>`;
  }
  if (durationMinutes) {
    detailsHtml += `<tr><td style="padding:8px 12px;font-weight:600;color:#374151;border-bottom:1px solid #f3f4f6;">Sure</td><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #f3f4f6;">${durationMinutes} dakika</td></tr>`;
  }

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:600px;margin:40px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.07);">
    <div style="background:linear-gradient(135deg,#059669,#047857);padding:32px 24px;text-align:center;">
      <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Yeni ${typeLabel} Atamasi</h1>
      <p style="margin:8px 0 0;color:#d1fae5;font-size:14px;">${tenantName}</p>
    </div>
    <div style="padding:32px 24px;">
      <p style="margin:0 0 16px;color:#374151;font-size:16px;">Merhaba <strong>${userName}</strong>,</p>
      <p style="margin:0 0 24px;color:#6b7280;font-size:15px;line-height:1.6;">
        <strong>${assignerName}</strong> tarafindan size yeni bir ${typeLabel.toLowerCase()} atandi:
      </p>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin-bottom:24px;">
        <h2 style="margin:0 0 4px;color:#166534;font-size:18px;">${title}</h2>
      </div>
      ${detailsHtml ? `<table style="width:100%;border-collapse:collapse;margin-bottom:24px;">${detailsHtml}</table>` : ""}
      <p style="margin:0;color:#6b7280;font-size:14px;line-height:1.5;">
        Lutfen SaiPlay platformuna girerek ${typeLabel.toLowerCase()}inizi tamamlayiniz.
      </p>
    </div>
    <div style="padding:16px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;text-align:center;">
      <p style="margin:0;color:#9ca3af;font-size:12px;">Bu e-posta ${tenantName} SaiPlay platformu tarafindan otomatik gonderilmistir.</p>
    </div>
  </div>
</body>
</html>`;
}
