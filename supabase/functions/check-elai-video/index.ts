import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const url = new URL(req.url);
    const videoId = url.searchParams.get("videoId");

    if (!videoId) {
      throw new Error("Video ID is required");
    }

    const { data: video } = await supabase
      .from("savatar_videos")
      .select("*, user_profiles!inner(tenant_id)")
      .eq("id", videoId)
      .eq("user_id", user.id)
      .single();

    if (!video) {
      throw new Error("Video not found");
    }

    if (!video.elai_video_id) {
      return new Response(
        JSON.stringify({
          success: true,
          status: video.status,
          video: video,
        }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
          status: 200,
        }
      );
    }

    const { data: tenant } = await supabase
      .from("tenants")
      .select("elai_api_key")
      .eq("id", video.user_profiles.tenant_id)
      .single();

    if (!tenant?.elai_api_key) {
      throw new Error("Elai.io API key not configured");
    }

    const elaiResponse = await fetch(
      `https://apis.elai.io/api/v1/videos/${video.elai_video_id}`,
      {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${tenant.elai_api_key}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!elaiResponse.ok) {
      const errorText = await elaiResponse.text();
      console.error("Elai.io API error:", errorText);
      throw new Error(`Elai.io API error: ${elaiResponse.status}`);
    }

    const elaiData = await elaiResponse.json();

    let updateData: any = {};

    if (elaiData.status === "completed" && elaiData.url) {
      updateData = {
        status: "completed",
        video_url: elaiData.url,
        thumbnail_url: elaiData.thumbnail || null,
      };
    } else if (elaiData.status === "failed") {
      updateData = {
        status: "failed",
        error_message: "Video generation failed",
      };
    }

    if (Object.keys(updateData).length > 0) {
      await supabase
        .from("savatar_videos")
        .update(updateData)
        .eq("id", videoId);
    }

    return new Response(
      JSON.stringify({
        success: true,
        status: elaiData.status,
        video: {
          ...video,
          ...updateData,
        },
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Error in check-elai-video:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Internal server error",
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
        status: 500,
      }
    );
  }
});
