import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface ScriptGenerationRequest {
  prompt: string;
  language?: string;
  maxLength?: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log('Starting scene script generation...');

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

    const { data: tenant } = await supabaseClient
      .from('tenants')
      .select('groq_api_key, openai_api_key, gemini_api_key')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();

    // Öncelik sırası: Groq > OpenAI > Gemini
    const apiKey = tenant?.groq_api_key || tenant?.openai_api_key || tenant?.gemini_api_key;
    const provider = tenant?.groq_api_key ? 'groq' : (tenant?.openai_api_key ? 'openai' : 'gemini');

    if (!apiKey) {
      throw new Error('Lütfen Groq, OpenAI veya Gemini API key\'inizi ekleyin. Groq ultra hızlı ve cömert ücretsiz limit sunar.');
    }

    const requestData: ScriptGenerationRequest = await req.json();

    if (!requestData.prompt) {
      throw new Error('Prompt is required');
    }

    const language = requestData.language || 'tr';
    const maxLength = requestData.maxLength || 50;

    let scriptText = '';

    const systemPrompt = language === 'tr'
      ? `Sen profesyonel bir video script yazarısın. Kullanıcının verdiği konuya göre video sahnesi için kısa ve etkili bir script oluştur.

Script:
- ${maxLength} kelime civarında olmalı
- Doğal konuşma dili kullan
- Net ve anlaşılır olmalı
- Profesyonel ve akıcı olmalı

SADECE SCRIPT METNİNİ YAZ, BAŞKA HİÇBİR ŞEY EKLEME.`
      : `You are a professional video script writer. Create a short and effective script for a video scene based on the user's topic.

Script:
- Should be around ${maxLength} words
- Use natural conversational language
- Clear and understandable
- Professional and fluent

ONLY WRITE THE SCRIPT TEXT, DO NOT ADD ANYTHING ELSE.`;

    if (provider === 'groq') {
      console.log('Using Groq for script generation...');

      const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: requestData.prompt }
          ],
          temperature: 0.7,
          max_tokens: 200
        })
      });

      if (!groqResponse.ok) {
        const errorData = await groqResponse.json();
        console.error('Groq API error:', errorData);
        throw new Error(`Groq API error: ${errorData.error?.message || 'Unknown error'}`);
      }

      const groqData = await groqResponse.json();
      scriptText = groqData.choices[0].message.content.trim();

    } else if (provider === 'openai') {
      console.log('Using OpenAI for script generation...');

      const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: requestData.prompt }
          ],
          temperature: 0.7,
          max_tokens: 200
        })
      });

      if (!openaiResponse.ok) {
        const errorData = await openaiResponse.json();
        console.error('OpenAI API error:', errorData);
        throw new Error(`OpenAI API error: ${errorData.error?.message || 'Unknown error'}`);
      }

      const openaiData = await openaiResponse.json();
      scriptText = openaiData.choices[0].message.content.trim();

    } else {
      console.log('Using Gemini for script generation...');

      const geminiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent?key=${apiKey}`,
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
                    text: `${systemPrompt}\n\nKonu: ${requestData.prompt}`
                  }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 200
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
      scriptText = geminiData.candidates[0].content.parts[0].text.trim();
    }

    console.log('Script generated successfully with', provider);
    return new Response(
      JSON.stringify({
        success: true,
        script: scriptText,
        provider: provider
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Error in generate-scene-script:', error);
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
