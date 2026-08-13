import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-API-Key",
};

interface VideoRequest {
  title: string;
  script?: string;
  avatar_id?: string;
  voice_id?: string;
  provider?: 'heygen' | 'colossyan';
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const startTime = Date.now();
    const apiKey = req.headers.get("X-API-Key") || req.headers.get("Authorization")?.replace("Bearer ", "");

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "API key is required" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const { createClient } = await import("jsr:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate API key and permissions
    const { data: validationData, error: validationError } = await supabase.rpc(
      "validate_api_key",
      { key_to_check: apiKey }
    );

    if (validationError || !validationData || validationData.length === 0) {
      return new Response(
        JSON.stringify({ error: "Invalid API key" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const validation = validationData[0];
    const tenantId = validation.tenant_uuid;
    const permissions = validation.key_permissions;
    const rateLimitReached = validation.rate_limit_reached;

    if (rateLimitReached) {
      return new Response(
        JSON.stringify({ error: "Rate limit exceeded" }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "X-RateLimit-Remaining": "0"
          },
        }
      );
    }

    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    const videoId = pathParts[pathParts.length - 1];

    let response: Response;
    let statusCode = 200;

    if (req.method === "GET" && videoId && videoId !== "api-v1-videos") {
      // GET /api-v1-videos/:id - Get specific video
      if (!permissions.read_videos) {
        statusCode = 403;
        response = new Response(
          JSON.stringify({ error: "Permission denied: read_videos required" }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } else {
        const { data: video, error } = await supabase
          .from("savatar_videos")
          .select("*")
          .eq("id", videoId)
          .eq("tenant_id", tenantId)
          .maybeSingle();

        if (error) {
          statusCode = 500;
          response = new Response(
            JSON.stringify({ error: error.message }),
            {
              status: 500,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else if (!video) {
          statusCode = 404;
          response = new Response(
            JSON.stringify({ error: "Video not found" }),
            {
              status: 404,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else {
          response = new Response(
            JSON.stringify({ success: true, data: video }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }
      }
    } else if (req.method === "GET") {
      // GET /api-v1-videos - List all videos
      if (!permissions.read_videos) {
        statusCode = 403;
        response = new Response(
          JSON.stringify({ error: "Permission denied: read_videos required" }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } else {
        const page = parseInt(url.searchParams.get("page") || "1");
        const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
        const offset = (page - 1) * limit;

        const { data: videos, error, count } = await supabase
          .from("savatar_videos")
          .select("*", { count: "exact" })
          .eq("tenant_id", tenantId)
          .order("created_at", { ascending: false })
          .range(offset, offset + limit - 1);

        if (error) {
          statusCode = 500;
          response = new Response(
            JSON.stringify({ error: error.message }),
            {
              status: 500,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else {
          response = new Response(
            JSON.stringify({
              success: true,
              data: videos,
              pagination: {
                page,
                limit,
                total: count || 0,
                total_pages: Math.ceil((count || 0) / limit),
              },
            }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }
      }
    } else if (req.method === "POST") {
      // POST /api-v1-videos - Create new video
      if (!permissions.create_video) {
        statusCode = 403;
        response = new Response(
          JSON.stringify({ error: "Permission denied: create_video required" }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } else {
        const body: VideoRequest = await req.json();

        if (!body.title) {
          statusCode = 400;
          response = new Response(
            JSON.stringify({ error: "Title is required" }),
            {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else {
          const provider = body.provider || 'heygen';

          // Get tenant API keys for the provider
          const { data: tenant } = await supabase
            .from("tenants")
            .select("heygen_api_key, colossyan_api_key")
            .eq("id", tenantId)
            .maybeSingle();

          if (!tenant || (provider === 'heygen' && !tenant.heygen_api_key) || (provider === 'colossyan' && !tenant.colossyan_api_key)) {
            statusCode = 400;
            response = new Response(
              JSON.stringify({ error: `${provider} API key not configured for your account` }),
              {
                status: 400,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              }
            );
          } else {
            // Insert video record
            const { data: video, error: insertError } = await supabase
              .from("savatar_videos")
              .insert({
                tenant_id: tenantId,
                title: body.title,
                script: body.script,
                avatar_id: body.avatar_id,
                voice_id: body.voice_id,
                provider,
                status: 'pending',
              })
              .select()
              .single();

            if (insertError) {
              statusCode = 500;
              response = new Response(
                JSON.stringify({ error: insertError.message }),
                {
                  status: 500,
                  headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
              );
            } else {
              // Call appropriate video creation function based on provider
              const functionName = provider === 'heygen' ? 'create-heygen-video' : 'create-colossyan-video';

              try {
                const videoResponse = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
                  method: 'POST',
                  headers: {
                    'Authorization': `Bearer ${supabaseServiceKey}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    videoId: video.id,
                    title: body.title,
                    script: body.script,
                    avatar_id: body.avatar_id,
                    voice_id: body.voice_id,
                  }),
                });

                const videoData = await videoResponse.json();

                statusCode = 201;
                response = new Response(
                  JSON.stringify({
                    success: true,
                    data: video,
                    external_data: videoData,
                  }),
                  {
                    status: 201,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                  }
                );
              } catch (error) {
                statusCode = 500;
                response = new Response(
                  JSON.stringify({
                    success: true,
                    data: video,
                    warning: `Video created in database but ${provider} API call failed: ${error.message}`
                  }),
                  {
                    status: 201,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                  }
                );
              }
            }
          }
        }
      }
    } else if (req.method === "PUT" && videoId && videoId !== "api-v1-videos") {
      // PUT /api-v1-videos/:id - Update video
      if (!permissions.create_video) {
        statusCode = 403;
        response = new Response(
          JSON.stringify({ error: "Permission denied: create_video required" }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } else {
        const body = await req.json();
        const updateData: any = {};

        if (body.title !== undefined) updateData.title = body.title;
        if (body.script !== undefined) updateData.script = body.script;
        if (body.status !== undefined) updateData.status = body.status;

        const { data: video, error: updateError } = await supabase
          .from("savatar_videos")
          .update(updateData)
          .eq("id", videoId)
          .eq("tenant_id", tenantId)
          .select()
          .single();

        if (updateError) {
          statusCode = 400;
          response = new Response(
            JSON.stringify({ error: updateError.message }),
            {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else {
          response = new Response(
            JSON.stringify({ success: true, data: video }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }
      }
    } else if (req.method === "DELETE" && videoId && videoId !== "api-v1-videos") {
      // DELETE /api-v1-videos/:id - Delete video
      if (!permissions.create_video) {
        statusCode = 403;
        response = new Response(
          JSON.stringify({ error: "Permission denied: create_video required" }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } else {
        const { error: deleteError } = await supabase
          .from("savatar_videos")
          .delete()
          .eq("id", videoId)
          .eq("tenant_id", tenantId);

        if (deleteError) {
          statusCode = 400;
          response = new Response(
            JSON.stringify({ error: deleteError.message }),
            {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else {
          response = new Response(
            JSON.stringify({ success: true, message: "Video deleted successfully" }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }
      }
    } else {
      statusCode = 405;
      response = new Response(
        JSON.stringify({ error: "Method not allowed" }),
        {
          status: 405,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Log API usage
    const responseTime = Date.now() - startTime;
    await supabase.rpc("log_api_usage", {
      key_id: validationData[0].id,
      tenant_uuid: tenantId,
      endpoint_path: url.pathname,
      http_method: req.method,
      response_status: statusCode,
      response_ms: responseTime,
    });

    return response;
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
