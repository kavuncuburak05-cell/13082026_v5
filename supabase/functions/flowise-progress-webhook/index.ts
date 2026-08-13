import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface ProgressEvent {
  session_id: string;
  user_email: string;
  stage: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  message?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        {
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const body = await req.json() as ProgressEvent;
    console.log('Received progress event:', JSON.stringify(body, null, 2));

    if (!body.session_id || !body.user_email || !body.stage || !body.status) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: session_id, user_email, stage, status' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const GUEST_TENANT_ID = '00000000-0000-0000-0000-000000000000';
    let tenantId = GUEST_TENANT_ID;

    const { data: userProfile } = await supabase
      .from('user_profiles')
      .select('tenant_id')
      .eq('email', body.user_email)
      .maybeSingle();

    if (userProfile?.tenant_id) {
      tenantId = userProfile.tenant_id;
    }

    const { data: insertResult, error: insertError } = await supabase
      .from('analysis_progress')
      .insert({
        session_id: body.session_id,
        user_email: body.user_email,
        tenant_id: tenantId,
        stage: body.stage,
        status: body.status,
        message: body.message || null,
      })
      .select();

    if (insertError) {
      console.error('Database insert error:', insertError);
      return new Response(
        JSON.stringify({
          error: 'Failed to save progress event',
          message: insertError.message,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('Successfully inserted progress:', insertResult);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Progress event saved successfully'
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Error processing progress webhook:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});