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
    const agentId = pathParts[pathParts.length - 1];

    const { data: apiKeyData } = await supabase
      .from('api_keys')
      .select('id')
      .eq('key', apiKey)
      .single();

    const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || null;

    // GET - List agents or get specific agent
    if (req.method === 'GET') {
      if (!permissions.read_agents && !permissions.create_agent) {
        return new Response(
          JSON.stringify({ error: 'Permission denied. Agent permissions required.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Get specific agent
      if (agentId && agentId !== 'agents') {
        const { data, error } = await supabase
          .from('ai_agents')
          .select('*')
          .eq('tenant_id', tenantId)
          .eq('id', agentId)
          .single();

        const responseTime = Date.now() - startTime;
        await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'GET', error ? 404 : 200, clientIp, responseTime);

        if (error) {
          return new Response(
            JSON.stringify({ error: 'Agent not found' }),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ success: true, data }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // List all agents
      const page = parseInt(url.searchParams.get('page') || '1');
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 100);
      const offset = (page - 1) * limit;
      const platform = url.searchParams.get('platform');

      let query = supabase
        .from('ai_agents')
        .select('*', { count: 'exact' })
        .eq('tenant_id', tenantId);

      if (platform) {
        query = query.eq('platform', platform);
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      const responseTime = Date.now() - startTime;
      await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'GET', error ? 500 : 200, clientIp, responseTime);

      if (error) {
        return new Response(
          JSON.stringify({ error: 'Failed to fetch agents', details: error.message }),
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

    // POST - Create new agent
    if (req.method === 'POST') {
      if (!permissions.create_agent) {
        return new Response(
          JSON.stringify({ error: 'Permission denied. create_agent permission required.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const body = await req.json();
      const {
        name,
        description,
        platform,
        voice_id,
        voice_provider,
        system_prompt,
        greeting_message,
        language,
        webhook_url
      } = body;

      if (!name || !platform) {
        return new Response(
          JSON.stringify({ error: 'name and platform are required fields' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Get tenant API keys for agent creation
      const { data: tenant } = await supabase
        .from('tenants')
        .select('vapi_api_key, elevenlabs_api_key, vapi_public_key')
        .eq('id', tenantId)
        .single();

      if (!tenant) {
        return new Response(
          JSON.stringify({ error: 'Tenant configuration not found' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      let externalAgentId = null;
      let externalData = null;

      // Create agent on external platform (Vapi or ElevenLabs)
      if (platform === 'vapi' && tenant.vapi_api_key) {
        try {
          const vapiResponse = await fetch('https://api.vapi.ai/assistant', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${tenant.vapi_api_key}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              name: name,
              model: {
                provider: 'openai',
                model: 'gpt-4',
                messages: [{
                  role: 'system',
                  content: system_prompt || 'You are a helpful AI assistant.'
                }]
              },
              voice: voice_id ? {
                provider: voice_provider || 'elevenlabs',
                voiceId: voice_id
              } : undefined,
              firstMessage: greeting_message,
              endCallFunctionEnabled: false,
              recordingEnabled: true,
              serverUrl: webhook_url
            })
          });

          if (vapiResponse.ok) {
            const vapiData = await vapiResponse.json();
            externalAgentId = vapiData.id;
            externalData = vapiData;
          }
        } catch (error) {
          console.error('Vapi API error:', error);
        }
      } else if (platform === 'elevenlabs' && tenant.elevenlabs_api_key) {
        try {
          const elevenlabsResponse = await fetch('https://api.elevenlabs.io/v1/convai/agents/create', {
            method: 'POST',
            headers: {
              'xi-api-key': tenant.elevenlabs_api_key,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              conversation_config: {
                agent: {
                  prompt: {
                    prompt: system_prompt || 'You are a helpful AI assistant.'
                  },
                  first_message: greeting_message,
                  language: language || 'en'
                }
              }
            })
          });

          if (elevenlabsResponse.ok) {
            const elevenlabsData = await elevenlabsResponse.json();
            externalAgentId = elevenlabsData.agent_id;
            externalData = elevenlabsData;
          }
        } catch (error) {
          console.error('ElevenLabs API error:', error);
        }
      }

      // Save to database
      const { data: agentData, error } = await supabase
        .from('ai_agents')
        .insert([{
          tenant_id: tenantId,
          name,
          description: description || null,
          platform,
          voice_id: voice_id || null,
          voice_provider: voice_provider || null,
          system_prompt: system_prompt || null,
          greeting_message: greeting_message || null,
          language: language || 'en',
          vapi_assistant_id: platform === 'vapi' ? externalAgentId : null,
          elevenlabs_agent_id: platform === 'elevenlabs' ? externalAgentId : null,
          webhook_url: webhook_url || null,
          is_active: true
        }])
        .select()
        .single();

      const responseTime = Date.now() - startTime;
      await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'POST', error ? 400 : 201, clientIp, responseTime);

      if (error) {
        return new Response(
          JSON.stringify({ error: 'Failed to create agent', details: error.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Trigger webhook
      const { data: webhooks } = await supabase
        .from('webhooks')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('is_active', true)
        .contains('events', ['agent.created']);

      if (webhooks && webhooks.length > 0) {
        for (const webhook of webhooks) {
          fetch(webhook.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Webhook-Signature': webhook.secret
            },
            body: JSON.stringify({
              event: 'agent.created',
              data: {
                ...agentData,
                external_id: externalAgentId,
                external_data: externalData
              },
              timestamp: new Date().toISOString()
            })
          }).catch(console.error);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: {
            ...agentData,
            external_id: externalAgentId,
            platform_response: externalData
          }
        }),
        { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // PUT - Update agent
    if (req.method === 'PUT' && agentId && agentId !== 'agents') {
      if (!permissions.create_agent) {
        return new Response(
          JSON.stringify({ error: 'Permission denied. create_agent permission required.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const body = await req.json();
      const updateData: any = {};

      if (body.name !== undefined) updateData.name = body.name;
      if (body.description !== undefined) updateData.description = body.description;
      if (body.system_prompt !== undefined) updateData.system_prompt = body.system_prompt;
      if (body.greeting_message !== undefined) updateData.greeting_message = body.greeting_message;
      if (body.is_active !== undefined) updateData.is_active = body.is_active;
      if (body.webhook_url !== undefined) updateData.webhook_url = body.webhook_url;

      const { data, error } = await supabase
        .from('ai_agents')
        .update(updateData)
        .eq('tenant_id', tenantId)
        .eq('id', agentId)
        .select()
        .single();

      const responseTime = Date.now() - startTime;
      await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'PUT', error ? 400 : 200, clientIp, responseTime);

      if (error) {
        return new Response(
          JSON.stringify({ error: 'Failed to update agent', details: error.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, data }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // DELETE - Delete agent
    if (req.method === 'DELETE' && agentId && agentId !== 'agents') {
      if (!permissions.create_agent) {
        return new Response(
          JSON.stringify({ error: 'Permission denied. create_agent permission required.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { error } = await supabase
        .from('ai_agents')
        .delete()
        .eq('tenant_id', tenantId)
        .eq('id', agentId);

      const responseTime = Date.now() - startTime;
      await logApiUsage(supabase, apiKeyData.id, tenantId, url.pathname, 'DELETE', error ? 400 : 200, clientIp, responseTime);

      if (error) {
        return new Response(
          JSON.stringify({ error: 'Failed to delete agent', details: error.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, message: 'Agent deleted successfully' }),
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
