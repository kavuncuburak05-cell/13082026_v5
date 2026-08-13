import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey, X-Tenant-Id',
};

const FLOWISE_API_HOST = 'http://213.199.34.145:3000';
const MAX_FILE_SIZE = 10 * 1024 * 1024;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace('/flowise-proxy/', '');

    console.log('🔵 EDGE FUNCTION - Incoming request:', {
      method: req.method,
      path,
    });

    const tenantId = req.headers.get('X-Tenant-Id');
    console.log('🏢 EDGE FUNCTION - Tenant ID:', tenantId);

    if (!tenantId) {
      console.error('❌ EDGE FUNCTION - No tenant ID provided');
      return new Response(
        JSON.stringify({ error: 'Tenant ID required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: tenant, error: tenantError } = await supabase
      .from('tenants')
      .select('flowise_api_key')
      .eq('id', tenantId)
      .maybeSingle();

    if (tenantError) {
      console.error('❌ EDGE FUNCTION - Error fetching tenant:', tenantError);
      return new Response(
        JSON.stringify({ error: 'Error fetching tenant configuration', details: tenantError.message }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!tenant) {
      console.error('❌ EDGE FUNCTION - Tenant not found:', tenantId);
      return new Response(
        JSON.stringify({ error: 'Tenant not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    let flowiseApiKey = tenant.flowise_api_key;

    if (!flowiseApiKey) {
      console.log('⚠️ EDGE FUNCTION - No tenant-specific API key, fetching default from sainovasyon tenant');

      const { data: defaultTenant, error: defaultTenantError } = await supabase
        .from('tenants')
        .select('flowise_api_key')
        .eq('tenant_code', 'sainovasyon')
        .maybeSingle();

      if (defaultTenantError || !defaultTenant?.flowise_api_key) {
        console.error('❌ EDGE FUNCTION - Could not fetch default API key from sainovasyon tenant:', defaultTenantError);
        return new Response(
          JSON.stringify({
            error: 'Flowise API key not configured for this tenant',
            hint: 'Admin needs to add Flowise API key in tenant settings'
          }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      flowiseApiKey = defaultTenant.flowise_api_key;
      console.log('✅ EDGE FUNCTION - Using default Flowise API key from sainovasyon tenant');
    } else {
      console.log('✅ EDGE FUNCTION - Using tenant-specific Flowise API key');
    }

    const flowiseUrl = new URL(path, FLOWISE_API_HOST);
    console.log('🎯 EDGE FUNCTION - Target URL:', flowiseUrl.toString());

    const contentType = req.headers.get('content-type');
    const isFormData = contentType?.includes('multipart/form-data');

    const headers: HeadersInit = {
      'Authorization': `Bearer ${flowiseApiKey}`,
    };

    const requestOptions: RequestInit = {
      method: req.method,
      headers: headers,
    };

    let userEmail: string | null = null;
    let sessionId: string | null = null;

    if (req.method === 'POST' || req.method === 'PUT') {
      if (isFormData) {
        console.log('📦 EDGE FUNCTION - Processing FormData...');

        const receivedFormData = await req.formData();
        const newFormData = new FormData();

        for (const [key, value] of receivedFormData.entries()) {
          if (value instanceof File) {
            console.log(`📎 File: ${key}, size: ${value.size} bytes, name: ${value.name}`);

            if (value.size > MAX_FILE_SIZE) {
              throw new Error(`File size (${(value.size / 1024 / 1024).toFixed(2)}MB) exceeds limit (${MAX_FILE_SIZE / 1024 / 1024}MB)`);
            }

            newFormData.append(key, value, value.name);
          } else {
            if (key === 'form[User_Email]') {
              userEmail = value as string;
              console.log('📧 EDGE FUNCTION - Extracted User_Email:', userEmail);
            }
            if (key === 'form[session_id]') {
              sessionId = value as string;
              console.log('🔑 EDGE FUNCTION - Extracted session_id:', sessionId);
            }
            newFormData.append(key, value as string);
          }
        }

        requestOptions.body = newFormData;
        console.log('🚀 EDGE FUNCTION - Forwarding to Flowise (fire-and-forget mode)...');
      } else {
        const body = await req.text();
        requestOptions.body = body;
        if (contentType) {
          headers['Content-Type'] = contentType;
        }
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(flowiseUrl.toString(), {
        ...requestOptions,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);  

      console.log('✅ EDGE FUNCTION - Flowise response status:', response.status);

      const responseText = await response.text();

      if (response.ok && responseText) {
        try {
          const parsedResponse = JSON.parse(responseText);

          if (parsedResponse.json_result) {
            console.log('🎯 EDGE FUNCTION - Detected json_result, triggering webhook...');

            const webhookPayload = {
              json_result: parsedResponse.json_result,
              User_Email: userEmail,
              User_ID: null,
              session_id: sessionId,
            };

            const webhookUrl = `${supabaseUrl}/functions/v1/flowise-webhook`;
            console.log('🚀 EDGE FUNCTION - Triggering webhook with payload:', JSON.stringify(webhookPayload, null, 2));

            fetch(webhookUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${supabaseServiceKey}`,
              },
              body: JSON.stringify(webhookPayload),
            })
              .then(async webhookResponse => {
                const webhookText = await webhookResponse.text();
                console.log('✅ EDGE FUNCTION - Webhook response status:', webhookResponse.status);
                console.log('📝 EDGE FUNCTION - Webhook response body:', webhookText);
              })
              .catch(webhookError => {
                console.error('❌ EDGE FUNCTION - Webhook error:', webhookError);
              });
          }
        } catch (parseError) {
          console.log('⚠️ EDGE FUNCTION - Response is not JSON or parsing failed, skipping webhook');
        }
      }

      return new Response(responseText, {
        status: response.status,
        headers: {
          ...corsHeaders,
          'Content-Type': response.headers.get('Content-Type') || 'application/json',
        },
      });
    } catch (fetchError: any) {
      clearTimeout(timeoutId);

      if (fetchError.name === 'AbortError') {
        console.warn('⚠️ EDGE FUNCTION - Request timeout, but may still process on Flowise side');
        return new Response(
          JSON.stringify({
            message: 'Request sent to Flowise, processing in background',
            note: 'Check results via polling'
          }),
          {
            status: 202,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      throw fetchError;
    }
  } catch (error: any) {
    console.error('❌ EDGE FUNCTION - Error:', error.message);

    return new Response(
      JSON.stringify({
        error: 'Proxy error',
        details: error.message,
        code: error.name === 'AbortError' ? 'TIMEOUT' : 'ERROR'
      }),
      {
        status: error.message.includes('exceeds limit') ? 413 : 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});