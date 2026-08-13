import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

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
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { meeting_url, title, platform } = await req.json();

    if (!meeting_url) {
      return new Response(
        JSON.stringify({ error: "meeting_url is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get user profile and tenant
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.tenant_id) {
      return new Response(
        JSON.stringify({ error: "User has no tenant" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get tenant's Recall.ai API key
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: tenant } = await adminClient
      .from("tenants")
      .select("recall_api_key")
      .eq("id", profile.tenant_id)
      .maybeSingle();

    if (!tenant?.recall_api_key) {
      return new Response(
        JSON.stringify({ error: "Recall.ai API key not configured for this tenant" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Detect platform from URL
    let detectedPlatform = platform || "teams";
    if (meeting_url.includes("zoom.us")) detectedPlatform = "zoom";
    else if (meeting_url.includes("meet.google.com")) detectedPlatform = "google_meet";
    else if (meeting_url.includes("teams.microsoft.com") || meeting_url.includes("teams.live.com")) detectedPlatform = "teams";

    // Create the meeting record first
    const { data: meetingRecord, error: insertError } = await supabase
      .from("meeting_recordings")
      .insert({
        tenant_id: profile.tenant_id,
        user_id: user.id,
        meeting_url,
        title: title || "Toplanti Kaydi",
        platform: detectedPlatform,
        status: "pending",
      })
      .select()
      .single();

    if (insertError) {
      return new Response(
        JSON.stringify({ error: "Failed to create meeting record", details: insertError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Call Recall.ai API to create a bot
    const webhookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/recall-webhook`;

    const recallBody: Record<string, unknown> = {
      meeting_url,
      bot_name: "SaRecorder Bot",
      transcription_options: {
        provider: "meeting_captions",
      },
      recording_mode: "speaker_view",
      automatic_leave: {
        waiting_room_timeout: 600,
        noone_joined_timeout: 600,
        everyone_left_timeout: 30,
      },
    };

    // Add webhook URL for status changes
    recallBody.status_changes_webhook_url = webhookUrl;
    recallBody.metadata = {
      meeting_recording_id: meetingRecord.id,
      tenant_id: profile.tenant_id,
    };

    const recallResponse = await fetch("https://us-west-2.recall.ai/api/v1/bot/", {
      method: "POST",
      headers: {
        "Authorization": `Token ${tenant.recall_api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(recallBody),
    });

    if (!recallResponse.ok) {
      const errorText = await recallResponse.text();
      const errorMsg = `Recall.ai error (HTTP ${recallResponse.status}): ${errorText}`;
      // Update record as failed
      await adminClient
        .from("meeting_recordings")
        .update({ status: "failed", error_message: errorMsg })
        .eq("id", meetingRecord.id);

      return new Response(
        JSON.stringify({ error: "Failed to create Recall.ai bot", details: errorMsg }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const recallData = await recallResponse.json();

    // Update record with bot ID and status
    await adminClient
      .from("meeting_recordings")
      .update({
        recall_bot_id: recallData.id,
        status: "joining",
      })
      .eq("id", meetingRecord.id);

    return new Response(
      JSON.stringify({
        success: true,
        meeting_id: meetingRecord.id,
        bot_id: recallData.id,
        status: "joining",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
