import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
};

interface ApiKeyValidation {
  is_valid: boolean;
  tenant_uuid: string | null;
  key_permissions: any;
  rate_limit_reached: boolean;
}

async function validateApiKey(supabase: any, apiKey: string): Promise<ApiKeyValidation | null> {
  const { data, error } = await supabase.rpc('validate_api_key', {
    key_to_check: apiKey
  });

  if (error || !data || data.length === 0) {
    return null;
  }

  return data[0];
}

async function logApiUsage(
  supabase: any,
  keyId: string,
  tenantId: string,
  endpoint: string,
  method: string,
  statusCode: number,
  clientIp: string | null,
  responseTimeMs: number
) {
  await supabase.rpc('log_api_usage', {
    key_id: keyId,
    tenant_uuid: tenantId,
    endpoint_path: endpoint,
    http_method: method,
    response_status: statusCode,
    client_ip: clientIp,
    response_ms: responseTimeMs
  });
}

Deno.serve(async (req: Request) => {
  const startTime = Date.now();

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const apiKey = req.headers.get('X-API-Key') || req.headers.get('Authorization')?.replace('Bearer ', '');

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'API key is required. Provide it via X-API-Key header or Authorization: Bearer token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const validation = await validateApiKey(supabase, apiKey);

    if (!validation || !validation.is_valid) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired API key' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (validation.rate_limit_reached) {
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const tenantId = validation.tenant_uuid;
    const permissions = validation.key_permissions;
    const url = new URL(req.url);
    const pathParts = url.pathname.split('/').filter(Boolean);
    const customerId = pathParts[pathParts.length - 1];

    const { data: apiKeyData } = await supabase
      .from('api_keys')
      .select('id')
      .eq('key', apiKey)
      .single();

    const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || null;

    if (req.method === 'GET') {
      if (!permissions.read_customers) {
        return new Response(
          JSON.stringify({ error: 'Permission denied. read_customers permission required.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (customerId && customerId !== 'customers') {
        const { data, error } = await supabase
          .from('saforce_customers')
          .select('*')
          .eq('tenant_id', tenantId)
          .eq('id', customerId)
          .single();

        const responseTime = Date.now() - startTime;
        await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'GET', error ? 404 : 200, clientIp, responseTime);

        if (error) {
          return new Response(
            JSON.stringify({ error: 'Customer not found' }),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ success: true, data }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const page = parseInt(url.searchParams.get('page') || '1');
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 100);
      const offset = (page - 1) * limit;
      const status = url.searchParams.get('status');
      const search = url.searchParams.get('search');

      let query = supabase
        .from('saforce_customers')
        .select('*', { count: 'exact' })
        .eq('tenant_id', tenantId);

      if (status) {
        query = query.eq('status', status);
      }

      if (search) {
        query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,company.ilike.%${search}%`);
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      const responseTime = Date.now() - startTime;
      await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'GET', error ? 500 : 200, clientIp, responseTime);

      if (error) {
        return new Response(
          JSON.stringify({ error: 'Failed to fetch customers', details: error.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          data,
          pagination: {
            page,
            limit,
            total: count,
            total_pages: Math.ceil((count || 0) / limit)
          }
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'POST') {
      if (!permissions.write_customers) {
        return new Response(
          JSON.stringify({ error: 'Permission denied. write_customers permission required.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const body = await req.json();
      const { name, email, phone, company, title, industry, status, source } = body;

      if (!name || !email) {
        return new Response(
          JSON.stringify({ error: 'name and email are required fields' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data, error } = await supabase
        .from('saforce_customers')
        .insert([{
          tenant_id: tenantId,
          name,
          email,
          phone: phone || null,
          company: company || null,
          title: title || null,
          industry: industry || null,
          status: status || 'prospect',
          source: source || 'api'
        }])
        .select()
        .single();

      const responseTime = Date.now() - startTime;
      await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'POST', error ? 400 : 201, clientIp, responseTime);

      if (error) {
        return new Response(
          JSON.stringify({ error: 'Failed to create customer', details: error.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: webhooks } = await supabase
        .from('webhooks')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('is_active', true)
        .contains('events', ['customer.created']);

      if (webhooks && webhooks.length > 0) {
        for (const webhook of webhooks) {
          fetch(webhook.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Webhook-Signature': webhook.secret
            },
            body: JSON.stringify({
              event: 'customer.created',
              data: data,
              timestamp: new Date().toISOString()
            })
          }).catch(console.error);
        }
      }

      return new Response(
        JSON.stringify({ success: true, data }),
        { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'PUT' && customerId && customerId !== 'customers') {
      if (!permissions.write_customers) {
        return new Response(
          JSON.stringify({ error: 'Permission denied. write_customers permission required.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const body = await req.json();
      const { name, email, phone, company, title, industry, status, source } = body;

      const { data, error } = await supabase
        .from('saforce_customers')
        .update({
          ...(name && { name }),
          ...(email && { email }),
          ...(phone !== undefined && { phone }),
          ...(company !== undefined && { company }),
          ...(title !== undefined && { title }),
          ...(industry !== undefined && { industry }),
          ...(status && { status }),
          ...(source && { source })
        })
        .eq('tenant_id', tenantId)
        .eq('id', customerId)
        .select()
        .single();

      const responseTime = Date.now() - startTime;
      await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'PUT', error ? 400 : 200, clientIp, responseTime);

      if (error) {
        return new Response(
          JSON.stringify({ error: 'Failed to update customer', details: error.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, data }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'DELETE' && customerId && customerId !== 'customers') {
      if (!permissions.write_customers) {
        return new Response(
          JSON.stringify({ error: 'Permission denied. write_customers permission required.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { error } = await supabase
        .from('saforce_customers')
        .delete()
        .eq('tenant_id', tenantId)
        .eq('id', customerId);

      const responseTime = Date.now() - startTime;
      await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'DELETE', error ? 400 : 200, clientIp, responseTime);

      if (error) {
        return new Response(
          JSON.stringify({ error: 'Failed to delete customer', details: error.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, message: 'Customer deleted successfully' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('API Error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
