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
  agentId: string;
  name: string;
  description: string;
  provider: string;
  model: string;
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
  useSpeakerBoost?: boolean;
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
      .select('elevenlabs_api_key')
      .eq('id', userProfile.tenant_id)
      .single();

    if (tenantError || !tenant) {
      throw new Error('Tenant not found');
    }

    const elevenlabsApiKey = tenant.elevenlabs_api_key;

    if (!elevenlabsApiKey) {
      throw new Error('ElevenLabs API key not configured for this tenant');
    }

    const agentConfig: AgentConfig = await req.json();

    const languageMap: Record<string, string> = {
      'tr-TR': 'tr',
      'en-US': 'en',
      'es-ES': 'es',
      'fr-FR': 'fr',
      'de-DE': 'de',
      'it-IT': 'it',
      'pt-BR': 'pt',
      'pl-PL': 'pl',
      'nl-NL': 'nl',
      'sv-SE': 'sv',
      'ja-JP': 'ja',
      'ko-KR': 'ko',
      'zh-CN': 'zh',
      'ar-SA': 'ar',
      'hi-IN': 'hi',
      'fi-FI': 'fi',
      'uk-UA': 'uk',
      'el-GR': 'el',
      'cs-CZ': 'cs',
      'da-DK': 'da',
      'ro-RO': 'ro',
      'sk-SK': 'sk',
      'bg-BG': 'bg',
      'ms-MY': 'ms',
      'no-NO': 'no',
      'hu-HU': 'hu',
      'id-ID': 'id',
      'vi-VN': 'vi',
    };

    const languageCode = languageMap[agentConfig.language] || agentConfig.language.split('-')[0];

    const llmModel = agentConfig.model;
    const ttsModel = languageCode === 'en' ? 'eleven_turbo_v2' : 'eleven_turbo_v2_5';

    const enhancedSystemPrompt = agentConfig.systemPrompt
      ? `${agentConfig.systemPrompt}\n\nWhen ending the conversation, say: \"${agentConfig.endCallMessage}\"`
      : `You are a helpful AI assistant.\n\nWhen ending the conversation, say: \"${agentConfig.endCallMessage}\"`;

    const builtInTools: string[] = [];

    agentConfig.tools?.forEach((tool) => {
      if (tool.enabled) {
        const toolNameMap: Record<string, string> = {
          'end_call': 'end_call',
          'detect_language': 'language_detection',
          'skip_turn': 'skip_turn',
          'transfer_to_agent': 'transfer_call',
          'transfer_to_number': 'transfer_call',
          'play_keypad_touch_tone': 'press_digit',
          'voicemail_detection': 'voicemail_detection'
        };

        const systemToolName = toolNameMap[tool.id];
        if (systemToolName && !builtInTools.includes(systemToolName)) {
          builtInTools.push(systemToolName);
        }
      }
    });

    console.log('Updating agent with ID:', agentConfig.agentId);
    console.log('Built-in tools array being sent:', JSON.stringify(builtInTools, null, 2));
    console.log('Using API key:', elevenlabsApiKey ? 'Present' : 'Missing');

    const requestBody = {
      name: agentConfig.name,
      conversation_config: {
        agent: {
          prompt: {
            prompt: enhancedSystemPrompt,
            llm: llmModel,
            temperature: agentConfig.temperature,
            max_tokens: agentConfig.maxTokens,
            built_in_tools: builtInTools.length > 0 ? builtInTools : undefined,
          },
          first_message: agentConfig.firstMessage,
          language: languageCode,
        },
        tts: {
          voice_id: agentConfig.voice,
          model_id: ttsModel,
          voice_settings: {
            stability: agentConfig.stability ?? 0.5,
            similarity_boost: agentConfig.similarityBoost ?? 0.75,
            style: agentConfig.style ?? 0,
            use_speaker_boost: agentConfig.useSpeakerBoost ?? true,
          },
        },
      },
      platform_settings: {
        interruption_sensitivity: agentConfig.interruptible ? 0.5 : 0,
        disable_interruptions_during_first_message: !agentConfig.interruptible,
      },
    };

    console.log('Request body:', JSON.stringify(requestBody, null, 2));

    const elevenlabsResponse = await fetch(`https://api.elevenlabs.io/v1/convai/agents/${agentConfig.agentId}`, {
      method: 'PATCH',
      headers: {
        'xi-api-key': elevenlabsApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    console.log('ElevenLabs response status:', elevenlabsResponse.status);

    if (!elevenlabsResponse.ok) {
      const error = await elevenlabsResponse.text();
      console.error('ElevenLabs API error response:', error);
      console.error('Response status:', elevenlabsResponse.status);
      console.error('Response headers:', JSON.stringify(Object.fromEntries(elevenlabsResponse.headers.entries())));
      throw new Error(`ElevenLabs API error (${elevenlabsResponse.status}): ${error}`);
    }

    const elevenlabsAgent = await elevenlabsResponse.json();

    return new Response(
      JSON.stringify({
        success: true,
        agent_id: elevenlabsAgent.agent_id,
        data: elevenlabsAgent,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error updating ElevenLabs agent:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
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