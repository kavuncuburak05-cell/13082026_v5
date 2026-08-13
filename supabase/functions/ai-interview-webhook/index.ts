import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface N8NInterviewData {
  ugunlukDurumu?: string;
  user_email: string;
  agent_name: string;
  tenant_id: string;
  status?: string;
  score?: number;
  duration?: number;
  recording_url?: string;
  [key: string]: any;
}

interface VAPIInterviewData {
  call_id: string;
  recording_url?: string | null;
  notes?: string;
  role_name?: string;
  start_time?: string;
  call_status?: string;
  crm_comfort?: string;
  language_ok?: string;
  call_outcome?: string;
  high_volume_ok?: string;
  interview_type?: string;
  candidate_email?: string;
  application_source?: boolean;
  candidate_full_name?: string;
  candidate_phone_e164?: string;
  remote_environment_ok?: string;
  call_center_experience?: string;
  call_direction_experience?: string;
  tenant_id: string;
  agent_name: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase environment variables');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    if (req.method === 'POST') {
      const body = await req.json();

      // VAPI verisi mi kontrol et
      const isVAPI = 'call_id' in body;

      if (isVAPI) {
        const vapiData = body as VAPIInterviewData;

        if (!vapiData.call_id || !vapiData.tenant_id || !vapiData.agent_name) {
          return new Response(
            JSON.stringify({
              success: false,
              error: 'Missing required VAPI fields: call_id, tenant_id, agent_name',
            }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        const { data, error } = await supabase
          .from('ai_interview_results')
          .insert({
            tenant_id: vapiData.tenant_id,
            user_email: vapiData.candidate_email || '',
            agent_name: vapiData.agent_name,
            call_id: vapiData.call_id,
            recording_url: vapiData.recording_url,
            notes: vapiData.notes,
            role_name: vapiData.role_name || 'Müşteri Temsilcisi',
            call_status: vapiData.call_status,
            crm_comfort: vapiData.crm_comfort,
            language_ok: vapiData.language_ok,
            call_outcome: vapiData.call_outcome,
            high_volume_ok: vapiData.high_volume_ok,
            interview_type: vapiData.interview_type,
            candidate_full_name: vapiData.candidate_full_name,
            candidate_phone_e164: vapiData.candidate_phone_e164,
            remote_environment_ok: vapiData.remote_environment_ok,
            call_center_experience: vapiData.call_center_experience,
            call_direction_experience: vapiData.call_direction_experience,
            interview_data: vapiData,
            source: 'vapi',
            status: (vapiData.call_status === 'answered' || vapiData.call_status === 'Cevaplandı' || vapiData.call_status === 'Cevaplandi') ? 'completed' : 'incomplete',
            duration: 0,
          })
          .select()
          .single();

        if (error) {
          console.error('VAPI Database error:', error);
          return new Response(
            JSON.stringify({
              success: false,
              error: error.message,
            }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        return new Response(
          JSON.stringify({
            success: true,
            data,
            message: 'VAPI interview result saved successfully',
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      // N8N verisi
      const n8nData = body as N8NInterviewData;

      if (!n8nData.user_email || !n8nData.agent_name || !n8nData.tenant_id) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Missing required fields: user_email, agent_name, tenant_id',
          }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      const { data, error } = await supabase
        .from('ai_interview_results')
        .insert({
          tenant_id: n8nData.tenant_id,
          user_email: n8nData.user_email,
          agent_name: n8nData.agent_name,
          recording_url: n8nData.recording_url,
          interview_data: n8nData,
          source: 'n8n',
          status: n8nData.status || 'completed',
          score: n8nData.score || null,
          duration: n8nData.duration || 0,
        })
        .select()
        .single();

      if (error) {
        console.error('Database error:', error);
        return new Response(
          JSON.stringify({
            success: false,
            error: error.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          data,
          message: 'Interview result saved successfully',
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (req.method === 'GET') {
      const url = new URL(req.url);
      const tenantId = url.searchParams.get('tenant_id');
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');

      if (!tenantId) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Missing tenant_id parameter',
          }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      const { data, error, count } = await supabase
        .from('ai_interview_results')
        .select('*', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        console.error('Database error:', error);
        return new Response(
          JSON.stringify({
            success: false,
            error: error.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          data,
          count,
          limit,
          offset,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: false,
        error: 'Method not allowed',
      }),
      {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Webhook error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
