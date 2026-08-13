import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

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
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');

    console.log('Env check:', {
      hasUrl: !!supabaseUrl,
      hasServiceKey: !!supabaseServiceKey,
      hasAnonKey: !!supabaseAnonKey
    });

    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseClient = createClient(
      supabaseUrl,
      supabaseAnonKey || '',
      {
        global: {
          headers: {
            Authorization: authHeader
          }
        }
      }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();

    console.log('Auth result:', {
      hasUser: !!user,
      userId: user?.id,
      error: authError?.message
    });

    if (authError || !user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized', details: authError?.message }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const requestData = await req.json();
    const { keyword, action, sessionId: existingSessionId } = requestData;

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile?.tenant_id) {
      return new Response(
        JSON.stringify({ error: 'User tenant not found' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use global Flowise API key from environment
    const FLOWISE_API_URL = Deno.env.get('FLOWISE_API_URL') || 'http://213.199.34.145:3000/api/v1/prediction/0eb3d778-e594-4446-a0e7-483f840bd1f3';
    const FLOWISE_API_KEY = Deno.env.get('FLOWISE_API_KEY');

    console.log('Flowise config:', {
      hasApiKey: !!FLOWISE_API_KEY,
      tenantId: profile.tenant_id,
      apiUrl: FLOWISE_API_URL
    });

    if (!FLOWISE_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'Flowise API key not configured in environment' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'terminate') {
      if (!existingSessionId) {
        return new Response(
          JSON.stringify({ error: 'Session ID is required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: session, error: sessionError } = await supabase
        .from('sata_miner_sessions')
        .select('*')
        .eq('session_id', existingSessionId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (sessionError || !session) {
        return new Response(
          JSON.stringify({ error: 'Session not found', details: sessionError?.message }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      try {
        const flowiseHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (FLOWISE_API_KEY) {
          flowiseHeaders['Authorization'] = `Bearer ${FLOWISE_API_KEY}`;
        }

        await fetch(`${FLOWISE_API_URL.replace('/prediction/', '/chatmessage/')}/${existingSessionId}`, {
          method: 'DELETE',
          headers: flowiseHeaders,
        });
      } catch (error) {
        console.error('Failed to delete Flowise session:', error);
      }

      await supabase
        .from('sata_miner_sessions')
        .update({
          status: 'terminated',
          pending_input: null,
          updated_at: new Date().toISOString()
        })
        .eq('session_id', existingSessionId);

      return new Response(
        JSON.stringify({
          success: true,
          message: 'Session terminated successfully',
          sessionId: existingSessionId,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'respond') {
      if (!existingSessionId || !requestData.response) {
        return new Response(
          JSON.stringify({ error: 'Session ID and response are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: session, error: sessionError } = await supabase
        .from('sata_miner_sessions')
        .select('*')
        .eq('session_id', existingSessionId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (sessionError || !session) {
        return new Response(
          JSON.stringify({ error: 'Session not found', details: sessionError?.message }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const hasStage1 = session.stage_1_result && session.stage_1_completed_at;
      const hasStage2 = session.stage_2_result && session.stage_2_completed_at;

      const approvalCount = (hasStage1 ? 1 : 0) + (hasStage2 ? 1 : 0);
      console.log('Current approval count:', approvalCount, '(Stage 1:', hasStage1, ', Stage 2:', hasStage2, ')');

      const flowiseHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (FLOWISE_API_KEY) {
        flowiseHeaders['Authorization'] = `Bearer ${FLOWISE_API_KEY}`;
      }

      const flowiseResponse = await fetch(FLOWISE_API_URL, {
        method: 'POST',
        headers: flowiseHeaders,
        body: JSON.stringify({
          question: requestData.response,
          overrideConfig: {
            sessionId: existingSessionId,
          },
        }),
      });

      if (!flowiseResponse.ok) {
        const errorText = await flowiseResponse.text();
        return new Response(
          JSON.stringify({ error: 'Flowise API request failed', details: errorText }),
          { status: flowiseResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const flowiseData = await flowiseResponse.json();

      console.log('Flowise response data:', JSON.stringify(flowiseData, null, 2));
      console.log('Session state - Stage 1:', hasStage1, 'Stage 2:', hasStage2);

      if (hasStage1 && !hasStage2) {
        console.log('First approval already given, this is second response - marking as Stage 2 and completing');

        const updateData: any = {
          status: 'completed',
          current_state: flowiseData,
          stage_2_result: flowiseData,
          stage_2_completed_at: new Date().toISOString(),
          pending_input: null,
          updated_at: new Date().toISOString()
        };

        await supabase
          .from('sata_miner_sessions')
          .update(updateData)
          .eq('session_id', existingSessionId);

        return new Response(
          JSON.stringify({
            success: true,
            needsHumanInput: false,
            sessionId: existingSessionId,
            data: flowiseData,
            timestamp: new Date().toISOString(),
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const explicitlyNeedsInput = flowiseData.needsHumanInput === true;

      const hasQuestionLikeText = flowiseData.question &&
                                 flowiseData.question.trim().length > 0 &&
                                 !flowiseData.question.toLowerCase().includes('tamamland') &&
                                 !flowiseData.question.toLowerCase().includes('başarı') &&
                                 !flowiseData.question.toLowerCase().includes('oluşturuldu');

      const needsHumanInput = explicitlyNeedsInput || hasQuestionLikeText;

      console.log('Needs human input decision:', {
        explicitlyNeedsInput,
        hasQuestionLikeText,
        approvalCount,
        finalDecision: needsHumanInput
      });

      if (needsHumanInput) {
        if (approvalCount === 0) {
          console.log('No approvals yet, this is first human input - marking as Stage 1');
        } else if (hasStage1 && !hasStage2) {
          console.log('Stage 1 completed, this should be Stage 2 input but needs revision');
        }

        const updateData: any = {
          status: 'waiting_input',
          current_state: flowiseData,
          pending_input: {
            message: flowiseData.question || flowiseData.text || flowiseData,
            timestamp: new Date().toISOString()
          },
          updated_at: new Date().toISOString()
        };

        if (approvalCount === 0 && !hasStage1) {
          updateData.stage_1_result = flowiseData;
          updateData.stage_1_completed_at = new Date().toISOString();
        }

        await supabase
          .from('sata_miner_sessions')
          .update(updateData)
          .eq('session_id', existingSessionId);

        return new Response(
          JSON.stringify({
            success: true,
            needsHumanInput: true,
            sessionId: existingSessionId,
            data: flowiseData,
            pendingInput: {
              message: flowiseData.question || flowiseData.text || flowiseData,
            },
            timestamp: new Date().toISOString(),
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const updateData: any = {
        status: 'completed',
        current_state: flowiseData,
        pending_input: null,
        updated_at: new Date().toISOString()
      };

      if (!hasStage2) {
        updateData.stage_2_result = flowiseData;
        updateData.stage_2_completed_at = new Date().toISOString();
      }

      await supabase
        .from('sata_miner_sessions')
        .update(updateData)
        .eq('session_id', existingSessionId);

      return new Response(
        JSON.stringify({
          success: true,
          needsHumanInput: false,
          sessionId: existingSessionId,
          data: flowiseData,
          timestamp: new Date().toISOString(),
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!keyword || typeof keyword !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Keyword is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const sessionId = `sata-miner-${user.id}-${Date.now()}`;

    const { data: sessionData, error: insertError } = await supabase
      .from('sata_miner_sessions')
      .insert({
        user_id: user.id,
        session_id: sessionId,
        keyword,
        status: 'active'
      })
      .select()
      .maybeSingle();

    if (insertError) {
      return new Response(
        JSON.stringify({ error: 'Failed to create session', details: insertError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const flowiseHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (FLOWISE_API_KEY) {
      flowiseHeaders['Authorization'] = `Bearer ${FLOWISE_API_KEY}`;
    }

    console.log('Calling Flowise:', {
      url: FLOWISE_API_URL,
      keyword,
      sessionId,
      hasApiKey: !!FLOWISE_API_KEY
    });

    const flowiseResponse = await fetch(FLOWISE_API_URL, {
      method: 'POST',
      headers: flowiseHeaders,
      body: JSON.stringify({
        question: keyword,
        overrideConfig: {
          sessionId,
        },
      }),
    });

    console.log('Flowise response:', {
      status: flowiseResponse.status,
      ok: flowiseResponse.ok
    });

    if (!flowiseResponse.ok) {
      const errorText = await flowiseResponse.text();
      console.error('Flowise error:', errorText);
      await supabase
        .from('sata_miner_sessions')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('session_id', sessionId);

      return new Response(
        JSON.stringify({ error: 'Flowise API request failed', details: errorText }),
        { status: flowiseResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const flowiseData = await flowiseResponse.json();

    console.log('Initial Flowise response data:', JSON.stringify(flowiseData, null, 2));

    const explicitlyNeedsInput = flowiseData.needsHumanInput === true;

    const hasQuestionLikeText = flowiseData.question &&
                               flowiseData.question.trim().length > 0 &&
                               !flowiseData.question.toLowerCase().includes('tamamland') &&
                               !flowiseData.question.toLowerCase().includes('başarı') &&
                               !flowiseData.question.toLowerCase().includes('oluşturuldu');

    const needsHumanInput = explicitlyNeedsInput || hasQuestionLikeText;

    console.log('Initial needs human input decision:', {
      explicitlyNeedsInput,
      hasQuestionLikeText,
      finalDecision: needsHumanInput
    });

    if (needsHumanInput) {
      await supabase
        .from('sata_miner_sessions')
        .update({
          status: 'waiting_input',
          current_state: flowiseData,
          stage_1_result: flowiseData,
          stage_1_completed_at: new Date().toISOString(),
          pending_input: {
            message: flowiseData.question || flowiseData.text || flowiseData,
            timestamp: new Date().toISOString()
          },
          updated_at: new Date().toISOString()
        })
        .eq('session_id', sessionId);

      return new Response(
        JSON.stringify({
          success: true,
          needsHumanInput: true,
          sessionId,
          keyword,
          data: flowiseData,
          pendingInput: {
            message: flowiseData.question || flowiseData.text || flowiseData,
          },
          timestamp: new Date().toISOString(),
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    await supabase
      .from('sata_miner_sessions')
      .update({
        status: 'completed',
        current_state: flowiseData,
        updated_at: new Date().toISOString()
      })
      .eq('session_id', sessionId);

    return new Response(
      JSON.stringify({
        success: true,
        needsHumanInput: false,
        sessionId,
        keyword,
        data: flowiseData,
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Edge function error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});