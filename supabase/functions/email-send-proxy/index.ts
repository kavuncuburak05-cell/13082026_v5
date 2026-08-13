import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error('No authorization header');

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await authClient.auth.getUser();
    if (userError || !user) throw new Error('Unauthorized');

    const serviceSupabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: userProfile } = await serviceSupabase
      .from('user_profiles')
      .select('tenant_id, full_name, email')
      .eq('id', user.id)
      .maybeSingle();
    if (!userProfile?.tenant_id) throw new Error('User profile not found');

    const { data: tenant } = await serviceSupabase
      .from('tenants')
      .select('mail_automation_webhook_url')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();

    const webhookUrl = tenant?.mail_automation_webhook_url;
    if (!webhookUrl) throw new Error('Webhook URL not configured');

    const body = await req.json();
    const { file_name, file_size, file_type, file_content_base64, parsed_data } = body;

    if (!file_name) throw new Error('file_name is required');

    // Build FormData to forward to webhook
    const formData = new FormData();

    if (file_content_base64) {
      const binaryStr = atob(file_content_base64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: getMimeType(file_type) });
      formData.append('file', blob, file_name);
    }

    formData.append('tenant_id', userProfile.tenant_id);
    formData.append('user_id', user.id);
    formData.append('user_email', userProfile.email || user.email || '');
    formData.append('user_name', userProfile.full_name || '');
    formData.append('action', 'email_send');
    formData.append('timestamp', new Date().toISOString());

    if (parsed_data) {
      formData.append('parsed_data', JSON.stringify(parsed_data));
    }

    // Forward to webhook
    const webhookResponse = await fetch(webhookUrl, {
      method: 'POST',
      body: formData,
    });

    let responseData: any = {};
    try {
      const text = await webhookResponse.text();
      responseData = JSON.parse(text);
    } catch {
      responseData = { raw: 'Non-JSON response' };
    }

    // Log the result
    const logStatus = webhookResponse.ok ? 'sent' : 'failed';
    await serviceSupabase.from('email_send_logs').insert({
      tenant_id: userProfile.tenant_id,
      user_id: user.id,
      user_email: userProfile.email || user.email || '',
      user_name: userProfile.full_name || '',
      file_name,
      file_size: file_size || 0,
      file_type: file_type || '',
      status: logStatus,
      webhook_response_status: webhookResponse.status,
      webhook_url: webhookUrl,
      metadata: responseData,
      file_content: parsed_data || null,
      row_count: parsed_data?.rows?.length || 0,
    });

    if (!webhookResponse.ok) {
      throw new Error(`Webhook returned HTTP ${webhookResponse.status}`);
    }

    return new Response(
      JSON.stringify({ success: true, webhook_status: webhookResponse.status, data: responseData }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in email-send-proxy:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function getMimeType(ext: string): string {
  const map: Record<string, string> = {
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xls: 'application/vnd.ms-excel',
    csv: 'text/csv',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    txt: 'text/plain',
    json: 'application/json',
  };
  return map[ext?.toLowerCase()] || 'application/octet-stream';
}
