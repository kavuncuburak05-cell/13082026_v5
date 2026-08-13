import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface CreateVideoRequest {
  videoTitle: string;
  avatarId: string;
  avatarName: string;
  voiceId: string;
  script: string;
  language: string;
  quality: string;
}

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

    const { data: userProfile } = await supabase
      .from("user_profiles")
      .select("id, tenant_id")
      .eq("id", user.id)
      .single();

    if (!userProfile) {
      throw new Error("User profile not found");
    }

    const { data: tenant } = await supabase
      .from("tenants")
      .select("elai_api_key")
      .eq("id", userProfile.tenant_id)
      .single();

    if (!tenant?.elai_api_key) {
      throw new Error("Elai.io API key not configured for tenant");
    }

    const requestData: CreateVideoRequest = await req.json();

    const slideId = Math.floor(Math.random() * 1000000000000);

    const languageMap: Record<string, string> = {
      "tr-TR": "Turkish",
      "en-US": "English",
      "en-GB": "English",
      "tr": "Turkish",
      "en": "English"
    };

    const detectedLang = requestData.language || "tr-TR";
    const elaiLanguage = languageMap[detectedLang] || "Turkish";

    const videoPayload = {
      name: requestData.videoTitle,
      slides: [
        {
          id: slideId,
          speech: requestData.script,
          avatar: {
            gender: "female",
            code: "gia"
          },
          language: elaiLanguage,
          voice: requestData.voiceId || "tr-TR-EmelNeural",
          voiceProvider: "azure",
          voiceType: "text",
          canvas: {
            version: "5.3.0",
            objects: [
              {
                type: "avatar",
                version: "5.3.0",
                left: 151.5,
                top: 36,
                width: 1350,
                height: 1080,
                scaleX: 0.3,
                scaleY: 0.3
              }
            ],
            background: "#ffffff"
          }
        }
      ]
    };

    console.log("Creating Elai.io video with payload:", JSON.stringify(videoPayload));

    const elaiResponse = await fetch("https://apis.elai.io/api/v1/videos", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${tenant.elai_api_key}`,
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify(videoPayload),
    });

    console.log("Elai.io response status:", elaiResponse.status);

    if (!elaiResponse.ok) {
      const errorText = await elaiResponse.text();
      console.error("Elai.io API error:", errorText);
      throw new Error(`Elai.io API error: ${elaiResponse.status} - ${errorText}`);
    }

    const elaiData = await elaiResponse.json();

    const { data: videoRecord, error: dbError } = await supabase
      .from("savatar_videos")
      .insert({
        tenant_id: userProfile.tenant_id,
        user_id: userProfile.id,
        video_title: requestData.videoTitle,
        avatar_id: requestData.avatarId,
        avatar_name: requestData.avatarName,
        language: requestData.language,
        script: requestData.script,
        quality: requestData.quality,
        status: "processing",
        elai_video_id: elaiData._id,
      })
      .select()
      .single();

    if (dbError) {
      console.error("Database error:", dbError);
      throw new Error(`Failed to save video: ${dbError.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        video: videoRecord,
        elaiVideoId: elaiData._id,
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
    console.error("Error in create-elai-video:", error);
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