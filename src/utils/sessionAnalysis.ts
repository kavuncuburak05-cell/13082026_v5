import { supabase } from '../lib/supabase';

interface TranscriptEntry {
  role: string;
  text: string;
}

interface AnalysisParams {
  sessionId: string;
  tenantId: string;
  agentId: string;
  userId: string;
  transcript: TranscriptEntry[];
  language: string;
}

export async function runSessionAnalysis(params: AnalysisParams): Promise<void> {
  const { sessionId, tenantId, agentId, transcript, language } = params;

  if (!transcript || transcript.length === 0) return;

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Not authenticated');

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const response = await fetch(`${supabaseUrl}/functions/v1/analyze-roleplay-session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`,
      'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      sessionId,
      tenantId,
      agentId,
      transcript,
      language,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Analysis failed');
  }
}
