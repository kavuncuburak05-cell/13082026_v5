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
    const body = await req.json();

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Recall.ai sends status change webhooks with event type
    const eventType = body.event || body.status?.code;
    const botId = body.bot_id || body.data?.bot_id || body.id;
    const metadata = body.data?.metadata || body.metadata || {};

    if (!botId && !metadata.meeting_recording_id) {
      return new Response(
        JSON.stringify({ received: true, skipped: "no bot_id or meeting_recording_id" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Find the meeting record by recall_bot_id or metadata
    let meetingRecord;
    if (metadata.meeting_recording_id) {
      const { data } = await adminClient
        .from("meeting_recordings")
        .select("*")
        .eq("id", metadata.meeting_recording_id)
        .maybeSingle();
      meetingRecord = data;
    }

    if (!meetingRecord && botId) {
      const { data } = await adminClient
        .from("meeting_recordings")
        .select("*")
        .eq("recall_bot_id", botId)
        .maybeSingle();
      meetingRecord = data;
    }

    if (!meetingRecord) {
      return new Response(
        JSON.stringify({ received: true, skipped: "meeting record not found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle different status events from Recall.ai
    const statusMap: Record<string, string> = {
      "call_started": "recording",
      "in_call_recording": "recording",
      "recording": "recording",
      "in_call_not_recording": "joining",
      "joining_call": "joining",
      "call_ended": "processing",
      "done": "processing",
      "fatal": "failed",
      "analysis_done": "completed",
    };

    const newStatus = statusMap[eventType] || meetingRecord.status;
    const updateData: Record<string, unknown> = {
      status: newStatus,
      updated_at: new Date().toISOString(),
    };

    // If the bot started recording, mark started_at
    if (eventType === "call_started" || eventType === "recording") {
      updateData.started_at = new Date().toISOString();
    }

    // If call ended, mark ended_at
    if (eventType === "call_ended" || eventType === "done") {
      updateData.ended_at = new Date().toISOString();
    }

    // If fatal error
    if (eventType === "fatal") {
      updateData.error_message = body.data?.message || body.message || "Bot encountered a fatal error";
    }

    // Check if recording/transcript data is available
    if (body.data?.recording_url || body.recording_url) {
      updateData.recording_url = body.data?.recording_url || body.recording_url;
    }

    if (body.data?.transcript || body.transcript) {
      const transcript = body.data?.transcript || body.transcript;
      if (Array.isArray(transcript)) {
        updateData.transcript = transcript
          .map((t: { speaker: string; words: string }) => `${t.speaker}: ${t.words}`)
          .join("\n");
      } else if (typeof transcript === "string") {
        updateData.transcript = transcript;
      }
    }

    if (body.data?.participants || body.participants) {
      updateData.participants = body.data?.participants || body.participants;
    }

    if (body.data?.duration_seconds || body.duration) {
      updateData.duration_seconds = body.data?.duration_seconds || body.duration;
    }

    // If we have the recording URL, fetch bot details for full transcript
    if ((eventType === "done" || eventType === "call_ended") && meetingRecord.recall_bot_id) {
      try {
        // Get tenant API key
        const { data: tenant } = await adminClient
          .from("tenants")
          .select("recall_api_key")
          .eq("id", meetingRecord.tenant_id)
          .maybeSingle();

        if (tenant?.recall_api_key) {
          // Fetch bot details from Recall.ai for full data
          const botResponse = await fetch(
            `https://us-west-2.recall.ai/api/v1/bot/${meetingRecord.recall_bot_id}/`,
            {
              headers: { "Authorization": `Token ${tenant.recall_api_key}` },
            }
          );

          if (botResponse.ok) {
            const botData = await botResponse.json();

            if (botData.video_url) {
              updateData.recording_url = botData.video_url;
            }

            if (botData.meeting_participants) {
              updateData.participants = botData.meeting_participants;
            }

            // Get transcript
            const transcriptResponse = await fetch(
              `https://us-west-2.recall.ai/api/v1/bot/${meetingRecord.recall_bot_id}/transcript/`,
              {
                headers: { "Authorization": `Token ${tenant.recall_api_key}` },
              }
            );

            if (transcriptResponse.ok) {
              const transcriptData = await transcriptResponse.json();
              if (Array.isArray(transcriptData)) {
                updateData.transcript = transcriptData
                  .map((t: { speaker: string; words: Array<{ text: string }> | string }) => {
                    const words = Array.isArray(t.words)
                      ? t.words.map((w) => w.text).join(" ")
                      : t.words;
                    return `${t.speaker}: ${words}`;
                  })
                  .join("\n");
              }
            }

            // Calculate duration from bot data
            if (botData.meeting_metadata?.duration) {
              updateData.duration_seconds = Math.round(botData.meeting_metadata.duration);
            }

            updateData.status = "completed";
          }
        }
      } catch (fetchErr) {
        console.error("Error fetching bot details:", fetchErr);
      }
    }

    // Update the meeting record
    await adminClient
      .from("meeting_recordings")
      .update(updateData)
      .eq("id", meetingRecord.id);

    return new Response(
      JSON.stringify({ received: true, meeting_id: meetingRecord.id, new_status: updateData.status }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Webhook error:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
