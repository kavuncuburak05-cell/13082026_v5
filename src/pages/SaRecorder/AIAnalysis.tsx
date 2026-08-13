import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Zap, Brain, TrendingUp, AlertTriangle, CheckCircle, Clock, Loader, Eye, X, Sparkles, Activity, MessageSquare, Tags as TagsIcon, Heart, Gauge, Target, Award, BarChart3 } from 'lucide-react';

interface Recording {
  id: string;
  title: string;
  duration_seconds: number;
  created_at: string;
  user_id: string;
  tenant_id: string;
  storage_path: string;
  status: string;
}

interface RecordingAnalysis {
  id: string;
  tenant_id: string;
  recording_id: string;
  analysis_type: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  transcript: string | null;
  summary: string | null;
  emotion_analysis: Record<string, any> | null;
  keywords: string[] | null;
  risk_score: number | null;
  risk_indicators: Record<string, any> | null;
  recommendations: string[] | null;
  sentiment_overall: 'positive' | 'neutral' | 'negative' | 'mixed' | null;
  confidence_score: number | null;
  processing_time_ms: number | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('tr-TR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getRiskColor(score: number): string {
  if (score < 30) return 'from-green-500 to-emerald-500';
  if (score < 60) return 'from-yellow-500 to-orange-500';
  return 'from-red-500 to-rose-500';
}

function getRiskBgColor(score: number): string {
  if (score < 30) return 'bg-green-900/20 border-green-500/30';
  if (score < 60) return 'bg-yellow-900/20 border-yellow-500/30';
  return 'bg-red-900/20 border-red-500/30';
}

function getSentimentColor(sentiment: string | null): string {
  switch (sentiment) {
    case 'positive':
      return 'bg-green-500/20 text-green-300 border border-green-500/50';
    case 'negative':
      return 'bg-red-500/20 text-red-300 border border-red-500/50';
    case 'mixed':
      return 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/50';
    default:
      return 'bg-blue-500/20 text-blue-300 border border-blue-500/50';
  }
}

function getSentimentLabel(sentiment: string | null): string {
  switch (sentiment) {
    case 'positive':
      return 'Olumlu';
    case 'negative':
      return 'Olumsuz';
    case 'mixed':
      return 'Karışık';
    default:
      return 'Tarafsız';
  }
}



interface CriteriaScore {
  criteria: string;
  score: number;
  maxScore: number;
  percentage: number;
  notes: string;
}

function parseCriteriaFromAnalysis(analysis: RecordingAnalysis): CriteriaScore[] {
  const raw = analysis.emotion_analysis;
  if (!Array.isArray(raw) || raw.length === 0) return [];
  // New format: { criteria, score, maxScore, percentage, notes }
  if (raw[0] && typeof raw[0] === 'object' && ('criteria' in raw[0] || 'maxScore' in raw[0])) {
    return raw.map((item: any) => ({
      criteria: item.criteria || item.name || '',
      score: Number(item.score) || 0,
      maxScore: Number(item.maxScore) || Number(item.max_score) || 10,
      percentage: Number(item.percentage) || 0,
      notes: item.notes || item.feedback || '',
    }));
  }
  return [];
}

function AnalysisDetailModal({
  analysis,
  onClose,
}: {
  analysis: RecordingAnalysis;
  onClose: () => void;
}) {
  if (!analysis) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-purple-500/30 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-slate-900 to-slate-800 border-b border-purple-500/30 p-6 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Brain className="w-6 h-6 text-cyan-400" />
            <h2 className="text-xl font-bold text-white">AI Analiz Sonuçları</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Total Score & Sentiment */}
          {(() => {
            const criteriaScores = parseCriteriaFromAnalysis(analysis);
            const hasCriteria = criteriaScores.length > 0;
            const totalScore = hasCriteria ? criteriaScores.reduce((s, c) => s + c.score, 0) : (analysis.risk_score || 0);
            const maxTotal = hasCriteria ? criteriaScores.reduce((s, c) => s + c.maxScore, 0) : 100;
            const pct = maxTotal > 0 ? Math.round((totalScore / maxTotal) * 100) : 0;
            const scoreColor = pct >= 80 ? 'text-emerald-400' : pct >= 60 ? 'text-yellow-400' : pct >= 40 ? 'text-orange-400' : 'text-red-400';
            const scoreBorder = pct >= 80 ? 'border-emerald-500/30' : pct >= 60 ? 'border-yellow-500/30' : pct >= 40 ? 'border-orange-500/30' : 'border-red-500/30';
            const scoreBg = pct >= 80 ? 'from-emerald-500/10' : pct >= 60 ? 'from-yellow-500/10' : pct >= 40 ? 'from-orange-500/10' : 'from-red-500/10';

            return (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className={`p-5 rounded-xl border ${scoreBorder} bg-gradient-to-br ${scoreBg} to-transparent`}>
                    <div className="flex items-center gap-2 mb-2">
                      <Award className="w-5 h-5 text-cyan-400" />
                      <span className="text-sm font-semibold text-slate-300">Toplam Puan</span>
                    </div>
                    <p className={`text-3xl font-bold ${scoreColor}`}>
                      {totalScore}<span className="text-lg text-slate-500">/{maxTotal}</span>
                    </p>
                    <p className={`text-sm mt-1 ${scoreColor}`}>{pct}%</p>
                  </div>

                  <div className={`p-5 rounded-xl border ${getSentimentColor(analysis.sentiment_overall)}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <Heart className="w-5 h-5" />
                      <span className="text-sm font-semibold">Genel Duygu</span>
                    </div>
                    <p className="text-2xl font-bold">{getSentimentLabel(analysis.sentiment_overall)}</p>
                  </div>
                </div>

                {/* Criteria Scores */}
                {hasCriteria && (
                  <div className="bg-slate-800/50 border border-slate-700 p-5 rounded-xl">
                    <div className="flex items-center gap-2 mb-4">
                      <Target className="w-5 h-5 text-cyan-400" />
                      <span className="text-base font-semibold text-white">Kriter Bazlı Skorlama</span>
                      <span className="ml-auto text-sm text-slate-400">{totalScore}/{maxTotal} puan</span>
                    </div>
                    <div className="space-y-4">
                      {criteriaScores.map((cs, idx) => {
                        const cPct = cs.maxScore > 0 ? Math.round((cs.score / cs.maxScore) * 100) : 0;
                        const barColor = cPct >= 80 ? 'from-emerald-500 to-emerald-400' : cPct >= 60 ? 'from-yellow-500 to-yellow-400' : cPct >= 40 ? 'from-orange-500 to-orange-400' : 'from-red-500 to-red-400';
                        const textColor = cPct >= 80 ? 'text-emerald-400' : cPct >= 60 ? 'text-yellow-400' : cPct >= 40 ? 'text-orange-400' : 'text-red-400';

                        return (
                          <div key={idx} className="bg-slate-900/40 border border-slate-700/50 rounded-lg p-4">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-semibold text-white">{cs.criteria}</span>
                              <span className={`text-sm font-bold ${textColor}`}>{cs.score}/{cs.maxScore}</span>
                            </div>
                            <div className="bg-slate-700/50 rounded-full h-2.5 overflow-hidden mb-2">
                              <div
                                className={`h-full bg-gradient-to-r ${barColor} transition-all duration-700`}
                                style={{ width: `${cPct}%` }}
                              />
                            </div>
                            {cs.notes && (
                              <p className="text-xs text-slate-400 leading-relaxed mt-2">{cs.notes}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            );
          })()}

          {/* Summary */}
          {analysis.summary && (
            <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <MessageSquare className="w-4 h-4 text-blue-400" />
                <span className="text-sm font-semibold text-white">Özet</span>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed">{analysis.summary}</p>
            </div>
          )}



          {/* Keywords */}
          {analysis.keywords && analysis.keywords.length > 0 && (
            <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <TagsIcon className="w-4 h-4 text-teal-400" />
                <span className="text-sm font-semibold text-white">Anahtar Sözcükler</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {analysis.keywords.map((keyword, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-300 text-xs rounded-full border border-cyan-500/50"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Risk Indicators */}
          {analysis.risk_indicators && (
            <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4 text-orange-400" />
                <span className="text-sm font-semibold text-white">Risk Göstergeleri</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {Object.entries(analysis.risk_indicators as Record<string, any>).map(
                  ([key, value]) => (
                    <div
                      key={key}
                      className="bg-slate-700/50 p-2 rounded border border-slate-600"
                    >
                      <div className="text-xs text-slate-400 capitalize">
                        {key.replace(/_/g, ' ')}
                      </div>
                      <div className="text-white font-semibold">
                        {typeof value === 'number' ? value.toFixed(2) : String(value)}
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {analysis.recommendations && analysis.recommendations.length > 0 && (
            <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-4 h-4 text-yellow-400" />
                <span className="text-sm font-semibold text-white">Öneriler</span>
              </div>
              <ul className="space-y-2">
                {analysis.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex gap-3 text-sm text-slate-300">
                    <span className="text-yellow-400 font-bold mt-0.5">•</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Transcript */}
          {analysis.transcript && (
            <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <MessageSquare className="w-4 h-4 text-indigo-400" />
                <span className="text-sm font-semibold text-white">Transkript</span>
              </div>
              <div className="bg-slate-900/50 p-3 rounded text-xs text-slate-300 leading-relaxed max-h-64 overflow-y-auto font-mono">
                {analysis.transcript.split('\n').map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>
            </div>
          )}

          {/* Metadata */}
          <div className="bg-slate-800/30 border border-slate-700 p-3 rounded text-xs text-slate-400 space-y-1">
            <div>
              <span className="text-slate-500">İşlem Süresi:</span>{' '}
              {analysis.processing_time_ms ? `${(analysis.processing_time_ms / 1000).toFixed(2)}s` : 'N/A'}
            </div>
            <div>
              <span className="text-slate-500">Analiz Tarihi:</span> {formatDate(analysis.created_at)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AIAnalysis() {
  const { user, userProfile } = useAuth();
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [analyses, setAnalyses] = useState<Map<string, RecordingAnalysis>>(new Map());
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState<Map<string, boolean>>(new Map());
  const [selectedAnalysis, setSelectedAnalysis] = useState<RecordingAnalysis | null>(null);
  const [pollIntervals, setPollIntervals] = useState<Map<string, NodeJS.Timeout>>(new Map());

  // Fetch recordings
  useEffect(() => {
    if (!user || !userProfile) return;

    const fetchRecordings = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('screen_recordings')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('status', 'completed')
          .order('created_at', { ascending: false });

        if (error) throw error;
        setRecordings(data || []);
      } catch (error) {
        console.error('Error fetching recordings:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecordings();
  }, [user, userProfile]);

  // Fetch analyses
  useEffect(() => {
    if (!userProfile) return;

    const fetchAnalyses = async () => {
      try {
        const { data, error } = await supabase
          .from('recording_ai_analyses')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false });

        if (error) throw error;

        const analysisMap = new Map<string, RecordingAnalysis>();
        (data || []).forEach((analysis) => {
          if (!analysisMap.has(analysis.recording_id)) {
            analysisMap.set(analysis.recording_id, analysis);
          }
        });
        setAnalyses(analysisMap);
      } catch (error) {
        console.error('Error fetching analyses:', error);
      }
    };

    fetchAnalyses();
  }, [userProfile]);

  const handleAnalyze = useCallback(
    async (recordingId: string) => {
      if (!userProfile) return;

      try {
        setAnalyzing((prev) => new Map(prev).set(recordingId, true));

        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error('Oturum bulunamadı');

        const response = await supabase.functions.invoke('analyze-screen-recording', {
          body: { recording_id: recordingId },
        });

        if (response.error) {
          throw new Error(response.error.message || 'Analiz başarısız oldu');
        }

        const result = response.data;
        if (result?.error) {
          throw new Error(result.error);
        }

        // Fetch the latest analysis from DB
        const { data: analysisData, error: fetchErr } = await supabase
          .from('recording_ai_analyses')
          .select('*')
          .eq('recording_id', recordingId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (fetchErr) throw fetchErr;

        if (analysisData) {
          setAnalyses((prev) => new Map(prev).set(recordingId, analysisData));
        }

        setAnalyzing((prev) => new Map(prev).set(recordingId, false));
      } catch (error: any) {
        console.error('Error analyzing recording:', error);
        alert(error?.message || 'Analiz sırasında bir hata oluştu');
        setAnalyzing((prev) => new Map(prev).set(recordingId, false));
      }
    },
    [userProfile]
  );

  // Cleanup polling intervals on unmount
  useEffect(() => {
    return () => {
      pollIntervals.forEach((interval) => clearInterval(interval));
    };
  }, [pollIntervals]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 flex items-center justify-center">
        <div className="text-center">
          <Loader className="w-12 h-12 text-cyan-400 animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Kayıtlar yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Brain className="w-8 h-8 text-cyan-400" />
            <h1 className="text-3xl font-bold text-white">AI Analiz & Özet</h1>
          </div>
          <p className="text-slate-400">
            Mülakat kayıtlarınızı yapay zeka ile analiz edin ve değerli içgörüler elde edin
          </p>
        </div>

        {/* Empty State */}
        {recordings.length === 0 ? (
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-12 text-center">
            <Brain className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-slate-300 mb-2">
              Henüz kayıt yok
            </h3>
            <p className="text-slate-400">
              Analiz etmek için lütfen ilk olarak bir mülakat kaydı oluşturun.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {recordings.map((recording) => {
              const analysis = analyses.get(recording.id);
              const isAnalyzing = analyzing.get(recording.id) || false;

              return (
                <div
                  key={recording.id}
                  className="bg-gradient-to-br from-slate-800/50 to-slate-900/50 border border-slate-700 rounded-xl overflow-hidden hover:border-cyan-500/50 transition-all duration-300"
                >
                  {/* Card Header */}
                  <div className="bg-gradient-to-r from-slate-800 to-slate-900 border-b border-slate-700 p-4">
                    <h3 className="text-lg font-semibold text-white mb-1">
                      {recording.title}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {formatDate(recording.created_at)} • {formatDuration(recording.duration_seconds)}
                    </p>
                  </div>

                  {/* Card Content */}
                  <div className="p-4 space-y-4">
                    {/* Status Badge */}
                    <div>
                      {analysis ? (
                        <div className="flex items-center gap-2">
                          {analysis.status === 'pending' ? (
                            <>
                              <Loader className="w-4 h-4 text-yellow-400 animate-spin" />
                              <span className="text-sm text-yellow-400">Analiz Bekleniyor</span>
                            </>
                          ) : analysis.status === 'processing' ? (
                            <>
                              <Activity className="w-4 h-4 text-blue-400 animate-pulse" />
                              <span className="text-sm text-blue-400">Analiz Ediliyor</span>
                            </>
                          ) : analysis.status === 'completed' ? (
                            <>
                              <CheckCircle className="w-4 h-4 text-green-400" />
                              <span className="text-sm text-green-400">Analiz Tamamlandı</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-4 h-4 text-red-400" />
                              <span className="text-sm text-red-400">Analiz Başarısız</span>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-slate-400" />
                          <span className="text-sm text-slate-400">Henüz analiz edilmedi</span>
                        </div>
                      )}
                    </div>

                    {/* Analysis Results Preview */}
                    {analysis && analysis.status === 'completed' && (
                      <div className="space-y-3 py-2 border-t border-b border-slate-700">
                        {/* Criteria Score Summary */}
                        {(() => {
                          const cs = parseCriteriaFromAnalysis(analysis);
                          if (cs.length === 0) return null;
                          const total = cs.reduce((s, c) => s + c.score, 0);
                          const maxT = cs.reduce((s, c) => s + c.maxScore, 0);
                          const pct = maxT > 0 ? Math.round((total / maxT) * 100) : 0;
                          const pctColor = pct >= 80 ? 'text-emerald-400' : pct >= 60 ? 'text-yellow-400' : pct >= 40 ? 'text-orange-400' : 'text-red-400';
                          const barColor = pct >= 80 ? 'from-emerald-500 to-emerald-400' : pct >= 60 ? 'from-yellow-500 to-yellow-400' : pct >= 40 ? 'from-orange-500 to-orange-400' : 'from-red-500 to-red-400';
                          return (
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-xs text-slate-400 flex items-center gap-1"><Target className="w-3 h-3" /> Toplam Puan</span>
                                <span className={`text-sm font-bold ${pctColor}`}>{total}/{maxT} <span className="text-xs font-normal">({pct}%)</span></span>
                              </div>
                              <div className="bg-slate-700/50 rounded-full h-2.5 overflow-hidden mb-3">
                                <div className={`h-full bg-gradient-to-r ${barColor} transition-all duration-500`} style={{ width: `${pct}%` }} />
                              </div>
                              <div className="space-y-1.5">
                                {cs.map((c, i) => {
                                  const cPct = c.maxScore > 0 ? Math.round((c.score / c.maxScore) * 100) : 0;
                                  const cColor = cPct >= 80 ? 'text-emerald-400' : cPct >= 60 ? 'text-yellow-400' : cPct >= 40 ? 'text-orange-400' : 'text-red-400';
                                  return (
                                    <div key={i} className="flex items-center justify-between text-xs">
                                      <span className="text-slate-400 truncate max-w-[140px]">{c.criteria}</span>
                                      <span className={`font-semibold ${cColor}`}>{c.score}/{c.maxScore}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Sentiment */}
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-slate-400">Duygu</span>
                          <span className={`px-2 py-1 text-xs rounded-full ${getSentimentColor(analysis.sentiment_overall)}`}>
                            {getSentimentLabel(analysis.sentiment_overall)}
                          </span>
                        </div>

                        {/* Keywords Preview */}
                        {analysis.keywords && analysis.keywords.length > 0 && (
                          <div>
                            <p className="text-xs text-slate-400 mb-1">Anahtar Sözcükler</p>
                            <div className="flex flex-wrap gap-1">
                              {analysis.keywords.slice(0, 3).map((keyword, idx) => (
                                <span key={idx} className="px-2 py-0.5 bg-cyan-500/20 text-cyan-300 text-xs rounded border border-cyan-500/30">{keyword}</span>
                              ))}
                              {analysis.keywords.length > 3 && (
                                <span className="px-2 py-0.5 text-cyan-300 text-xs">+{analysis.keywords.length - 3} daha</span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-2 pt-2">
                      {!analysis ? (
                        <button
                          onClick={() => handleAnalyze(recording.id)}
                          disabled={isAnalyzing}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 hover:from-cyan-500/40 hover:to-blue-500/40 text-cyan-300 border border-cyan-500/50 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm"
                        >
                          {isAnalyzing ? (
                            <>
                              <Loader className="w-4 h-4 animate-spin" />
                              Analiz Ediliyor...
                            </>
                          ) : (
                            <>
                              <Zap className="w-4 h-4" />
                              AI ile Analiz Et
                            </>
                          )}
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => setSelectedAnalysis(analysis)}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500/20 to-pink-500/20 hover:from-purple-500/40 hover:to-pink-500/40 text-purple-300 border border-purple-500/50 rounded-lg transition-all duration-200 font-medium text-sm"
                          >
                            <Eye className="w-4 h-4" />
                            Sonuçları Gör
                          </button>
                          <button
                            onClick={() => handleAnalyze(recording.id)}
                            disabled={isAnalyzing}
                            title="Analizi yeniden çalıştır"
                            className="px-4 py-2 bg-slate-700/50 hover:bg-slate-700 text-slate-300 border border-slate-600 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Sparkles className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Analysis Detail Modal */}
      {selectedAnalysis && (
        <AnalysisDetailModal
          analysis={selectedAnalysis}
          onClose={() => setSelectedAnalysis(null)}
        />
      )}
    </div>
  );
}
