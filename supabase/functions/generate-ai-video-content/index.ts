import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface AIGenerationRequest {
  prompt: string;
  language?: string;
  avatarId?: string;
  voiceId?: string;
  videoSize?: {
    width: number;
    height: number;
  };
}

// Helper function to create a scene
function createScene(sceneIndex: number, sceneText: string, requestData: AIGenerationRequest) {
  const bgColors = ['#ffffff', '#f8f9fa', '#e9ecef', '#f3f4f6', '#fafafa'];
  const bgColor = bgColors[(sceneIndex - 1) % bgColors.length];

  return {
    name: `Scene ${sceneIndex}`,
    tracks: [
      {
        type: 'shape',
        position: { x: 0, y: 0 },
        size: { width: requestData.videoSize?.width || 1920, height: requestData.videoSize?.height || 1080 },
        rotation: 0,
        referenceId: `bg-${sceneIndex}`,
        shapeName: 'Background',
        bgColor: bgColor
      },
      {
        type: 'actor',
        position: { x: 420, y: 0 },
        size: { width: 1080, height: 1080 },
        rotation: 0,
        referenceId: `actor-${sceneIndex}`,
        trackId: `actor-track-${sceneIndex}`,
        actor: requestData.avatarId || 'riley2',
        quality: 'studio',
        view: 'front',
        variant: 'shoulder',
        removeBackground: true,
        inferenceModel: 'neo',
        crop: { top: 0, bottom: 0, left: 0, right: 0 },
        hasSubtitles: false,
        animationTimingMode: 'words',
        voice: requestData.voiceId || 'English_intellect_female_1'
      }
    ],
    intrinsicDurationTrackReference: `actor-${sceneIndex}`,
    script: [
      {
        blockId: `block-${Date.now()}-${sceneIndex}`,
        actorTrackId: `actor-track-${sceneIndex}`,
        children: [{ text: sceneText }],
        voiceSettings: { speed: 1, pitch: 1, pause: 0 },
        speakerId: requestData.voiceId || 'English_intellect_female_1',
        type: 'paragraph',
        languageCode: requestData.language || 'tr'
      }
    ]
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log('Starting AI video content generation...');

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    const { data: userProfile } = await supabaseClient
      .from('user_profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .maybeSingle();

    if (!userProfile?.tenant_id) {
      throw new Error('User profile not found');
    }

    const { data: tenant, error: tenantError } = await supabaseClient
      .from('tenants')
      .select('colossyan_api_key, gemini_api_key')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();

    console.log('Tenant query result:', {
      tenantId: userProfile.tenant_id,
      hasColossyanKey: !!tenant?.colossyan_api_key,
      hasGeminiKey: !!tenant?.gemini_api_key,
      error: tenantError
    });

    if (!tenant?.colossyan_api_key) {
      throw new Error('Colossyan API key not configured');
    }

    if (!tenant?.gemini_api_key) {
      throw new Error('Google Gemini API key not configured');
    }

    const requestData: AIGenerationRequest = await req.json();
    console.log('AI Generation request:', {
      promptLength: requestData.prompt?.length,
      language: requestData.language,
      hasAvatarId: !!requestData.avatarId,
      hasVoiceId: !!requestData.voiceId,
    });

    if (!requestData.prompt) {
      throw new Error('Prompt is required');
    }

    // AI-powered content generation using Google Gemini
    console.log('Generating video scenes with Google Gemini...');

    const systemPrompt = `Sen profesyonel bir video içerik üreticisisin. Kullanıcının verdiği prompt'a göre video için sahneler ve her sahnenin script'ini oluşturuyorsun.

Her sahne:
- Net bir mesaj içermeli
- 20-40 kelime arasında olmalı
- Profesyonel ve akıcı olmalı
- Doğal konuşma dili kullanmalı

Yanıtını JSON formatında ver:
{
  "scenes": [
    {
      "title": "Sahne başlığı",
      "script": "Sahnenin tam script'i"
    }
  ]
}

En az 3, en fazla 8 sahne oluştur. Prompt'un dilinde yanıt ver.`;

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${tenant.gemini_api_key}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `${systemPrompt}\n\nKullanıcı Prompt'u: ${requestData.prompt}\n\nYANIT SADECE JSON OLMALIDIR, BAŞKA HİÇBİR ŞEY YAZMA!`
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.7
          }
        })
      }
    );

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      console.error('Gemini API error:', errorText);
      throw new Error(`Gemini API error: ${errorText}`);
    }

    const geminiData = await geminiResponse.json();
    let responseText = geminiData.candidates[0].content.parts[0].text;

    // Clean the response text to extract JSON
    responseText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    let aiContent;
    try {
      aiContent = JSON.parse(responseText);
    } catch (parseError) {
      console.error('Failed to parse Gemini response:', responseText);
      throw new Error('Failed to parse AI response. Please try again.');
    }

    console.log('Gemini generated scenes:', aiContent.scenes?.length);

    const scenes = [];

    if (aiContent.scenes && Array.isArray(aiContent.scenes)) {
      aiContent.scenes.forEach((aiScene: any, index: number) => {
        const sceneIndex = index + 1;
        scenes.push(createScene(sceneIndex, aiScene.script || aiScene.text, requestData));
      });
    }

    console.log(`Created ${scenes.length} AI-generated scenes`);

    // Eğer sahne oluşturulmadıysa (çok kısa prompt), tek sahne oluştur
    if (scenes.length === 0) {
      console.log('No scenes created, creating fallback scene');
      scenes.push(createScene(1, requestData.prompt, requestData));
    }

    const generatedContent = {
      settings: {
        name: requestData.prompt.substring(0, 50),
        generationResolution: '1080p',
        videogenBackend: 'forge',
        videoSize: requestData.videoSize || {
          width: 1920,
          height: 1080,
        }
      },
      scenes: scenes
    };

    console.log(`AI content generated: ${scenes.length} scenes created`);
    return new Response(
      JSON.stringify({
        success: true,
        videoCreative: generatedContent,
        message: `AI content generated successfully with ${scenes.length} scenes`,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Error in generate-ai-video-content:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Unknown error occurred',
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});