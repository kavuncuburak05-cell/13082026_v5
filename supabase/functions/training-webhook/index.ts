import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey, X-API-Key, X-Tenant-Id",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const url = new URL(req.url);
    const apiKey = req.headers.get("X-API-Key");
    const authHeader = req.headers.get("Authorization");

    if (!apiKey && !authHeader) {
      return jsonResponse(
        { error: "Unauthorized", message: "X-API-Key header or Authorization required" },
        401,
      );
    }

    let tenantId: string | null = null;

    if (apiKey) {
      const { data: keyData } = await supabase
        .from("api_keys")
        .select("tenant_id, is_active, permissions")
        .eq("key", apiKey)
        .maybeSingle();

      if (!keyData || !keyData.is_active) {
        return jsonResponse({ error: "Invalid or inactive API key" }, 401);
      }
      tenantId = keyData.tenant_id;
    } else if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: userData } = await supabase.auth.getUser(token);
      if (!userData?.user) {
        return jsonResponse({ error: "Invalid token" }, 401);
      }
      const { data: profile } = await supabase
        .from("user_profiles")
        .select("tenant_id")
        .eq("id", userData.user.id)
        .maybeSingle();
      tenantId = profile?.tenant_id || null;
    }

    if (!tenantId) {
      return jsonResponse({ error: "Tenant not found" }, 403);
    }

    // ─── PULL: GET /training-webhook ───
    if (req.method === "GET") {
      return await handlePull(supabase, url, tenantId);
    }

    // ─── PUSH: POST /training-webhook ───
    if (req.method === "POST") {
      return await handlePush(supabase, req, tenantId);
    }

    return jsonResponse({ error: "Method not allowed" }, 405);
  } catch (error) {
    console.error("Training webhook error:", error);
    return jsonResponse(
      { error: "Internal Server Error", message: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
});

async function handlePull(
  supabase: ReturnType<typeof createClient>,
  url: URL,
  tenantId: string,
) {
  const videoId = url.searchParams.get("video_id");
  const category = url.searchParams.get("category");
  const agentId = url.searchParams.get("agent_id");
  const activeOnly = url.searchParams.get("active") !== "false";
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 200);
  const offset = parseInt(url.searchParams.get("offset") || "0");

  const selectFields =
    "id, title, description, video_url, thumbnail_url, category, media_type, duration_seconds, is_active, agent_id, tags, sort_order, created_at, updated_at";

  // Single video by ID
  if (videoId) {
    const { data, error } = await supabase
      .from("training_videos")
      .select(selectFields)
      .eq("id", videoId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (error) return jsonResponse({ error: "Query error", message: error.message }, 500);
    if (!data) return jsonResponse({ error: "Training video not found" }, 404);

    return jsonResponse({ success: true, data });
  }

  // List videos with filters
  let query = supabase
    .from("training_videos")
    .select(selectFields, { count: "exact" })
    .eq("tenant_id", tenantId)
    .order("sort_order", { ascending: true })
    .range(offset, offset + limit - 1);

  if (activeOnly) query = query.eq("is_active", true);
  if (category) query = query.eq("category", category);
  if (agentId) query = query.eq("agent_id", agentId);

  const { data, error, count } = await query;

  if (error) return jsonResponse({ error: "Query error", message: error.message }, 500);

  return jsonResponse({
    success: true,
    data: data || [],
    pagination: { total: count || 0, limit, offset },
  });
}

async function handlePush(
  supabase: ReturnType<typeof createClient>,
  req: Request,
  tenantId: string,
) {
  const body = await req.json();
  const event = body.event as string;
  const videoId = body.video_id as string;

  if (!event || !videoId) {
    return jsonResponse(
      { error: "Bad Request", message: "'event' and 'video_id' are required. event: created | updated | deleted" },
      400,
    );
  }

  if (!["created", "updated", "deleted"].includes(event)) {
    return jsonResponse(
      { error: "Bad Request", message: "event must be one of: created, updated, deleted" },
      400,
    );
  }

  // Fetch the video data (unless deleted)
  let videoData = null;
  if (event !== "deleted") {
    const { data } = await supabase
      .from("training_videos")
      .select("id, title, description, video_url, thumbnail_url, category, media_type, duration_seconds, is_active, agent_id, tags, sort_order, created_at, updated_at")
      .eq("id", videoId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    videoData = data;

    if (!videoData) {
      return jsonResponse({ error: "Training video not found in this tenant" }, 404);
    }
  }

  // Get tenant's training_webhook_url
  const { data: tenant } = await supabase
    .from("tenants")
    .select("training_webhook_url, name")
    .eq("id", tenantId)
    .maybeSingle();

  if (!tenant?.training_webhook_url) {
    return jsonResponse({
      success: false,
      message: "No training_webhook_url configured for this tenant. Set it in tenant settings.",
    }, 422);
  }

  const webhookPayload = {
    event,
    timestamp: new Date().toISOString(),
    tenant: { id: tenantId, name: tenant.name },
    training_video: event === "deleted" ? { id: videoId } : videoData,
  };

  // Fire webhook to external platform
  try {
    const response = await fetch(tenant.training_webhook_url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(webhookPayload),
    });

    return jsonResponse({
      success: true,
      message: `Webhook sent to external platform`,
      webhook_status: response.status,
      webhook_response: response.ok ? "OK" : await response.text().catch(() => "No response body"),
      payload_sent: webhookPayload,
    });
  } catch (fetchError) {
    return jsonResponse({
      success: false,
      message: "Failed to reach external webhook URL",
      error: fetchError instanceof Error ? fetchError.message : "Unknown fetch error",
      webhook_url: tenant.training_webhook_url,
      payload_attempted: webhookPayload,
    }, 502);
  }
}
