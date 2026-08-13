import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const TRANSLATION_MAP: Record<string, string> = {
  'Political Poll Conversation': 'Politik Anket Görüşmesi',
  'Political Opinion Poll': 'Politik Görüş Anketi',
  'Turkish survey introduction': 'Türkçe anket tanıtımı',
  'Conducting a survey': 'Anket yapılıyor',
  'Survey Completion': 'Anket Tamamlandı',
  'Customer Service Call': 'Müşteri Hizmetleri Araması',
  'Product Inquiry': 'Ürün Sorgusu',
  'Technical Support': 'Teknik Destek',
  'Sales Call': 'Satış Araması',
  'Feedback Collection': 'Geri Bildirim Toplama',
  'Appointment Scheduling': 'Randevu Planlaması',
  'Order Status': 'Sipariş Durumu',
  'Complaint Resolution': 'Şikayet Çözümü',
  'Information Request': 'Bilgi Talebi',
  'Follow-up Call': 'Takip Araması',
  'Job interview scheduling': 'İş görüşmesi planlaması',
  'CV Analizcisi': 'CV Analizcisi',
  'The agent initiated a 3-question survey about voting intentions. The user agreed to participate and answered the questions, indicating they would vote, that the economy was the most important factor influencing their decision, and that they rated the current government\'s performance as "neither good nor bad." After the survey, the user inquired about asking further questions, but the agent confirmed the survey was complete and thanked the user for their participation.':
  'Asistan, oy verme niyetleri hakkında 3 soruluk bir anket başlattı. Kullanıcı katılmayı kabul etti ve soruları yanıtladı; oy vereceğini, ekonominin kararını etkileyen en önemli faktör olduğunu ve mevcut hükümetin performansını "ne iyi ne kötü" olarak değerlendirdiğini belirtti. Anket sonrasında kullanıcı başka sorular sorup soramayacağını sordu, ancak asistan anketin tamamlandığını onaylayarak katılımı için teşekkür etti.',
  'The agent initiated a 3-question survey. The user agreed to participate. The survey covered voting intentions (yes), factors influencing voting decisions (economic policies), and the evaluation of the current government\'s performance (neither good nor bad). The agent thanked the user for their participation, and the user reciprocated.':
  'Asistan 3 soruluk bir anket başlattı. Kullanıcı katılmayı kabul etti. Anket oy verme niyetlerini (evet), oy verme kararlarını etkileyen faktörleri (ekonomik politikalar) ve mevcut hükümetin performansının değerlendirmesini (ne iyi ne kötü) kapsadı. Asistan kullanıcıya katılımı için teşekkür etti ve kullanıcı da karşılık verdi.',
  'The agent initiated a conversation to conduct a 3-question survey. The user acknowledged the survey invitation.':
  'Asistan 3 soruluk bir anket yapmak için görüşme başlattı. Kullanıcı anket davetini kabul etti.',
  'The agent initiated a 3-question survey. The user confirmed their availability and willingness to participate. The survey began with a question about voting intentions in the upcoming elections, and the user confirmed they plan to vote. The survey then asked about factors influencing the user\'s voting decision.':
  'Asistan 3 soruluk bir anket başlattı. Kullanıcı katılım için uygunluğunu ve istekliliğini onayladı. Anket, yaklaşan seçimlerde oy verme niyetleri hakkında bir soruyla başladı ve kullanıcı oy vermeyi planladığını onayladı. Anket daha sonra kullanıcının oy verme kararını etkileyen faktörler hakkında sordu.',
  'The agent initiated a call to discuss the user\'s application for a position. The agent inquired about the user\'s experience and skills in digital transformation and consulting. The user mentioned their 5 years of experience in technology and interest in the company\'s diverse technologies. However, the user had to abruptly end the call due to an urgent matter. The agent thanked the user for their time and expressed hope to continue the conversation later.':
  'Asistan, kullanıcının bir pozisyon başvurusunu görüşmek için arama başlattı. Asistan, kullanıcının dijital dönüşüm ve danışmanlık konusundaki deneyimi ve becerileri hakkında sorular sordu. Kullanıcı, teknolojide 5 yıllık deneyiminden ve şirketin çeşitli teknolojilerine olan ilgisinden bahsetti. Ancak kullanıcı, acil bir durum nedeniyle aramayı aniden sonlandırmak zorunda kaldı. Asistan, kullanıcının zamanı için teşekkür etti ve görüşmeye daha sonra devam etmeyi umduğunu belirtti.',
  'completed': 'tamamlandı',
  'in_progress': 'devam ediyor',
  'failed': 'başarısız',
  'successful': 'başarılı',
  'economy': 'ekonomi',
  'health': 'sağlık',
  'education': 'eğitim',
  'security': 'güvenlik',
  'application': 'başvuru',
  'position': 'pozisyon',
  'experience': 'deneyim',
  'skills': 'beceriler',
  'digital transformation': 'dijital dönüşüm',
  'consulting': 'danışmanlık',
  'technology': 'teknoloji',
  'urgent matter': 'acil durum',
};

async function translateWithMyMemory(text: string): Promise<string> {
  if (!text) return text;

  try {
    const encodedText = encodeURIComponent(text);
    const response = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodedText}&langpair=en|tr`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.error('MyMemory API error:', response.status, await response.text());
      return text;
    }

    const data = await response.json();
    if (data.responseStatus === 200 && data.responseData?.translatedText) {
      return data.responseData.translatedText;
    }

    console.error('MyMemory translation failed:', data);
    return text;
  } catch (error) {
    console.error('Translation error:', error);
    return text;
  }
}

function translateToTurkish(text: string): string {
  if (!text) return text;

  let translatedText = text;

  for (const [english, turkish] of Object.entries(TRANSLATION_MAP)) {
    const regex = new RegExp(english.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&'), 'gi');
    translatedText = translatedText.replace(regex, turkish);
  }

  return translatedText;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    const supabaseServiceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError) {
      console.error('User auth error:', userError);
      return new Response(
        JSON.stringify({ success: false, error: 'Authentication failed', details: userError.message }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (!user) {
      return new Response(
        JSON.stringify({ success: false, error: 'User not found' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: userProfile, error: profileError } = await supabaseClient
      .from('user_profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('Profile error:', profileError);
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to fetch user profile', details: profileError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (!userProfile) {
      return new Response(
        JSON.stringify({ success: false, error: 'User profile not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: tenant, error: tenantError } = await supabaseClient
      .from('tenants')
      .select('elevenlabs_api_key')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();

    if (tenantError) {
      console.error('Tenant error:', tenantError);
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to fetch tenant', details: tenantError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (!tenant) {
      return new Response(
        JSON.stringify({ success: false, error: 'Tenant not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const elevenlabsApiKey = tenant.elevenlabs_api_key;

    if (!elevenlabsApiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'ElevenLabs API key not configured for this tenant' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const url = new URL(req.url);
    const agentId = url.searchParams.get('agent_id');
    const tenantId = userProfile.tenant_id;

    let allConversations: any[] = [];
    let cursor: string | null = null;
    let hasMore = true;
    let pageCount = 0;
    const maxPages = 10;

    while (hasMore && pageCount < maxPages) {
      const queryParams = new URLSearchParams({
        page_size: '100',
        summary_mode: 'include',
      });

      if (agentId) {
        queryParams.append('agent_id', agentId);
      }

      if (cursor) {
        queryParams.append('cursor', cursor);
      }

      const elevenlabsResponse = await fetch(
        `https://api.elevenlabs.io/v1/convai/conversations?${queryParams}`,
        {
          method: 'GET',
          headers: {
            'xi-api-key': elevenlabsApiKey,
          },
        }
      );

      if (!elevenlabsResponse.ok) {
        const error = await elevenlabsResponse.text();
        console.error('ElevenLabs API error:', error);
        throw new Error(`Failed to fetch conversations: ${error}`);
      }

      const conversationsData = await elevenlabsResponse.json();
      console.log(`Fetched page ${pageCount + 1}:`, conversationsData.conversations?.length || 0, 'conversations');

      if (conversationsData.conversations && conversationsData.conversations.length > 0) {
        console.log('Sample conversation metadata:', JSON.stringify(conversationsData.conversations[0], null, 2));
        allConversations = allConversations.concat(conversationsData.conversations);
      }

      cursor = conversationsData.next_cursor || null;
      hasMore = conversationsData.has_more && cursor !== null;
      pageCount++;
    }

    console.log(`Total conversations fetched: ${allConversations.length}`);

    if (allConversations.length > 0) {
      console.log('Fetching transcripts for conversations...');

      const existingConversationIds = allConversations.map(c => c.conversation_id);
      const { data: existingConversations } = await supabaseServiceClient
        .from('conversation_logs')
        .select('conversation_id, summary_tr, call_summary_title_tr')
        .in('conversation_id', existingConversationIds);

      const existingTranslationsMap = new Map(
        (existingConversations || []).map(c => [
          c.conversation_id,
          { summary_tr: c.summary_tr, call_summary_title_tr: c.call_summary_title_tr }
        ])
      );

      const agentIdNameCache: Record<string, string> = {};

      const logsToInsert = await Promise.all(allConversations.map(async (conv: any) => {
        const metadata = conv.metadata || {};

        let transcript = null;
        try {
          const transcriptResponse = await fetch(
            `https://api.elevenlabs.io/v1/convai/conversations/${conv.conversation_id}`,
            {
              method: 'GET',
              headers: {
                'xi-api-key': elevenlabsApiKey,
              },
            }
          );

          if (transcriptResponse.ok) {
            const transcriptData = await transcriptResponse.json();

            if (transcriptData.transcript && Array.isArray(transcriptData.transcript)) {
              transcript = transcriptData.transcript.map((msg: any) =>
                `[${msg.role}]: ${msg.message}`
              ).join('\n');
            }
          }
        } catch (error) {
          console.error(`Failed to fetch transcript for ${conv.conversation_id}:`, error);
        }

        let agentName = conv.agent_name || '';
        if (!agentName && conv.agent_id) {
          if (agentIdNameCache[conv.agent_id]) {
            agentName = agentIdNameCache[conv.agent_id];
          } else {
            const { data: localAgent } = await supabaseServiceClient
              .from('ai_agents')
              .select('name')
              .eq('elevenlabs_agent_id', conv.agent_id)
              .eq('tenant_id', tenantId)
              .maybeSingle();
            if (localAgent?.name) {
              agentName = localAgent.name;
              agentIdNameCache[conv.agent_id] = localAgent.name;
            }
          }
        }
        if (!agentName) {
          agentName = 'Unknown Agent';
        }
        const summary = conv.transcript_summary || '';
        const status = conv.status || 'completed';
        const callTitle = conv.call_summary_title || '';

        const existingTranslations = existingTranslationsMap.get(conv.conversation_id);

        let summaryTr = existingTranslations?.summary_tr || '';
        let callTitleTr = existingTranslations?.call_summary_title_tr || '';

        if (summary && !summaryTr) {
          summaryTr = await translateWithMyMemory(summary);
        }

        if (callTitle && !callTitleTr) {
          callTitleTr = await translateWithMyMemory(callTitle);
        }

        return {
          conversation_id: conv.conversation_id,
          elevenlabs_agent_id: conv.agent_id,
          agent_name: agentName,
          agent_name_tr: translateToTurkish(agentName),
          start_time_unix_secs: conv.start_time_unix_secs,
          call_duration_secs: conv.call_duration_secs || 0,
          message_count: conv.message_count || 0,
          status: status,
          status_tr: translateToTurkish(status),
          call_successful: conv.call_successful || 'unknown',
          transcript_summary: summary,
          summary_tr: summaryTr,
          call_summary_title: callTitle,
          call_summary_title_tr: callTitleTr,
          direction: conv.direction || 'inbound',
          user_id: conv.user_id,
          tenant_id: tenantId,
          transcript: transcript,
          credits_call: metadata.credits_call || metadata.creditsCall || conv.credits_call || null,
          credits_llm: metadata.credits_llm || metadata.creditsLlm || conv.credits_llm || null,
          llm_cost_per_min: metadata.llm_cost_per_min || metadata.llmCostPerMin || conv.llm_cost_per_min || null,
          llm_cost_total: metadata.llm_cost_total || metadata.llmCostTotal || conv.llm_cost_total || null,
          connection_duration: metadata.connection_duration || metadata.connectionDuration || conv.connection_duration || null,
        };
      }));

      const { error: insertError } = await supabaseServiceClient
        .from('conversation_logs')
        .upsert(logsToInsert, {
          onConflict: 'conversation_id',
          ignoreDuplicates: false,
        });

      if (insertError) {
        console.error('Error saving conversations:', insertError);
        throw insertError;
      }

      console.log(`Successfully saved ${logsToInsert.length} conversations`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        total_fetched: allConversations.length,
        pages_fetched: pageCount,
        data: {
          conversations: allConversations,
          total_count: allConversations.length,
        },
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error fetching conversations:', error);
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