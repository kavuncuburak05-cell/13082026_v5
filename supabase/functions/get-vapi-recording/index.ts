import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type",
};

async function tryFetchAudio(
  label: string,
  url: string,
  headers: Record<string, string>,
  attempts: { label: string; status?: number; ok: boolean; note?: string }[],
): Promise<Response | null> {
  try {
    const r = await fetch(url, {
      method: "GET",
      headers: new Headers({ Accept: "audio/*,application/octet-stream,*/*", ...headers }),
      redirect: "follow",
    });
    const ct = r.headers.get("Content-Type") || "";
    const isAudio = ct.startsWith("audio/") || ct === "application/octet-stream" || ct === "binary/octet-stream";
    if (r.ok && isAudio) {
      attempts.push({ label, status: r.status, ok: true });
      return r;
    }
    const body = await r.text().catch(() => "");
    attempts.push({ label, status: r.status, ok: false, note: body.slice(0, 200) });
    return null;
  } catch (e) {
    attempts.push({ label, ok: false, note: `exception: ${e instanceof Error ? e.message : String(e)}` });
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) throw new Error("Unauthorized");

    const url = new URL(req.url);
    const logId = url.searchParams.get("log_id");
    const sessionId = url.searchParams.get("session_id");

    if (!logId && !sessionId) throw new Error("log_id or session_id parameter is required");

    let callId: string | null = null;
    let tenantId: string | null = null;
    let dbRecordingUrl: string | null = null;

    if (sessionId) {
      const { data: session, error: sessionError } = await supabaseClient
        .from("roleplay_sessions")
        .select("id, tenant_id, vapi_call_id, audio_url")
        .eq("id", sessionId)
        .maybeSingle();

      if (sessionError || !session) throw new Error("Session not found or access denied");
      callId = session.vapi_call_id;
      tenantId = session.tenant_id;
      dbRecordingUrl = session.audio_url;
    } else {
      const { data: convLog, error: logError } = await supabaseClient
        .from("conversation_logs")
        .select("id, tenant_id, vapi_call_id, artifact")
        .eq("id", logId!)
        .maybeSingle();

      if (logError || !convLog) throw new Error("Call log not found or access denied");
      callId = convLog.vapi_call_id;
      tenantId = convLog.tenant_id;
      const artifact = convLog.artifact as Record<string, unknown> | null;
      dbRecordingUrl = (artifact?.recordingUrl as string) || (artifact?.stereoRecordingUrl as string) || null;
    }

    if (!tenantId) throw new Error("Tenant not found");

    const { data: tenant } = await supabaseClient
      .from("tenants")
      .select("vapi_api_key")
      .eq("id", tenantId)
      .maybeSingle();

    const vapiApiKey = tenant?.vapi_api_key;
    if (!vapiApiKey) throw new Error("VAPI API key not configured");

    const attempts: { label: string; status?: number; ok: boolean; note?: string }[] = [];
    let upstream: Response | null = null;

    // === Strategy 1: Vapi authenticated recording endpoints (recommended by Vapi) ===
    if (callId) {
      const recordingEndpoints = [
        { label: "vapi-stereo-recording", path: "stereo-recording" },
        { label: "vapi-mono-recording", path: "mono-recording" },
      ];

      for (const ep of recordingEndpoints) {
        if (upstream) break;
        upstream = await tryFetchAudio(
          ep.label,
          `https://api.vapi.ai/call/${callId}/${ep.path}`,
          { Authorization: `Bearer ${vapiApiKey}` },
          attempts,
        );
      }
    }

    // === Strategy 2: DB recording URL (if signed or directly accessible) ===
    if (!upstream && dbRecordingUrl) {
      const isSigned = dbRecordingUrl.includes("X-Amz-Signature") || dbRecordingUrl.includes("Signature=");
      if (isSigned) {
        upstream = await tryFetchAudio("db-signed-url", dbRecordingUrl, {}, attempts);
      } else {
        upstream = await tryFetchAudio("db-url-direct", dbRecordingUrl, {}, attempts);
        if (!upstream) {
          upstream = await tryFetchAudio("db-url-bearer", dbRecordingUrl, { Authorization: `Bearer ${vapiApiKey}` }, attempts);
        }
      }
    }

    // === Strategy 3: Get fresh URL from Vapi call detail, then try authenticated endpoints ===
    if (!upstream && callId) {
      try {
        const vapiRes = await fetch(`https://api.vapi.ai/call/${callId}`, {
          headers: { Authorization: `Bearer ${vapiApiKey}` },
        });
        if (vapiRes.ok) {
          const callData = await vapiRes.json();
          const recUrl = callData?.artifact?.recordingUrl
            || callData?.artifact?.stereoRecordingUrl
            || callData?.recordingUrl
            || callData?.stereoRecordingUrl;

          if (typeof recUrl === "string" && recUrl.startsWith("http") && recUrl !== dbRecordingUrl) {
            const isSigned = recUrl.includes("X-Amz-Signature");
            if (isSigned) {
              upstream = await tryFetchAudio("vapi-fresh-signed-url", recUrl, {}, attempts);
            }
          }
        }
      } catch (e) {
        attempts.push({ label: "vapi-call-detail", ok: false, note: (e as Error).message });
      }
    }

    // === All strategies exhausted ===
    if (!upstream) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Ses kaydina erisilemedi.",
          attempts,
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const audioBytes = await upstream.arrayBuffer();
    const upstreamCt = upstream.headers.get("Content-Type") || "";
    const contentType = upstreamCt.startsWith("audio/") ? upstreamCt : "audio/wav";

    return new Response(audioBytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": contentType,
        "Content-Length": String(audioBytes.byteLength),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("get-vapi-recording error:", message);
    return new Response(
      JSON.stringify({ success: false, error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
