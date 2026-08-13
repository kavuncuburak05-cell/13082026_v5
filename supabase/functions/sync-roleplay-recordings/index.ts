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
      .select('tenant_id, role')
      .eq('id', user.id)
      .maybeSingle();
    if (!userProfile) throw new Error('User profile not found');

    const { data: tenant } = await serviceSupabase
      .from('tenants')
      .select('vapi_api_key')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();
    if (!tenant?.vapi_api_key) throw new Error('VAPI API key not configured');

    const vapiApiKey = tenant.vapi_api_key;

    const { data: sessions } = await serviceSupabase
      .from('roleplay_sessions')
      .select('id, agent_id, started_at, duration_seconds, vapi_call_id')
      .eq('tenant_id', userProfile.tenant_id)
      .eq('status', 'completed')
      .is('audio_url', null)
      .order('started_at', { ascending: false })
      .limit(200);

    if (!sessions || sessions.length === 0) {
      return new Response(
        JSON.stringify({ success: true, updated: 0, message: 'No sessions need updating' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: vapiAgents } = await serviceSupabase
      .from('ai_agents')
      .select('id, vapi_assistant_id')
      .eq('tenant_id', userProfile.tenant_id)
      .eq('platform', 'vapi')
      .not('vapi_assistant_id', 'is', null);

    const agentAssistantMap = new Map<string, string>();
    (vapiAgents || []).forEach(a => {
      if (a.vapi_assistant_id) agentAssistantMap.set(a.id, a.vapi_assistant_id);
    });

    const vapiSessions = sessions.filter(s => agentAssistantMap.has(s.agent_id));

    if (vapiSessions.length === 0) {
      return new Response(
        JSON.stringify({ success: true, updated: 0, message: 'No VAPI sessions need updating' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let updatedCount = 0;

    // Sessions with vapi_call_id: fetch recording directly
    const sessionsWithCallId = vapiSessions.filter(s => s.vapi_call_id);
    for (const session of sessionsWithCallId) {
      try {
        const res = await fetch(`https://api.vapi.ai/call/${session.vapi_call_id}`, {
          headers: { 'Authorization': `Bearer ${vapiApiKey}` },
        });
        if (res.ok) {
          const callData = await res.json();
          const recordingUrl = callData.recordingUrl || callData.artifact?.recordingUrl;
          if (recordingUrl) {
            await serviceSupabase
              .from('roleplay_sessions')
              .update({ audio_url: recordingUrl })
              .eq('id', session.id);
            updatedCount++;
          }
        }
      } catch { /* skip */ }
    }

    // Sessions without vapi_call_id: fetch ALL VAPI calls with pagination then match
    const sessionsWithoutCallId = vapiSessions.filter(s => !s.vapi_call_id);

    if (sessionsWithoutCallId.length > 0) {
      // Fetch all VAPI calls with pagination (up to 1000, same as sync-vapi-calls)
      let allVapiCalls: any[] = [];
      const limit = 100;
      const maxPages = 10;
      let cursor: string | null = null;

      for (let page = 0; page < maxPages; page++) {
        let url = `https://api.vapi.ai/call?limit=${limit}`;
        if (cursor) url += `&createdAtLt=${cursor}`;

        try {
          const res = await fetch(url, {
            headers: { 'Authorization': `Bearer ${vapiApiKey}` },
          });
          if (!res.ok) break;

          const calls = await res.json();
          const batch = Array.isArray(calls) ? calls : [];
          if (batch.length === 0) break;

          allVapiCalls = allVapiCalls.concat(batch);
          if (batch.length < limit) break;
          cursor = batch[batch.length - 1].createdAt;
        } catch { break; }
      }

      // Filter to only relevant assistant IDs
      const assistantIds = new Set<string>();
      sessionsWithoutCallId.forEach(s => {
        const aid = agentAssistantMap.get(s.agent_id);
        if (aid) assistantIds.add(aid);
      });

      const relevantCalls = allVapiCalls.filter(c => assistantIds.has(c.assistantId));

      // Get already-matched call IDs to avoid duplicates
      const { data: matchedSessions } = await serviceSupabase
        .from('roleplay_sessions')
        .select('vapi_call_id')
        .eq('tenant_id', userProfile.tenant_id)
        .not('vapi_call_id', 'is', null);

      const alreadyMatchedCallIds = new Set<string>(
        (matchedSessions || []).map((s: any) => s.vapi_call_id).filter(Boolean)
      );

      const usedCallIds = new Set<string>();

      // Sort sessions by time so earlier sessions match first
      const sortedSessions = [...sessionsWithoutCallId].sort(
        (a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime()
      );

      for (const session of sortedSessions) {
        const assistantId = agentAssistantMap.get(session.agent_id);
        if (!assistantId) continue;

        const sessionStart = new Date(session.started_at).getTime();

        let bestMatch: any = null;
        let bestTimeDiff = Infinity;

        for (const call of relevantCalls) {
          if (call.assistantId !== assistantId) continue;
          if (usedCallIds.has(call.id)) continue;
          if (alreadyMatchedCallIds.has(call.id)) continue;

          const callStart = new Date(call.startedAt || call.createdAt).getTime();
          const timeDiff = Math.abs(callStart - sessionStart);

          if (timeDiff > 300000) continue; // 5 min max tolerance

          if (timeDiff < bestTimeDiff) {
            bestTimeDiff = timeDiff;
            bestMatch = call;
          }
        }

        if (bestMatch) {
          usedCallIds.add(bestMatch.id);
          const recordingUrl = bestMatch.recordingUrl || bestMatch.artifact?.recordingUrl;
          const updatePayload: any = { vapi_call_id: bestMatch.id };
          if (recordingUrl) {
            updatePayload.audio_url = recordingUrl;
            updatedCount++;
          }
          await serviceSupabase
            .from('roleplay_sessions')
            .update(updatePayload)
            .eq('id', session.id);
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, updated: updatedCount, total: vapiSessions.length }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in sync-roleplay-recordings:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
