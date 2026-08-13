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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json();
    const { campaign_id, action, recipients_status, status, error_message } =
      body;

    if (!campaign_id) {
      return new Response(
        JSON.stringify({ error: "campaign_id is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { data: campaign, error: fetchError } = await supabase
      .from("email_campaigns")
      .select("id, status, sent_count, failed_count, opened_count, clicked_count, recipient_count")
      .eq("id", campaign_id)
      .maybeSingle();

    if (fetchError || !campaign) {
      return new Response(
        JSON.stringify({ error: "Campaign not found" }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (action === "update_status" && status) {
      const updateData: Record<string, any> = { status };
      if (status === "sent") updateData.sent_at = new Date().toISOString();
      if (error_message)
        updateData.webhook_response = {
          ...((campaign as any).webhook_response || {}),
          last_error: error_message,
        };

      await supabase
        .from("email_campaigns")
        .update(updateData)
        .eq("id", campaign_id);

      return new Response(
        JSON.stringify({ success: true, action: "status_updated", status }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (
      action === "update_recipients" &&
      Array.isArray(recipients_status)
    ) {
      let sentDelta = 0;
      let failedDelta = 0;
      let openedDelta = 0;
      let clickedDelta = 0;

      for (const rs of recipients_status) {
        const { email, status: rStatus, error_message: rError } = rs;
        if (!email || !rStatus) continue;

        const updateData: Record<string, any> = { status: rStatus };
        if (rStatus === "sent") updateData.sent_at = new Date().toISOString();
        if (rStatus === "opened")
          updateData.opened_at = new Date().toISOString();
        if (rStatus === "clicked")
          updateData.clicked_at = new Date().toISOString();
        if (rError) updateData.error_message = rError;

        const { data: updated } = await supabase
          .from("email_recipients")
          .update(updateData)
          .eq("campaign_id", campaign_id)
          .eq("email", email)
          .select("status")
          .maybeSingle();

        if (updated) {
          if (rStatus === "sent") sentDelta++;
          if (rStatus === "failed" || rStatus === "bounced") failedDelta++;
          if (rStatus === "opened") openedDelta++;
          if (rStatus === "clicked") clickedDelta++;
        }
      }

      const campaignUpdate: Record<string, any> = {};
      if (sentDelta > 0)
        campaignUpdate.sent_count = (campaign.sent_count || 0) + sentDelta;
      if (failedDelta > 0)
        campaignUpdate.failed_count =
          (campaign.failed_count || 0) + failedDelta;
      if (openedDelta > 0)
        campaignUpdate.opened_count =
          (campaign.opened_count || 0) + openedDelta;
      if (clickedDelta > 0)
        campaignUpdate.clicked_count =
          (campaign.clicked_count || 0) + clickedDelta;

      if (Object.keys(campaignUpdate).length > 0) {
        await supabase
          .from("email_campaigns")
          .update(campaignUpdate)
          .eq("id", campaign_id);
      }

      const totalProcessed =
        (campaign.sent_count || 0) +
        sentDelta +
        (campaign.failed_count || 0) +
        failedDelta;
      if (
        totalProcessed >= campaign.recipient_count &&
        campaign.status === "sending"
      ) {
        await supabase
          .from("email_campaigns")
          .update({ status: "sent" })
          .eq("id", campaign_id);
      }

      return new Response(
        JSON.stringify({
          success: true,
          action: "recipients_updated",
          updated: recipients_status.length,
          sent_delta: sentDelta,
          failed_delta: failedDelta,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (action === "complete") {
      await supabase
        .from("email_campaigns")
        .update({
          status: "sent",
          sent_at: new Date().toISOString(),
          ...(body.sent_count !== undefined && {
            sent_count: body.sent_count,
          }),
          ...(body.failed_count !== undefined && {
            failed_count: body.failed_count,
          }),
        })
        .eq("id", campaign_id);

      return new Response(
        JSON.stringify({ success: true, action: "campaign_completed" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        error: "Invalid action. Use: update_status, update_recipients, complete",
      }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
