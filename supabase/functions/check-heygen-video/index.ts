import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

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

    const url = new URL(req.url);
    const databaseId = url.searchParams.get('id');

    if (!databaseId) {
      throw new Error('Database ID is required');
    }

    const { data: videoRecord } = await supabaseClient
      .from('savatar_videos')
      .select('heygen_video_id')
      .eq('id', databaseId)
      .single();

    if (!videoRecord?.heygen_video_id) {
      throw new Error('Video not found or missing HeyGen video ID');
    }

    const heygenResponse = await fetch(
      `https://api.heygen.com/v1/video_status.get?video_id=${videoRecord.heygen_video_id}`,
      {
        method: 'GET',
        headers: {
          'X-Api-Key': tenant.heygen_api_key,
        },
      }
    );

    if (!heygenResponse.ok) {
      const errorText = await heygenResponse.text();
      console.error('HeyGen API Error:', errorText);
      throw new Error(`HeyGen API error: ${heygenResponse.status}`);
    }

    const heygenData = await heygenResponse.json();
    const status = heygenData.data?.status;
    const videoUrl = heygenData.data?.video_url;
    const thumbnailUrl = heygenData.data?.thumbnail_url;
    const duration = heygenData.data?.duration;
    const error = heygenData.data?.error;

    let updateData: any = {};

    if (status === 'completed' && videoUrl) {
      updateData = {
        status: 'completed',
        video_url: videoUrl,
        thumbnail_url: thumbnailUrl,
        duration: duration ? Math.floor(duration) : null,
        updated_at: new Date().toISOString(),
      };
    } else if (status === 'failed' || error) {
      updateData = {
        status: 'failed',
        error_message: error || 'Video generation failed',
        updated_at: new Date().toISOString(),
      };
    } else if (status === 'processing' || status === 'pending') {
      updateData = {
        status: 'processing',
        updated_at: new Date().toISOString(),
      };
    }

    if (Object.keys(updateData).length > 0) {
      await supabaseClient
        .from('savatar_videos')
        .update(updateData)
        .eq('id', databaseId);
    }

    return new Response(
      JSON.stringify({
        success: true,
        status: status,
        video_url: videoUrl,
        thumbnail_url: thumbnailUrl,
        duration: duration,
        error: error,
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
