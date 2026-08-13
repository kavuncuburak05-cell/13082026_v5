import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function extractStructuredData(call: any): Record<string, any> | null {
  if (call.artifact?.structuredOutputs && Object.keys(call.artifact.structuredOutputs).length > 0) {
    const merged: Record<string, any> = {};
    Object.values(call.artifact.structuredOutputs).forEach((output: any) => {
      if (output?.result && typeof output.result === 'object') {
        Object.assign(merged, output.result);
      }
    });
    if (Object.keys(merged).length > 0) return merged;
  }
  if (call.artifact?.structuredData && Object.keys(call.artifact.structuredData).length > 0) {
    return call.artifact.structuredData;
  }
  if (call.analysis?.structuredData && Object.keys(call.analysis.structuredData).length > 0) {
    return call.analysis.structuredData;
  }
  if (call.artifact?.nodes && Array.isArray(call.artifact.nodes) && call.artifact.nodes.length > 0) {
    const acc: Record<string, any> = {};
    for (const node of call.artifact.nodes) {
      if (node && typeof node === 'object') Object.assign(acc, node);
    }
    if (Object.keys(acc).length > 0) return acc;
  }
  if (call.nodes && Array.isArray(call.nodes) && call.nodes.length > 0) {
    const acc: Record<string, any> = {};
    for (const node of call.nodes) {
      if (node && typeof node === 'object') Object.assign(acc, node);
    }
    if (Object.keys(acc).length > 0) return acc;
  }
  if (call.structuredData && Object.keys(call.structuredData).length > 0) {
    return call.structuredData;
  }
  return null;
}

function buildLogData(call: any, agent: any, resolvedAgentName: string, tenantId: string, structuredData: any) {
  const startTime = call.startedAt ? new Date(call.startedAt).getTime() / 1000 : new Date(call.createdAt).getTime() / 1000;
  const endTime = call.endedAt ? new Date(call.endedAt).getTime() / 1000 : null;
  const duration = (startTime && endTime) ? Math.floor(endTime - startTime) : 0;

  const messages = call.artifact?.messages || [];
  const transcript = messages.map((msg: any) => ({
    role: msg.role,
    message: msg.message,
    time: msg.time
  }));

  let callType = 'inbound';
  let direction = 'inbound';
  if (call.type === 'webCall') { callType = 'web'; direction = 'web'; }
  else if (call.type === 'outboundPhoneCall') { callType = 'outbound'; direction = 'outbound'; }

  const enrichedAnalysis = call.analysis ? { ...call.analysis } : {};
  if (structuredData && Object.keys(structuredData).length > 0) {
    enrichedAnalysis.structuredData = structuredData;
  }

  return {
    platform: 'vapi',
    vapi_call_id: call.id,
    vapi_assistant_id: call.assistantId,
    agent_id: agent?.id || null,
    agent_name: resolvedAgentName,
    start_time_unix_secs: Math.floor(startTime),
    call_duration_secs: duration,
    message_count: messages.length,
    status: call.status || 'completed',
    call_successful: call.status === 'ended' ? 'success' : 'unknown',
    transcript_summary: call.analysis?.summary || null,
    call_summary_title: call.analysis?.summary
      ? (call.analysis.summary.substring(0, 100) + (call.analysis.summary.length > 100 ? '...' : ''))
      : 'Vapi Call',
    direction,
    call_type: callType,
    phone_number: call.phoneNumber?.number || null,
    customer_number: call.customer?.number || null,
    cost: call.cost || 0,
    cost_breakdown: call.costBreakdown || null,
    transcript: transcript.length > 0 ? transcript : null,
    analysis: enrichedAnalysis,
    artifact: call.artifact || null,
    tenant_id: tenantId,
    created_at: call.createdAt,
    updated_at: call.updatedAt || call.createdAt,
  };
}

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
    if (userError || !user) throw new Error(`Unauthorized: ${userError?.message || 'Auth session missing!'}`);

    const serviceSupabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: userProfile, error: profileError } = await serviceSupabase
      .from('user_profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .maybeSingle();
    if (profileError || !userProfile) throw new Error('User profile not found');

    const { data: tenant, error: tenantError } = await serviceSupabase
      .from('tenants')
      .select('vapi_api_key')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();
    if (tenantError || !tenant) throw new Error('Tenant not found');

    const vapiApiKey = tenant.vapi_api_key;
    if (!vapiApiKey) throw new Error('VAPI API key not configured for this tenant');

    let allCalls: any[] = [];
    const limit = 100;
    const maxPages = 10;
    let cursor: string | null = null;

    for (let page = 0; page < maxPages; page++) {
      let url = `https://api.vapi.ai/call?limit=${limit}`;
      if (cursor) url += `&createdAtLt=${cursor}`;

      const vapiResponse = await fetch(url, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${vapiApiKey}` },
      });

      if (!vapiResponse.ok) {
        const errorText = await vapiResponse.text();
        throw new Error(`Failed to fetch VAPI calls: ${errorText}`);
      }

      const calls = await vapiResponse.json();
      const batch = Array.isArray(calls) ? calls : [];
      if (batch.length === 0) break;

      allCalls = allCalls.concat(batch);

      if (batch.length < limit) break;
      cursor = batch[batch.length - 1].createdAt;
    }

    let syncedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    const vapiAssistantNameCache: Record<string, string> = {};

    async function resolveAgentName(call: any): Promise<{ name: string; agent: any }> {
      const { data: agent } = await serviceSupabase
        .from('ai_agents')
        .select('id, name')
        .eq('vapi_assistant_id', call.assistantId)
        .eq('tenant_id', userProfile.tenant_id)
        .maybeSingle();

      let name = agent?.name || '';
      if (!name && call.assistant?.name) name = call.assistant.name;
      if (!name && call.assistantId) {
        if (vapiAssistantNameCache[call.assistantId]) {
          name = vapiAssistantNameCache[call.assistantId];
        } else {
          try {
            const res = await fetch(`https://api.vapi.ai/assistant/${call.assistantId}`, {
              method: 'GET',
              headers: { 'Authorization': `Bearer ${vapiApiKey}` },
            });
            if (res.ok) {
              const data = await res.json();
              if (data.name) { name = data.name; vapiAssistantNameCache[call.assistantId] = data.name; }
            }
          } catch { /* ignore */ }
        }
      }
      if (!name) name = call.name || 'Unknown Agent';
      return { name, agent };
    }

    for (const call of allCalls) {
      try {
        const recordingUrl = call.recordingUrl || call.artifact?.recordingUrl || null;

        // Update roleplay_sessions audio_url if this call is linked
        if (recordingUrl) {
          await serviceSupabase
            .from('roleplay_sessions')
            .update({ audio_url: recordingUrl })
            .eq('vapi_call_id', call.id)
            .is('audio_url', null);
        }

        const { data: existing } = await serviceSupabase
          .from('conversation_logs')
          .select('id, status, analysis, call_duration_secs')
          .eq('vapi_call_id', call.id)
          .maybeSingle();

        if (existing) {
          const isIncomplete = existing.status !== 'ended' && existing.status !== 'completed';
          const structuredData = extractStructuredData(call);
          const existingHasNoStructured = !existing.analysis?.structuredData || Object.keys(existing.analysis?.structuredData || {}).length === 0;
          const newHasStructured = structuredData && Object.keys(structuredData).length > 0;
          const durationChanged = existing.call_duration_secs === 0 && call.endedAt;

          if (isIncomplete || (existingHasNoStructured && newHasStructured) || durationChanged) {
            const { name: resolvedAgentName, agent } = await resolveAgentName(call);
            const logData = buildLogData(call, agent, resolvedAgentName, userProfile.tenant_id, structuredData);

            const { error: updateError } = await serviceSupabase
              .from('conversation_logs')
              .update({
                status: logData.status,
                call_successful: logData.call_successful,
                call_duration_secs: logData.call_duration_secs,
                message_count: logData.message_count,
                transcript_summary: logData.transcript_summary,
                call_summary_title: logData.call_summary_title,
                cost: logData.cost,
                cost_breakdown: logData.cost_breakdown,
                transcript: logData.transcript,
                analysis: logData.analysis,
                artifact: logData.artifact,
                updated_at: logData.updated_at,
              })
              .eq('id', existing.id);

            if (updateError) {
              console.error('Update error for call:', call.id, updateError);
              errorCount++;
            } else {
              updatedCount++;

              if (newHasStructured && agent?.id) {
                const { data: existingInterview } = await serviceSupabase
                  .from('ai_interview_results')
                  .select('id')
                  .eq('vapi_call_id', call.id)
                  .maybeSingle();

                if (!existingInterview) {
                  const startTime = call.startedAt ? new Date(call.startedAt).getTime() / 1000 : new Date(call.createdAt).getTime() / 1000;
                  const endTime = call.endedAt ? new Date(call.endedAt).getTime() / 1000 : null;
                  const duration = (startTime && endTime) ? Math.floor(endTime - startTime) : 0;
                  await serviceSupabase.from('ai_interview_results').insert({
                    tenant_id: userProfile.tenant_id,
                    user_email: structuredData?.candidate_email || null,
                    agent_name: resolvedAgentName,
                    recording_url: call.recordingUrl || call.artifact?.recordingUrl || null,
                    vapi_call_id: call.id,
                    candidate_full_name: structuredData?.candidate_full_name || null,
                    candidate_phone_e164: structuredData?.candidate_phone_e164 || null,
                    interview_data: structuredData,
                    source: 'vapi',
                    status: call.status || 'completed',
                    duration,
                  });
                }
              }
            }
          } else {
            skippedCount++;
          }
          continue;
        }

        const { name: resolvedAgentName, agent } = await resolveAgentName(call);
        const structuredData = extractStructuredData(call);
        const logData = buildLogData(call, agent, resolvedAgentName, userProfile.tenant_id, structuredData);

        const { error: insertError } = await serviceSupabase
          .from('conversation_logs')
          .insert(logData);

        if (insertError) {
          console.error('Insert error for call:', call.id, insertError);
          errorCount++;
        } else {
          syncedCount++;
        }

        if (structuredData && Object.keys(structuredData).length > 0 && agent?.id) {
          const { data: existingInterview } = await serviceSupabase
            .from('ai_interview_results')
            .select('id')
            .eq('vapi_call_id', call.id)
            .maybeSingle();

          if (!existingInterview) {
            await serviceSupabase.from('ai_interview_results').insert({
              tenant_id: userProfile.tenant_id,
              user_email: structuredData.candidate_email || null,
              agent_name: resolvedAgentName,
              recording_url: call.recordingUrl || call.artifact?.recordingUrl || null,
              vapi_call_id: call.id,
              candidate_full_name: structuredData.candidate_full_name || null,
              candidate_phone_e164: structuredData.candidate_phone_e164 || null,
              interview_data: structuredData,
              source: 'vapi',
              status: call.status || 'completed',
              duration: logData.call_duration_secs,
            });
          }
        }
      } catch (error) {
        console.error('Error processing call:', call.id, error);
        errorCount++;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        total: allCalls.length,
        synced: syncedCount,
        updated: updatedCount,
        skipped: skippedCount,
        errors: errorCount,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in sync-vapi-calls:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
