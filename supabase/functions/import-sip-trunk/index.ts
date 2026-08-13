import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Authentication failed' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: userProfile, error: profileError } = await supabaseClient
      .from('user_profiles')
      .select('tenant_id, role')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !userProfile) {
      return new Response(
        JSON.stringify({ success: false, error: 'User profile not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!['admin', 'superadmin'].includes(userProfile.role)) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: tenant, error: tenantError } = await supabaseClient
      .from('tenants')
      .select('elevenlabs_api_key')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();

    if (tenantError || !tenant || !tenant.elevenlabs_api_key) {
      return new Response(
        JSON.stringify({ success: false, error: 'ElevenLabs API key not configured' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const requestData = await req.json();
    const { name, sip_username, sip_password, sip_server, sip_port } = requestData;

    if (!name || !sip_username || !sip_password || !sip_server) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const elevenlabsResponse = await fetch(
      'https://api.elevenlabs.io/v1/convai/conversation/import_telephony_provider',
      {
        method: 'POST',
        headers: {
          'xi-api-key': tenant.elevenlabs_api_key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider_type: 'sip_trunk',
          name: name,
          config: {
            username: sip_username,
            password: sip_password,
            server: sip_server,
            port: sip_port || 5060,
          },
        }),
      }
    );

    if (!elevenlabsResponse.ok) {
      const errorText = await elevenlabsResponse.text();
      console.error('ElevenLabs API error:', errorText);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Failed to import SIP trunk to ElevenLabs',
          details: errorText 
        }),
        { status: elevenlabsResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const elevenlabsData = await elevenlabsResponse.json();
    console.log('ElevenLabs response:', elevenlabsData);

    const supabaseServiceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: sipTrunk, error: insertError } = await supabaseServiceClient
      .from('sip_trunks')
      .insert({
        tenant_id: userProfile.tenant_id,
        name: name,
        sip_username: sip_username,
        sip_password: sip_password,
        sip_server: sip_server,
        sip_port: sip_port || 5060,
        elevenlabs_telephony_id: elevenlabsData.telephony_provider_id || elevenlabsData.id,
        created_by: user.id,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error saving SIP trunk:', insertError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Failed to save SIP trunk to database',
          details: insertError.message 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          sip_trunk: sipTrunk,
          elevenlabs_data: elevenlabsData,
        },
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error importing SIP trunk:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});