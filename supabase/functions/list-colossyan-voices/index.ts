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
    console.log('Starting list-colossyan-voices function...');

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header provided');
    }

    console.log('Getting user from auth token...');
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (userError) {
      console.error('User error:', userError);
      throw new Error(`Authentication failed: ${userError.message}`);
    }

    if (!user) {
      throw new Error('User not found');
    }

    console.log('User authenticated:', user.id);

    console.log('Getting user profile...');
    const { data: userProfile, error: profileError } = await supabaseClient
      .from('user_profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('Profile error:', profileError);
      throw new Error(`Failed to get user profile: ${profileError.message}`);
    }

    if (!userProfile?.tenant_id) {
      console.error('User profile data:', userProfile);
      throw new Error('User profile or tenant_id not found. Please logout and login again.');
    }

    console.log('User tenant_id:', userProfile.tenant_id);

    console.log('Getting tenant API key...');
    const { data: tenant, error: tenantError } = await supabaseClient
      .from('tenants')
      .select('colossyan_api_key')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();

    if (tenantError) {
      console.error('Tenant error:', tenantError);
      throw new Error(`Failed to get tenant: ${tenantError.message}`);
    }

    if (!tenant?.colossyan_api_key) {
      throw new Error('Colossyan API key not configured. Please add your API key in the settings.');
    }

    console.log('Colossyan API key found, fetching voices...');
    const colossyanResponse = await fetch('https://app.colossyan.com/api/v1/assets/voices', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${tenant.colossyan_api_key}`,
        'Content-Type': 'application/json',
      },
    });

    console.log('Colossyan API response status:', colossyanResponse.status);

    if (!colossyanResponse.ok) {
      const errorText = await colossyanResponse.text();
      console.error('Colossyan API Error:', errorText);

      if (colossyanResponse.status === 401) {
        throw new Error('Invalid Colossyan API key. Please check your API key.');
      } else if (colossyanResponse.status === 403) {
        throw new Error('Access denied. Your Colossyan API key does not have permission.');
      } else {
        throw new Error(`Colossyan API error (${colossyanResponse.status}): ${errorText}`);
      }
    }

    const colossyanData = await colossyanResponse.json();
    console.log('Colossyan data received:', Array.isArray(colossyanData) ? `${colossyanData.length} voices` : 'Unknown format');

    const voices = (Array.isArray(colossyanData) ? colossyanData : []).map((voice: any) => ({
      voice_id: voice.name,
      display_name: voice.displayName || voice.name,
      language: Array.isArray(voice.languages) ? voice.languages.join(', ') : (voice.languages || 'Unknown'),
      gender: Array.isArray(voice.genders) ? voice.genders[0] : voice.genders,
      sample: voice.sample,
      style: voice.style,
      features: voice.features,
      isClonedVoice: voice.isClonedVoice,
    }));

    console.log(`Successfully mapped ${voices.length} voices`);

    return new Response(
      JSON.stringify({
        success: true,
        voices: voices,
        count: voices.length,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Function error:', error);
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