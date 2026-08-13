import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import {
  ArrowLeft,
  Loader,
  TrendingUp,
  Users,
  MessageCircle,
  BarChart3,
  PieChart,
  Calendar,
  Download,
  AlertCircle
} from 'lucide-react';

interface Session {
  id: string;
  session_name: string;
  source_type: string;
  total_calls: number;
  processed_calls: number;
  status: string;
  created_at: string;
  sentiment_summary: any;
  insights: any;
  topics: string[];
  keywords: string[];
}

interface Call {
  id: string;
  call_id: string;
  transcript: string;
  sentiment: string;
  sentiment_score: number;
  duration: number;
  timestamp: string;
  topics: string[];
  keywords: string[];
}

export default function SaliytcsResults() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [calls, setCalls] = useState<Call[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCall, setSelectedCall] = useState<Call | null>(null);

  useEffect(() => {
    if (id) {
      loadData();
    }
  }, [id]);

  const loadData = async () => {
    try {
      setLoading(true);

      const { data: sessionData, error: sessionError } = await supabase
        .from('saliytcs_sessions')
        .select('*')
        .eq('id', id)
        .single();

      if (sessionError) throw sessionError;
      setSession(sessionData);

      const { data: callsData, error: callsError } = await supabase
        .from('saliytcs_calls')
        .select('*')
        .eq('session_id', id)
        .order('timestamp', { ascending: false });

      if (callsError) throw callsError;
      setCalls(callsData || []);

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment?.toLowerCase()) {
      case 'positive': return 'text-emerald-600 bg-emerald-100';
      case 'negative': return 'text-red-600 bg-red-100';
      case 'neutral': return 'text-slate-600 bg-slate-100';
      default: return 'text-slate-600 bg-slate-100';
    }
  };

  const getSentimentLabel = (sentiment: string) => {
    switch (sentiment?.toLowerCase()) {
      case 'positive': return 'Pozitif';
      case 'negative': return 'Negatif';
      case 'neutral': return 'Nötr';
      default: return 'Bilinmiyor';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
          <p className="text-slate-600">Analiz bulunamadı.</p>
        </div>
      </div>
    );
  }

  const sentimentCounts = {
    positive: calls.filter(c => c.sentiment === 'positive').length,
    negative: calls.filter(c => c.sentiment === 'negative').length,
    neutral: calls.filter(c => c.sentiment === 'neutral').length
  };

  return (
    <div>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-8">
          <div className="flex items-center gap-4 mb-8">
            <button
              onClick={() => navigate('/saliytcs')}
              className="p-2.5 hover:bg-slate-100 rounded-xl transition-colors"
            >
              <ArrowLeft className="w-6 h-6 text-slate-600" />
            </button>
            <div className="flex-1">
              <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                {session.session_name}
              </h1>
              <p className="text-slate-600 mt-2 text-lg">
                Speech Analytics Detaylı Rapor
              </p>
            </div>
            <button className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl flex items-center gap-2">
              <Download className="w-5 h-5" />
              Raporu İndir
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 border border-blue-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 bg-blue-600 rounded-lg">
                  <MessageCircle className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">Toplam Çağrı</h3>
              </div>
              <p className="text-3xl font-bold text-blue-600">{session.total_calls}</p>
            </div>

            <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-2xl p-6 border border-emerald-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 bg-emerald-600 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">Pozitif</h3>
              </div>
              <p className="text-3xl font-bold text-emerald-600">{sentimentCounts.positive}</p>
              <p className="text-sm text-slate-600 mt-1">
                %{session.total_calls > 0 ? Math.round((sentimentCounts.positive / session.total_calls) * 100) : 0}
              </p>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-2xl p-6 border border-red-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 bg-red-600 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">Negatif</h3>
              </div>
              <p className="text-3xl font-bold text-red-600">{sentimentCounts.negative}</p>
              <p className="text-sm text-slate-600 mt-1">
                %{session.total_calls > 0 ? Math.round((sentimentCounts.negative / session.total_calls) * 100) : 0}
              </p>
            </div>

            <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl p-6 border border-slate-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 bg-slate-600 rounded-lg">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">Nötr</h3>
              </div>
              <p className="text-3xl font-bold text-slate-600">{sentimentCounts.neutral}</p>
              <p className="text-sm text-slate-600 mt-1">
                %{session.total_calls > 0 ? Math.round((sentimentCounts.neutral / session.total_calls) * 100) : 0}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-8">
          <h2 className="text-2xl font-bold text-slate-900 mb-6">Çağrı Listesi</h2>

          {calls.length === 0 ? (
            <div className="text-center py-12">
              <MessageCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-600">Henüz çağrı verisi yok.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {calls.map((call) => (
                <div
                  key={call.id}
                  onClick={() => setSelectedCall(call)}
                  className="border border-slate-200 rounded-2xl p-6 hover:shadow-lg hover:border-blue-300 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        <MessageCircle className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">
                          {call.call_id || `Çağrı #${call.id.slice(0, 8)}`}
                        </p>
                        <p className="text-sm text-slate-500">
                          {call.timestamp ? new Date(call.timestamp).toLocaleString('tr-TR') : 'Tarih yok'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {call.duration && (
                        <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-lg text-sm font-semibold">
                          {Math.floor(call.duration / 60)}:{(call.duration % 60).toString().padStart(2, '0')}
                        </span>
                      )}
                      <span className={`px-3 py-1 rounded-lg text-sm font-semibold ${getSentimentColor(call.sentiment)}`}>
                        {getSentimentLabel(call.sentiment)}
                      </span>
                    </div>
                  </div>

                  <p className="text-slate-700 line-clamp-2">
                    {call.transcript}
                  </p>

                  {call.keywords && call.keywords.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {call.keywords.slice(0, 5).map((keyword, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium"
                        >
                          {keyword}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedCall && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 text-white p-8 rounded-t-3xl z-10">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-bold">Çağrı Detayı</h2>
                  <p className="text-blue-100 mt-1">
                    {selectedCall.call_id || `#${selectedCall.id.slice(0, 8)}`}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedCall(null)}
                  className="p-2 hover:bg-white/20 rounded-xl transition-colors"
                >
                  <ArrowLeft className="w-8 h-8" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-sm text-slate-600 mb-1">Durum</p>
                  <span className={`inline-block px-3 py-1 rounded-lg text-sm font-semibold ${getSentimentColor(selectedCall.sentiment)}`}>
                    {getSentimentLabel(selectedCall.sentiment)}
                  </span>
                </div>
                {selectedCall.sentiment_score && (
                  <div className="bg-slate-50 rounded-xl p-4">
                    <p className="text-sm text-slate-600 mb-1">Skor</p>
                    <p className="text-lg font-bold text-slate-900">{selectedCall.sentiment_score.toFixed(2)}</p>
                  </div>
                )}
                {selectedCall.duration && (
                  <div className="bg-slate-50 rounded-xl p-4">
                    <p className="text-sm text-slate-600 mb-1">Süre</p>
                    <p className="text-lg font-bold text-slate-900">
                      {Math.floor(selectedCall.duration / 60)}:{(selectedCall.duration % 60).toString().padStart(2, '0')}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 mb-3">Transkript</h3>
                <div className="bg-slate-50 rounded-xl p-6">
                  <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {selectedCall.transcript}
                  </p>
                </div>
              </div>

              {selectedCall.keywords && selectedCall.keywords.length > 0 && (
                <div>
                  <h3 className="font-semibold text-slate-900 mb-3">Anahtar Kelimeler</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedCall.keywords.map((keyword, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium"
                      >
                        {keyword}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {selectedCall.topics && selectedCall.topics.length > 0 && (
                <div>
                  <h3 className="font-semibold text-slate-900 mb-3">Konular</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedCall.topics.map((topic, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-2 bg-emerald-50 text-emerald-700 rounded-lg text-sm font-medium"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
