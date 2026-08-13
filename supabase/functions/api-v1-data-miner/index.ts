import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-API-Key",
};

interface DataMinerSearchRequest {
  query: string;
  filters?: {
    country?: string;
    industry?: string;
    company_size?: string;
  };
  limit?: number;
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

    // Check permission
    if (!permissions.use_data_miner) {
      await supabase.rpc("log_api_usage", {
        key_id: validationData[0].id,
        tenant_uuid: tenantId,
        endpoint_path: new URL(req.url).pathname,
        http_method: req.method,
        response_status: 403,
        response_ms: Date.now() - startTime,
      });

      return new Response(
        JSON.stringify({ error: "Permission denied: use_data_miner required" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    const action = pathParts[pathParts.length - 1];

    let response: Response;
    let statusCode = 200;

    if (req.method === "POST" && action === "search") {
      // POST /api-v1-data-miner/search - Perform data mining search
      const body: DataMinerSearchRequest = await req.json();

      if (!body.query) {
        statusCode = 400;
        response = new Response(
          JSON.stringify({ error: "Query is required" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } else {
        // Create a new session for this search
        const { data: session, error: sessionError } = await supabase
          .from("sata_miner_sessions")
          .insert({
            tenant_id: tenantId,
            query: body.query,
            filters: body.filters || {},
            status: 'in_progress',
          })
          .select()
          .single();

        if (sessionError) {
          statusCode = 500;
          response = new Response(
            JSON.stringify({ error: sessionError.message }),
            {
              status: 500,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else {
          // Call the sata-miner-search function to perform actual search
          try {
            const searchResponse = await fetch(`${supabaseUrl}/functions/v1/sata-miner-search`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${supabaseServiceKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                sessionId: session.id,
                query: body.query,
                filters: body.filters,
                limit: body.limit || 50,
              }),
            });

            const searchData = await searchResponse.json();

            if (!searchResponse.ok) {
              // Update session status to failed
              await supabase
                .from("sata_miner_sessions")
                .update({
                  status: 'failed',
                  error_message: searchData.error || 'Search failed',
                })
                .eq("id", session.id);

              statusCode = searchResponse.status;
              response = new Response(
                JSON.stringify({ error: searchData.error || 'Search failed' }),
                {
                  status: searchResponse.status,
                  headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
              );
            } else {
              statusCode = 200;
              response = new Response(
                JSON.stringify({
                  success: true,
                  session_id: session.id,
                  data: searchData,
                }),
                {
                  status: 200,
                  headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
              );
            }
          } catch (error) {
            // Update session status to failed
            await supabase
              .from("sata_miner_sessions")
              .update({
                status: 'failed',
                error_message: error.message,
              })
              .eq("id", session.id);

            statusCode = 500;
            response = new Response(
              JSON.stringify({ error: `Search failed: ${error.message}` }),
              {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              }
            );
          }
        }
      }
    } else if (req.method === "GET" && action === "sessions") {
      // GET /api-v1-data-miner/sessions - List all data mining sessions
      const page = parseInt(url.searchParams.get("page") || "1");
      const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
      const offset = (page - 1) * limit;

      const { data: sessions, error, count } = await supabase
        .from("sata_miner_sessions")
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
            data: sessions,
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
    } else if (req.method === "GET") {
      // GET /api-v1-data-miner/sessions/:id - Get specific session with results
      const sessionId = pathParts[pathParts.length - 1];

      if (sessionId === "api-v1-data-miner") {
        statusCode = 400;
        response = new Response(
          JSON.stringify({ error: "Invalid endpoint. Use /search or /sessions" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } else {
        const { data: session, error: sessionError } = await supabase
          .from("sata_miner_sessions")
          .select("*")
          .eq("id", sessionId)
          .eq("tenant_id", tenantId)
          .maybeSingle();

        if (sessionError) {
          statusCode = 500;
          response = new Response(
            JSON.stringify({ error: sessionError.message }),
            {
              status: 500,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else if (!session) {
          statusCode = 404;
          response = new Response(
            JSON.stringify({ error: "Session not found" }),
            {
              status: 404,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else {
          // Get results for this session
          const { data: results } = await supabase
            .from("sata_miner_results")
            .select("*")
            .eq("session_id", sessionId)
            .order("created_at", { ascending: false });

          response = new Response(
            JSON.stringify({
              success: true,
              data: {
                session,
                results: results || [],
              },
            }),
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
