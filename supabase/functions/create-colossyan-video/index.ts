import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface VideoRequest {
  avatar_id?: string;
  voice_id?: string;
  script?: string;
  title?: string;
  dimension?: {
    width: number;
    height: number;
  };
  videoPayload?: any;
  tenantId?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log('Starting create-colossyan-video function...');

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    console.log('Getting user from auth token...');
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (userError || !user) {
      console.error('User error:', userError);
      throw new Error('Unauthorized');
    }

    console.log('User authenticated:', user.id);

    const { data: userProfile } = await supabaseClient
      .from('user_profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .maybeSingle();

    if (!userProfile?.tenant_id) {
      throw new Error('User profile not found');
    }

    console.log('User tenant_id:', userProfile.tenant_id);

    const { data: tenant } = await supabaseClient
      .from('tenants')
      .select('colossyan_api_key')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();

    if (!tenant?.colossyan_api_key) {
      throw new Error('Colossyan API key not configured for tenant');
    }

    console.log('Colossyan API key found');

    const requestData: VideoRequest = await req.json();
    console.log('Request data received:', {
      hasAvatarId: !!requestData.avatar_id,
      hasVoiceId: !!requestData.voice_id,
      hasScript: !!requestData.script,
      hasTitle: !!requestData.title,
      hasDimension: !!requestData.dimension,
      hasVideoPayload: !!requestData.videoPayload
    });

    let colossyanPayload: any;
    let videoTitle: string;
    let avatarId: string;
    let scriptText: string;
    let aspectRatio: string;

    if (requestData.videoPayload) {
      console.log('Using provided video payload');
      colossyanPayload = requestData.videoPayload;
      videoTitle = colossyanPayload.videoCreative?.settings?.name || 'Untitled Video';

      const firstActorTrack = colossyanPayload.videoCreative?.scenes?.[0]?.tracks?.find((t: any) => t.type === 'actor');
      avatarId = firstActorTrack?.actor || 'unknown';

      const firstScriptBlock = colossyanPayload.videoCreative?.scenes?.[0]?.script?.[0];
      scriptText = firstScriptBlock?.children?.[0]?.text || '';

      const videoSize = colossyanPayload.videoCreative?.settings?.videoSize;
      if (videoSize) {
        aspectRatio = videoSize.width === 1920 && videoSize.height === 1080
          ? '16:9'
          : videoSize.width === 1080 && videoSize.height === 1920
          ? '9:16'
          : '1:1';
      } else {
        aspectRatio = '16:9';
      }
    } else {
      console.log('Building video payload from basic parameters');
      aspectRatio = requestData.dimension!.width === 1920 && requestData.dimension!.height === 1080
        ? '16:9'
        : requestData.dimension!.width === 1080 && requestData.dimension!.height === 1920
        ? '9:16'
        : '1:1';

      colossyanPayload = {
        videoCreative: {
          settings: {
            videoSize: {
              width: requestData.dimension!.width,
              height: requestData.dimension!.height,
            },
            name: requestData.title,
            generationResolution: '1080p',
            videogenBackend: 'forge',
          },
          scenes: [
            {
              name: 'Scene 1',
              tracks: [
                {
                  type: 'actor',
                  actor: requestData.avatar_id,
                  quality: 'studio',
                  view: 'front',
                  variant: 'shoulder',
                  removeBackground: true,
                  inferenceModel: 'neo',
                  position: { x: 0, y: 0 },
                  size: { width: 1920, height: 1080 },
                  rotation: 0,
                  referenceId: `ref-${Date.now()}`,
                  trackId: `track-${Date.now()}`,
                  crop: { top: 0, bottom: 0, left: 0, right: 0 },
                  hasSubtitles: false,
                  animationTimingMode: 'words',
                },
              ],
              script: [
                {
                  blockId: `block-${Date.now()}`,
                  actorTrackId: `track-${Date.now()}`,
                  children: [{ text: requestData.script }],
                  voiceSettings: { speed: 1, pitch: 1, pause: 0 },
                  speakerId: requestData.voice_id,
                  type: 'paragraph',
                  languageCode: 'en',
                },
              ],
            },
          ],
        },
      };

      videoTitle = requestData.title!;
      avatarId = requestData.avatar_id!;
      scriptText = requestData.script!;
    }

    console.log('Creating Colossyan video...');
    console.log('Video title:', videoTitle);
    console.log('Avatar ID:', avatarId);
    console.log('Script length:', scriptText.length);
    console.log('Aspect ratio:', aspectRatio);

    const colossyanResponse = await fetch('https://app.colossyan.com/api/v1/video-generation-jobs', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${tenant.colossyan_api_key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(colossyanPayload),
    });

    console.log('Colossyan API response status:', colossyanResponse.status);

    if (!colossyanResponse.ok) {
      const errorText = await colossyanResponse.text();
      console.error('Colossyan API Error Response:', errorText);
      console.error('Request Payload:', JSON.stringify(colossyanPayload, null, 2));

      let detailedError = `Colossyan API error (${colossyanResponse.status})`;
      try {
        const errorJson = JSON.parse(errorText);
        if (errorJson.message) {
          detailedError = errorJson.message;
        } else if (errorJson.error) {
          detailedError = errorJson.error;
        }
      } catch {
        detailedError = errorText.substring(0, 200);
      }

      throw new Error(detailedError);
    }

    const colossyanData = await colossyanResponse.json();
    console.log('Colossyan response:', colossyanData);

    const jobId = colossyanData.id;
    const videoId = colossyanData.videoId;

    if (!jobId) {
      throw new Error('No job ID returned from Colossyan');
    }

    console.log('Saving video to database...');
    const { data: savedVideo, error: saveError } = await supabaseClient
      .from('savatar_videos')
      .insert({
        tenant_id: userProfile.tenant_id,
        user_id: user.id,
        video_title: videoTitle,
        avatar_id: avatarId,
        avatar_name: avatarId,
        language: 'English',
        script: scriptText,
        quality: aspectRatio,
        colossyan_job_id: jobId,
        colossyan_video_id: videoId,
        status: 'processing',
      })
      .select()
      .maybeSingle();

    if (saveError) {
      console.error('Error saving video to database:', saveError);
      throw new Error('Failed to save video to database: ' + saveError.message);
    }

    console.log('Video saved successfully:', savedVideo?.id);

    return new Response(
      JSON.stringify({
        success: true,
        job_id: jobId,
        video_id: videoId,
        database_id: savedVideo?.id,
        status: 'processing',
        message: 'Video generation started successfully',
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Error in create-colossyan-video:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Unknown error occurred',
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