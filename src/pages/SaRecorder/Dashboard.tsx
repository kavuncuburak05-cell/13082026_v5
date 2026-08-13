import { useState, useEffect, useCallback } from 'react';
import { BarChart3, TrendingUp, Clock, Users, Video, CheckCircle, AlertTriangle, Zap } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface Recording {
  id: string;
  title: string;
  duration_seconds: number;
  status: string;
  created_at: string;
  user_id: string;
}

interface Assignment {
  id: string;
  title: string;
  status: string;
  due_date: string | null;
  created_at: string;
}

interface AIAnalysis {
  id: string;
  recording_id: string;
  risk_score: number;
  sentiment_overall: string;
  keywords: string[] | null;
  created_at: string;
}

interface DashboardStats {
  totalRecordings: number;
  totalDuration: number;
  completedAssignments: number;
  pendingAssignments: number;
  avgRiskScore: number;
  analyzedCount: number;
}

interface MonthlyStat {
  month: string;
  count: number;
}

export default function SaRecorderDashboard() {
  const { userProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({
    totalRecordings: 0,
    totalDuration: 0,
    completedAssignments: 0,
    pendingAssignments: 0,
    avgRiskScore: 0,
    analyzedCount: 0,
  });
  const [monthlySeries, setMonthlySeries] = useState<MonthlyStat[]>([]);
  const [recentRecordings, setRecentRecordings] = useState<Recording[]>([]);
  const [topKeywords, setTopKeywords] = useState<Array<{ word: string; count: number }>>([]);
  const [sentimentBreakdown, setSentimentBreakdown] = useState<Record<string, number>>({});

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);

      if (!userProfile?.tenant_id) {
        setLoading(false);
        return;
      }

      const [recordingsRes, assignmentsRes, analysesRes] = await Promise.all([
        supabase
          .from('screen_recordings')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false }),
        supabase
          .from('recording_assignments')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('recording_ai_analyses')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id),
      ]);

      const recordings: Recording[] = recordingsRes.data || [];
      const assignments: Assignment[] = assignmentsRes.data || [];
      const analyses: AIAnalysis[] = analysesRes.data || [];

      const totalDuration = recordings.reduce((sum, r) => sum + (r.duration_seconds || 0), 0);
      const completedAssignments = assignments.filter(a => a.status === 'completed').length;
      const pendingAssignments = assignments.filter(a => a.status === 'pending' || a.status === 'in_progress').length;
      const avgRisk = analyses.length > 0
        ? analyses.reduce((sum, a) => sum + (a.risk_score || 0), 0) / analyses.length
        : 0;

      setStats({
        totalRecordings: recordings.length,
        totalDuration,
        completedAssignments,
        pendingAssignments,
        avgRiskScore: Number(avgRisk.toFixed(1)),
        analyzedCount: analyses.length,
      });

      setRecentRecordings(recordings.slice(0, 6));

      // Monthly recording trend (last 6 months)
      const monthlyData: Record<string, number> = {};
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = date.toLocaleDateString('tr-TR', { year: 'numeric', month: 'short' }).replace('.', '');
        monthlyData[key] = 0;
      }
      recordings.forEach(r => {
        const date = new Date(r.created_at);
        const key = date.toLocaleDateString('tr-TR', { year: 'numeric', month: 'short' }).replace('.', '');
        if (monthlyData[key] !== undefined) {
          monthlyData[key] += 1;
        }
      });
      setMonthlySeries(Object.entries(monthlyData).map(([month, count]) => ({ month, count })));

      // Keywords from analyses
      if (analyses.length > 0) {
        const keywordFreq: Record<string, number> = {};
        analyses.forEach(a => {
          if (Array.isArray(a.keywords)) {
            a.keywords.forEach((kw: string) => {
              keywordFreq[kw] = (keywordFreq[kw] || 0) + 1;
            });
          }
        });
        const sortedKeywords = Object.entries(keywordFreq)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 15)
          .map(([word, count]) => ({ word, count }));
        setTopKeywords(sortedKeywords);
      }

      // Sentiment breakdown
      if (analyses.length > 0) {
        const sentiments: Record<string, number> = {};
        analyses.forEach(a => {
          const s = a.sentiment_overall || 'bilinmiyor';
          sentiments[s] = (sentiments[s] || 0) + 1;
        });
        setSentimentBreakdown(sentiments);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hrs > 0) return `${hrs}s ${mins}dk`;
    return `${mins}dk`;
  };

  const KPICard = ({ title, value, icon: Icon, color, bgColor }: { title: string; value: string | number; icon: any; color: string; bgColor: string }) => (
    <div className={`bg-gradient-to-br ${bgColor} rounded-2xl p-6 border border-slate-200 shadow-lg hover:shadow-xl transition-shadow duration-300`}>
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 bg-gradient-to-br ${color} rounded-xl flex items-center justify-center`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
      <div className="text-4xl font-bold text-slate-900 mb-1">{value}</div>
      <div className="text-sm text-slate-600">{title}</div>
    </div>
  );

  if (loading) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  const maxCount = Math.max(...monthlySeries.map(m => m.count), 1);

  return (
    <div className="p-8 max-w-7xl mx-auto bg-gradient-to-br from-slate-50 to-slate-100 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent mb-2">
          SaRecorder Genel Bakis
        </h1>
        <p className="text-slate-600">
          Ekran kayitlarinizin ozeti, gorev durumlari ve AI analiz istatistikleri
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <KPICard
          title="Toplam Kayit"
          value={stats.totalRecordings}
          icon={Video}
          color="from-blue-600 to-cyan-500"
          bgColor="from-blue-50 to-cyan-50"
        />
        <KPICard
          title="Toplam Sure"
          value={formatDuration(stats.totalDuration)}
          icon={Clock}
          color="from-emerald-600 to-teal-500"
          bgColor="from-emerald-50 to-teal-50"
        />
        <KPICard
          title="Tamamlanan Gorevler"
          value={stats.completedAssignments}
          icon={CheckCircle}
          color="from-green-600 to-emerald-500"
          bgColor="from-green-50 to-emerald-50"
        />
        <KPICard
          title="Bekleyen Gorevler"
          value={stats.pendingAssignments}
          icon={AlertTriangle}
          color="from-amber-600 to-orange-500"
          bgColor="from-amber-50 to-orange-50"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-8">
          {/* Monthly Recording Trend */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900">Aylik Kayit Trendi</h2>
              <p className="text-sm text-slate-600 mt-1">Son 6 ayda yapilan ekran kayitlari</p>
            </div>

            {monthlySeries.every(m => m.count === 0) ? (
              <div className="h-48 flex items-center justify-center text-slate-500">
                Henuz veri yok
              </div>
            ) : (
              <div className="flex items-end gap-3 h-64 pb-4">
                {monthlySeries.map((stat, index) => (
                  <div key={index} className="flex-1 flex flex-col items-center gap-2">
                    <div className="text-xs font-semibold text-slate-700 mb-1">{stat.count}</div>
                    <div className="w-full bg-slate-100 rounded-t-lg overflow-hidden relative" style={{ height: '200px' }}>
                      <div
                        className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-blue-600 to-cyan-400 rounded-t-lg transition-all duration-500"
                        style={{ height: `${(stat.count / maxCount) * 100}%`, minHeight: stat.count > 0 ? '8px' : '0' }}
                      />
                    </div>
                    <span className="text-xs font-medium text-slate-600">{stat.month}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Recordings */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900">Son Kayitlar</h2>
              <p className="text-sm text-slate-600 mt-1">En son eklenen ekran kayitlari</p>
            </div>

            {recentRecordings.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                Henuz kayit yok
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {recentRecordings.map((recording) => (
                  <div key={recording.id} className="p-5 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                          <Video className="w-5 h-5 text-blue-600" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">{recording.title || 'Isimsiz Kayit'}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {new Date(recording.created_at).toLocaleDateString('tr-TR')} - {formatDuration(recording.duration_seconds || 0)}
                          </p>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        recording.status === 'completed' ? 'bg-emerald-100 text-emerald-700' :
                        recording.status === 'processing' ? 'bg-amber-100 text-amber-700' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {recording.status === 'completed' ? 'Tamamlandi' :
                         recording.status === 'processing' ? 'Isleniyor' :
                         recording.status === 'recording' ? 'Kayit Aliniyor' : recording.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-8">
          {/* AI Analysis Summary */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
            <div className="mb-6">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                <h2 className="text-xl font-bold text-slate-900">AI Analiz Ozeti</h2>
              </div>
              <p className="text-sm text-slate-600 mt-1">{stats.analyzedCount} kayit analiz edildi</p>
            </div>

            {stats.analyzedCount === 0 ? (
              <div className="h-32 flex items-center justify-center text-slate-500 text-sm">
                Henuz analiz edilmis kayit yok
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <span className="text-sm font-medium text-slate-700">Ortalama Kalite Skoru</span>
                  <span className={`text-lg font-bold ${
                    stats.avgRiskScore >= 70 ? 'text-emerald-600' :
                    stats.avgRiskScore >= 40 ? 'text-amber-600' : 'text-red-600'
                  }`}>
                    %{stats.avgRiskScore}
                  </span>
                </div>

                {/* Sentiment Breakdown */}
                {Object.keys(sentimentBreakdown).length > 0 && (
                  <div className="space-y-2">
                    <span className="text-sm font-medium text-slate-700">Duygu Dagilimi</span>
                    {Object.entries(sentimentBreakdown).map(([sentiment, count]) => (
                      <div key={sentiment} className="flex items-center justify-between text-sm">
                        <span className="capitalize text-slate-600">
                          {sentiment === 'positive' ? 'Pozitif' :
                           sentiment === 'negative' ? 'Negatif' :
                           sentiment === 'neutral' ? 'Notr' : sentiment}
                        </span>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                sentiment === 'positive' ? 'bg-emerald-500' :
                                sentiment === 'negative' ? 'bg-red-500' : 'bg-slate-400'
                              }`}
                              style={{ width: `${(count / stats.analyzedCount) * 100}%` }}
                            />
                          </div>
                          <span className="font-medium text-slate-700 w-6 text-right">{count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Top Keywords */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900">Onemli Terimler</h2>
              <p className="text-sm text-slate-600 mt-1">En sik gecen anahtar sozcukler</p>
            </div>

            {topKeywords.length === 0 ? (
              <div className="h-32 flex items-center justify-center text-slate-500 text-sm">
                Henuz veri yok
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {topKeywords.map((keyword, index) => (
                  <div
                    key={index}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200 rounded-full"
                  >
                    <span className="text-xs font-medium text-slate-800">{keyword.word}</span>
                    <span className="text-xs font-bold text-blue-600 bg-white px-1.5 py-0.5 rounded-full">
                      {keyword.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Stats */}
          <div className="bg-gradient-to-br from-blue-600 to-cyan-600 rounded-2xl shadow-lg p-6 text-white">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold">Hizli Istatistikler</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="opacity-90">Toplam Kayit:</span>
                <span className="font-semibold">{stats.totalRecordings}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-90">Toplam Sure:</span>
                <span className="font-semibold">{formatDuration(stats.totalDuration)}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-90">AI Analiz Orani:</span>
                <span className="font-semibold">
                  {stats.totalRecordings > 0 ? Math.round((stats.analyzedCount / stats.totalRecordings) * 100) : 0}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-90">Gorev Tamamlama:</span>
                <span className="font-semibold">
                  {(stats.completedAssignments + stats.pendingAssignments) > 0
                    ? Math.round((stats.completedAssignments / (stats.completedAssignments + stats.pendingAssignments)) * 100)
                    : 0}%
                </span>
              </div>
              <div className="h-px bg-white/20 my-2"></div>
              <div className="pt-2 text-xs opacity-75">
                Son guncelleme: {new Date().toLocaleDateString('tr-TR')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
