import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface Tool {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

interface AgentConfig {
  assistantId: string;
  name: string;
  description: string;
  provider: string;
  model: string;
  voiceProvider: string;
  voice: string;
  language: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  firstMessage: string;
  interruptible: boolean;
  endCallMessage: string;
  tools: Tool[];
  stability?: number;
  similarityBoost?: number;
  style?: number;
  speed?: number;
  optimizeStreamingLatency?: number;
  useSpeakerBoost?: boolean;
  responseDelaySeconds?: number;
  llmRequestDelaySeconds?: number;
  numWordsToInterruptAssistant?: number;
  maxDurationSeconds?: number;
  backgroundSound?: string;
  backgroundSoundUrl?: string;
  inputMinCharacters?: number;
  punctuationBoundaries?: string[];
  transcriberProvider?: string;
  transcriberModel?: string;
  transcriberLanguage?: string;
  confidenceThreshold?: number;
  useNumerals?: boolean;
  keyterms?: string[];
  backchannelingEnabled?: boolean;
  backgroundDenoisingEnabled?: boolean;
  modelOutputInMessagesEnabled?: boolean;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();

    console.log('Auth check - User:', user?.id, 'Error:', userError);

    if (userError || !user) {
      console.error('Authentication failed:', userError);
      throw new Error(`Unauthorized: ${userError?.message || 'No user found'}`);
    }

    const { data: userProfile, error: profileError } = await supabaseClient
      .from('user_profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (profileError || !userProfile) {
      throw new Error('User profile not found');
    }

    const { data: tenant, error: tenantError } = await supabaseClient
      .from('tenants')
      .select('vapi_api_key')
      .eq('id', userProfile.tenant_id)
      .single();

    if (tenantError || !tenant) {
      throw new Error('Tenant not found');
    }

    const vapiApiKey = tenant.vapi_api_key;

    if (!vapiApiKey) {
      throw new Error('VAPI API key not configured for this tenant');
    }

    const config: AgentConfig = await req.json();

    const providerMap: Record<string, string> = {
      'openai': 'openai',
      'anthropic': 'anthropic',
      'google': 'google',
      'groq': 'groq',
      'deepseek': 'deepseek',
      'together-ai': 'together-ai',
      'anyscale': 'anyscale',
      'perplexity-ai': 'perplexity-ai',
      'openrouter': 'openrouter',
      'custom-llm': 'custom-llm'
    };

    console.log('Updating VAPI assistant with config:', {
      assistantId: config.assistantId,
      name: config.name,
      voiceProvider: config.voiceProvider,
      voice: config.voice
    });

    let voiceConfig;
    if (config.voiceProvider === 'elevenlabs' || config.voiceProvider === '11labs') {
      voiceConfig = {
        provider: '11labs',
        voiceId: config.voice,
        model: config.language.startsWith('tr') ? 'eleven_multilingual_v2' : 'eleven_turbo_v2_5',
        ...(config.stability !== undefined && { stability: config.stability }),
        ...(config.similarityBoost !== undefined && { similarityBoost: config.similarityBoost }),
        ...(config.style !== undefined && { style: config.style }),
        ...(config.useSpeakerBoost !== undefined && { useSpeakerBoost: config.useSpeakerBoost })
      };
    } else if (config.voiceProvider === 'playht') {
      voiceConfig = {
        provider: config.voiceProvider,
        voiceId: config.voice,
        ...(config.speed !== undefined && { speed: config.speed }),
        ...(config.style !== undefined && { style: config.style }),
        ...(config.temperature !== undefined && { temperature: config.temperature })
      };
    } else {
      voiceConfig = {
        provider: config.voiceProvider,
        voiceId: config.voice
      };
    }

    console.log('Voice config being sent to VAPI:', voiceConfig);
    console.log('VAPI API URL:', `https://api.vapi.ai/assistant/${config.assistantId}`);

    const vapiResponse = await fetch(`https://api.vapi.ai/assistant/${config.assistantId}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${vapiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: config.name,
        model: {
          provider: providerMap[config.provider] || 'openai',
          model: config.model,
          temperature: config.temperature,
          maxTokens: config.maxTokens,
          messages: [
            {
              role: 'system',
              content: config.systemPrompt || 'You are a helpful AI assistant.'
            }
          ]
        },
        voice: voiceConfig,
        firstMessage: config.firstMessage,
        endCallMessage: config.endCallMessage,
        endCallPhrases: ['goodbye', 'bye', 'end call', 'güle güle', 'hoşça kal', 'aramayı bitir'],
        interruptionsEnabled: config.interruptible,
        recordingEnabled: true,
        serverMessages: ['conversation-update', 'end-of-call-report'],
        responseDelaySeconds: config.responseDelaySeconds ?? 0.4,
        llmRequestDelaySeconds: config.llmRequestDelaySeconds ?? 0.1,
        numWordsToInterruptAssistant: config.numWordsToInterruptAssistant ?? 3,
        maxDurationSeconds: config.maxDurationSeconds ?? 1800,
        backgroundSound: config.backgroundSound ?? 'off',
        ...(config.backgroundSoundUrl && { backgroundSoundUrl: config.backgroundSoundUrl }),
        ...(config.punctuationBoundaries && config.punctuationBoundaries.length > 0 && {
          punctuationBoundaries: config.punctuationBoundaries
        }),
        backchannelingEnabled: config.backchannelingEnabled ?? false,
        backgroundDenoisingEnabled: config.backgroundDenoisingEnabled ?? true,
        modelOutputInMessagesEnabled: config.modelOutputInMessagesEnabled ?? false,
        transcriber: {
          provider: config.transcriberProvider || 'deepgram',
          model: config.transcriberModel || 'nova-2',
          language: config.transcriberLanguage || (config.language || 'tr-TR').split('-')[0],
          ...(config.keyterms && config.keyterms.length > 0 && { keyterms: config.keyterms })
        }
      }),
    });

    if (!vapiResponse.ok) {
      const errorText = await vapiResponse.text();
      console.error('VAPI API error response:', {
        status: vapiResponse.status,
        statusText: vapiResponse.statusText,
        error: errorText,
        assistantId: config.assistantId
      });
      throw new Error(`Failed to update VAPI assistant: ${errorText}`);
    }

    const vapiResult = await vapiResponse.json();

    return new Response(
      JSON.stringify({
        success: true,
        assistant_id: vapiResult.id,
        phone_number: vapiResult.phoneNumber,
        details: vapiResult
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error in update-vapi-agent:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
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
