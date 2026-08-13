import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface VideoRequest {
  avatar_id: string;
  voice_id: string;
  script: string;
  title: string;
  dimension: {
    width: number;
    height: number;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    const { data: userProfile } = await supabaseClient
      .from('user_profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!userProfile?.tenant_id) {
      throw new Error('User profile not found');
    }

    const { data: tenant } = await supabaseClient
      .from('tenants')
      .select('heygen_api_key')
      .eq('id', userProfile.tenant_id)
      .single();

    if (!tenant?.heygen_api_key) {
      throw new Error('HeyGen API key not configured for tenant');
    }

    const requestData: VideoRequest = await req.json();

    const heygenResponse = await fetch('https://api.heygen.com/v2/video/generate', {
      method: 'POST',
      headers: {
        'X-Api-Key': tenant.heygen_api_key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        test: false,
        caption: false,
        title: requestData.title,
        video_inputs: [
          {
            character: {
              type: 'avatar',
              avatar_id: requestData.avatar_id,
              avatar_style: 'normal',
            },
            voice: {
              type: 'text',
              input_text: requestData.script,
              voice_id: requestData.voice_id,
            },
            background: {
              type: 'color',
              value: '#ffffff',
            },
          },
        ],
        dimension: requestData.dimension,
      }),
    });

    if (!heygenResponse.ok) {
      const errorText = await heygenResponse.text();
      console.error('HeyGen API Error:', errorText);
      throw new Error(`HeyGen API error: ${heygenResponse.status}`);
    }

    const heygenData = await heygenResponse.json();
    const videoId = heygenData.data?.video_id;

    if (!videoId) {
      throw new Error('No video ID returned from HeyGen');
    }

    const aspectRatio = requestData.dimension.width === 1920 && requestData.dimension.height === 1080
      ? '16:9'
      : requestData.dimension.width === 1080 && requestData.dimension.height === 1920
      ? '9:16'
      : '1:1';

    const { data: savedVideo, error: saveError } = await supabaseClient
      .from('savatar_videos')
      .insert({
        tenant_id: userProfile.tenant_id,
        user_id: user.id,
        video_title: requestData.title,
        avatar_id: requestData.avatar_id,
        avatar_name: requestData.avatar_id,
        language: 'Turkish',
        script: requestData.script,
        quality: aspectRatio,
        heygen_video_id: videoId,
        status: 'processing',
      })
      .select()
      .single();

    if (saveError) {
      console.error('Error saving video to database:', saveError);
      throw new Error('Failed to save video to database');
    }

    return new Response(
      JSON.stringify({
        success: true,
        video_id: videoId,
        database_id: savedVideo.id,
        status: 'processing',
        message: 'Video generation started',
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
