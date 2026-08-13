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
    console.log('Starting check-colossyan-video function...');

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

    const url = new URL(req.url);
    const videoId = url.searchParams.get('video_id');
    const jobId = url.searchParams.get('job_id');

    console.log('Parameters - job_id:', jobId, 'video_id:', videoId);

    if (!videoId && !jobId) {
      throw new Error('Either video_id or job_id parameter is required');
    }

    let jobStatus = null;
    let videoData = null;
    let statusToUpdate = 'processing';
    let errorMessage = null;
    let dbUpdated = false;

    if (jobId) {
      console.log('Checking job status for job_id:', jobId);
      const jobResponse = await fetch(`https://app.colossyan.com/api/v1/video-generation-jobs/${jobId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${tenant.colossyan_api_key}`,
        },
      });

      console.log('Job API response status:', jobResponse.status);

      if (jobResponse.ok) {
        jobStatus = await jobResponse.json();
        console.log('Job status:', JSON.stringify(jobStatus, null, 2));

        if (jobStatus.status === 'finished' && jobStatus.videoId) {
          console.log('Job finished, video_id:', jobStatus.videoId);
          statusToUpdate = 'completed';
        } else if (jobStatus.status === 'failed') {
          console.log('Job failed:', jobStatus.errorMessage);
          statusToUpdate = 'failed';
          errorMessage = jobStatus.errorMessage || 'Video generation failed';
        } else if (jobStatus.status === 'in_queue' || jobStatus.status === 'processing') {
          statusToUpdate = 'processing';
          console.log(`Job still in progress: ${jobStatus.status}, progress: ${jobStatus.progress}/${jobStatus.maximumProgress}`);
        } else {
          console.log(`Unknown job status: ${jobStatus.status}`);
          statusToUpdate = 'processing';
        }
      } else {
        const errorText = await jobResponse.text();
        console.error('Error fetching job status:', errorText);
      }
    }

    const videoIdToCheck = videoId || jobStatus?.videoId;
    if (videoIdToCheck && statusToUpdate === 'completed') {
      console.log('Fetching video data for video_id:', videoIdToCheck);
      const videoResponse = await fetch(`https://app.colossyan.com/api/v1/generated-videos/${videoIdToCheck}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${tenant.colossyan_api_key}`,
        },
      });

      console.log('Video API response status:', videoResponse.status);

      if (videoResponse.ok) {
        videoData = await videoResponse.json();
        console.log('Video data received:', JSON.stringify(videoData, null, 2));

        if (videoData.publicUrl) {
          console.log('Updating database with video URL...');
          const updateResult = await supabaseClient
            .from('savatar_videos')
            .update({
              video_url: videoData.publicUrl,
              thumbnail_url: videoData.thumbnailUrl || null,
              duration: videoData.videoDurationSeconds || null,
              file_size: videoData.videoSizeBytes || null,
              status: 'completed',
              error_message: null,
            })
            .or(`colossyan_video_id.eq.${videoIdToCheck},colossyan_job_id.eq.${jobId}`);

          if (updateResult.error) {
            console.error('Error updating database:', updateResult.error);
          } else {
            console.log('Database updated successfully');
            dbUpdated = true;
          }
        }
      } else {
        const errorText = await videoResponse.text();
        console.error('Error fetching video data:', errorText);
      }
    } else if (statusToUpdate === 'failed' && jobId) {
      console.log('Updating database with failed status...');
      const failedUpdate = await supabaseClient
        .from('savatar_videos')
        .update({
          status: 'failed',
          error_message: errorMessage,
        })
        .eq('colossyan_job_id', jobId);

      if (!failedUpdate.error) {
        dbUpdated = true;
      }
    } else if (statusToUpdate === 'processing' && jobId) {
      console.log('Video still processing, keeping status as processing');
    }

    return new Response(
      JSON.stringify({
        success: true,
        status: statusToUpdate,
        updated: dbUpdated,
        job_status: jobStatus,
        video_data: videoData,
        message: statusToUpdate === 'completed' ? 'Video ready' : statusToUpdate === 'failed' ? 'Video generation failed' : 'Video still processing',
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Error in check-colossyan-video:', error);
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