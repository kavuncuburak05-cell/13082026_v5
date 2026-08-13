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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify the caller is a superadmin
    const callerClient = createClient(supabaseUrl, serviceRoleKey);
    const anonClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);

    const { data: { user: caller }, error: authError } = await anonClient.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if caller is superadmin
    const { data: callerProfile } = await callerClient
      .from("user_profiles")
      .select("role")
      .eq("id", caller.id)
      .single();

    if (!callerProfile || callerProfile.role !== "superadmin") {
      return new Response(JSON.stringify({ error: "Only superadmin can manage MFA" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    // Action: list factors for a user
    if (action === "list" && req.method === "GET") {
      const userId = url.searchParams.get("user_id");
      if (!userId) {
        return new Response(JSON.stringify({ error: "user_id is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data, error } = await callerClient.auth.admin.mfa.listFactors({
        userId,
      });

      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ factors: data?.factors || [] }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Action: delete a factor for a user
    if (action === "delete" && req.method === "DELETE") {
      const { user_id, factor_id } = await req.json();
      if (!user_id || !factor_id) {
        return new Response(
          JSON.stringify({ error: "user_id and factor_id are required" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      const { error } = await callerClient.auth.admin.mfa.deleteFactor({
        userId: user_id,
        id: factor_id,
      });

      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Action: list all users with their MFA status
    if (action === "users" && req.method === "GET") {
      const tenantId = url.searchParams.get("tenant_id");

      let query = callerClient
        .from("user_profiles")
        .select("id, full_name, email, tenant_id, role")
        .order("full_name");

      if (tenantId) {
        query = query.eq("tenant_id", tenantId);
      }

      const { data: users, error: usersError } = await query;

      if (usersError) {
        return new Response(JSON.stringify({ error: usersError.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get MFA factors for each user
      const usersWithMFA = await Promise.all(
        (users || []).map(async (user) => {
          const { data } = await callerClient.auth.admin.mfa.listFactors({
            userId: user.id,
          });
          const factors = data?.factors || [];
          const verifiedFactors = factors.filter((f: any) => f.status === "verified");
          const unverifiedFactors = factors.filter((f: any) => f.status === "unverified");

          return {
            ...user,
            mfa_enabled: verifiedFactors.length > 0,
            mfa_factors_count: factors.length,
            verified_factors: verifiedFactors.length,
            unverified_factors: unverifiedFactors.length,
            factors: factors.map((f: any) => ({
              id: f.id,
              friendly_name: f.friendly_name,
              status: f.status,
              factor_type: f.factor_type,
              created_at: f.created_at,
              updated_at: f.updated_at,
            })),
          };
        })
      );

      return new Response(JSON.stringify({ users: usersWithMFA }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
