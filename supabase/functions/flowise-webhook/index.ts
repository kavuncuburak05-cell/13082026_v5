import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface FlowiseAnalysisData {
  CV_Link: string;
  ArananPozisyon: string;
  Etiket: string;
  Puan: number;
  AdayYorumu: string;
  TurnoverOlasiligi: string;
  CagriMerkeziDeneyimi: string;
  Statu: string;
  KariyerOnerisi?: string;
  User_ID?: string;
  User_Email?: string;
  session_id?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        {
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const body = await req.json();
    console.log('Received webhook payload:', JSON.stringify(body, null, 2));

    let analysisResults: FlowiseAnalysisData[] = [];
    let userEmail: string | null = null;
    let userId: string | null = null;
    let sessionId: string | null = null;

    if (body.User_Email) {
      userEmail = body.User_Email.trim().toLowerCase();
    }
    if (body.User_ID) {
      userId = body.User_ID.trim();
    }
    if (body.session_id) {
      sessionId = body.session_id.trim();
    }

    if (Array.isArray(body)) {
      analysisResults = body as FlowiseAnalysisData[];
    } else if (body.json_result || body.json_result_2) {
      const jsonResult = body.json_result || body.json_result_2;
      console.log('Found json_result or json_result_2 field');

      if (Array.isArray(jsonResult)) {
        analysisResults = jsonResult as FlowiseAnalysisData[];
      } else if (typeof jsonResult === 'string') {
        try {
          const parsed = JSON.parse(jsonResult);
          analysisResults = Array.isArray(parsed) ? parsed : [parsed];
        } catch (parseError: any) {
          console.error('Failed to parse json_result:', parseError);
          return new Response(
            JSON.stringify({
              error: 'Invalid JSON in json_result field',
              details: parseError.message
            }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }
      } else if (typeof jsonResult === 'object') {
        analysisResults = [jsonResult as FlowiseAnalysisData];
      }
    } else if (body.text) {
      const textContent = body.text;

      if (typeof textContent === 'object') {
        if (Array.isArray(textContent)) {
          analysisResults = textContent as FlowiseAnalysisData[];
        } else {
          analysisResults = [textContent as FlowiseAnalysisData];
        }
      } else if (typeof textContent === 'string') {
        try {
          console.log('Raw text (first 500 chars):', textContent.substring(0, 500));

          let cleanedText = textContent
            .replace(/```json\s*/gi, '')
            .replace(/```\s*/g, '')
            .replace(/`/g, '')
            .trim();

          cleanedText = cleanedText
            .replace(/\\\\n/g, '\\n')
            .replace(/\\\\t/g, '\\t')
            .replace(/\\\\r/g, '\\r')
            .replace(/\\\\\\\\/g, '\\\\');

          cleanedText = cleanedText
            .replace(/,\s*}/g, '}')
            .replace(/,\s*\]/g, ']');

          cleanedText = cleanedText
            .replace(/[\r\n\t]/g, ' ')
            .replace(/\s+/g, ' ')
            .replace(/,\s*,/g, ',')
            .trim();

          console.log('Cleaned text (first 500 chars):', cleanedText.substring(0, 500));

          const parsed = JSON.parse(cleanedText);

          if (Array.isArray(parsed)) {
            analysisResults = parsed;
          } else {
            analysisResults = [parsed];
          }
        } catch (parseError: any) {
          console.error('Failed to parse text as JSON:', parseError);
          const errorPos = parseInt(parseError.message.match(/position (\d+)/)?.[1] || '0');
          const contextStart = Math.max(0, errorPos - 100);
          const contextEnd = Math.min(textContent.length, errorPos + 100);

          return new Response(
            JSON.stringify({
              error: 'Invalid JSON format in body',
              details: parseError.message,
              receivedText: textContent.substring(0, 500),
              errorContext: textContent.substring(contextStart, contextEnd)
            }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }
      } else {
        return new Response(
          JSON.stringify({ error: 'Invalid body.text format: expected object or string' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    } else if (typeof body === 'object' && body.CV_Link) {
      analysisResults = [body as FlowiseAnalysisData];
    } else {
      return new Response(
        JSON.stringify({ error: 'Invalid body format: expected array of analysis results or text field' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (userEmail || userId || sessionId) {
      analysisResults = analysisResults.map(result => ({
        ...result,
        User_Email: result.User_Email || userEmail,
        User_ID: result.User_ID || userId,
        session_id: result.session_id || sessionId
      }));
    }

    console.log('Parsed analysis results:', JSON.stringify(analysisResults));

    if (!analysisResults || analysisResults.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No analysis data provided' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { data: defaultTenant } = await supabase
      .from('tenants')
      .select('id')
      .eq('tenant_code', 'sainovasyon')
      .maybeSingle();

    const DEFAULT_TENANT_ID = defaultTenant?.id || 'de0c9225-132c-422a-9eec-f6cd662f0894';

    const insertDataPromises = analysisResults.map(async (data) => {
      let tenantId = DEFAULT_TENANT_ID;
      let finalUserId = data.User_ID || null;
      let finalUserEmail = (data.User_Email || '').trim().toLowerCase();

      if (finalUserEmail) {
        const { data: userProfile, error: profileError } = await supabase
          .from('user_profiles')
          .select('id, tenant_id')
          .eq('email', finalUserEmail)
          .maybeSingle();

        if (profileError || !userProfile) {
          throw new Error(`User not found with email: ${finalUserEmail}. Analysis cannot be saved.`);
        }

        finalUserId = userProfile.id;
        tenantId = userProfile.tenant_id;
        console.log(`✅ Validated user by email ${finalUserEmail}: ${finalUserId}, tenant: ${tenantId}`);
      } else if (finalUserId) {
        const { data: userProfile, error: profileError } = await supabase
          .from('user_profiles')
          .select('tenant_id')
          .eq('id', finalUserId)
          .maybeSingle();

        if (profileError || !userProfile || !userProfile.tenant_id) {
          throw new Error(`User not found with ID: ${finalUserId}. Analysis cannot be saved.`);
        }

        tenantId = userProfile.tenant_id;
        console.log(`✅ Validated user by ID ${finalUserId}: tenant: ${tenantId}`);
      } else {
        throw new Error('Either User_Email or User_ID must be provided for analysis results');
      }

      const normalizeTurnover = (value: string | undefined): string => {
        if (!value) return 'Bilinmiyor';
        const normalized = value.trim().toLowerCase();

        if (normalized === 'düşük' || normalized === 'düsük' || normalized === 'low' || normalized === 'dusuk' || normalized === 'düşük') return 'Düşük';
        if (normalized === 'orta' || normalized === 'medium' || normalized === 'moderate') return 'Orta';
        if (normalized === 'yüksek' || normalized === 'yuksek' || normalized === 'high') return 'Yüksek';
        if (normalized === 'bilinmiyor' || normalized === 'unknown' || normalized === 'n/a' || normalized === 'na') return 'Bilinmiyor';

        console.warn(`⚠️ Unknown turnover value: "${value}" (normalized: "${normalized}"). Defaulting to "Bilinmiyor"`);
        return 'Bilinmiyor';
      };

      const normalizeStatus = (value: string | undefined): string => {
        if (!value) return 'Beklemede';
        const normalized = value.trim().toLowerCase();

        if (normalized === 'uygun' || normalized === 'suitable') return 'Uygun';
        if (normalized === 'uygun değil' || normalized === 'uygun degil' || normalized === 'not suitable') return 'Uygun Değil';
        if (normalized === 'beklemede' || normalized === 'pending') return 'Beklemede';
        if (normalized === 'değerlendirilmedi' || normalized === 'degerlendirilmedi' || normalized === 'not evaluated') return 'Değerlendirilmedi';

        console.warn(`⚠️ Unknown status value: "${value}". Defaulting to "Beklemede"`);
        return 'Beklemede';
      };

      return {
        user_id: finalUserId,
        user_email: finalUserEmail || null,
        tenant_id: tenantId,
        session_id: data.session_id || null,
        cv_link: data.CV_Link || '',
        aranan_pozisyon: data.ArananPozisyon || 'Belirtilmedi',
        etiket: data.Etiket || 'Değerlendirilmedi',
        puan: data.Puan || 0,
        aday_yorumu: data.AdayYorumu || '',
        turnover_olasiligi: normalizeTurnover(data.TurnoverOlasiligi),
        cagri_merkezi_deneyimi: data.CagriMerkeziDeneyimi || 'Bilinmiyor',
        statu: normalizeStatus(data.Statu),
        kariyer_onerisi: data.KariyerOnerisi || null,
      };
    });

    const insertData = await Promise.all(insertDataPromises);

    console.log('Attempting to insert data:', JSON.stringify(insertData, null, 2));

    const { data: insertResult, error: insertError } = await supabase
      .from('candidate_analysis_results')
      .insert(insertData)
      .select();

    if (insertError) {
      console.error('Database insert error:', insertError);
      return new Response(
        JSON.stringify({
          error: 'Failed to save analysis results',
          message: insertError.message,
          code: insertError.code,
          details: insertError.details,
          hint: insertError.hint,
          insertData: insertData
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('Successfully inserted:', insertResult);

    // Update session total_candidates if session_id is provided
    if (sessionId) {
      const { data: sessionData } = await supabase
        .from('candidate_analysis_results')
        .select('id')
        .eq('session_id', sessionId);

      const totalCandidates = sessionData?.length || 0;

      await supabase
        .from('analysis_sessions')
        .update({
          total_candidates: totalCandidates,
          updated_at: new Date().toISOString()
        })
        .eq('id', sessionId);

      console.log(`Updated session ${sessionId} with ${totalCandidates} candidates`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `${analysisResults.length} analysis result(s) saved successfully`
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Error processing webhook:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});