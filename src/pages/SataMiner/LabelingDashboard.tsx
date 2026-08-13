import { useState, useEffect, useCallback } from 'react';
import { BarChart3, TrendingUp, FileText, Calendar, Trash2, ChevronDown, ThumbsUp, ThumbsDown, Minus, AlertCircle, Lightbulb, Tags, Loader2, ArrowUpRight, ArrowDownRight, Brain, PieChart as PieChartIcon, Target, Eye } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabase } from '../../lib/supabase';

interface Report {
  id: string;
  title: string;
  source_type: string;
  source_name: string | null;
  total_records: number;
  labeled_count: number;
  unlabeled_count: number;
  label_distribution: Record<string, number>;
  sentiment_label: string | null;
  sentiment_score: number | null;
  sentiment_distribution: Record<string, number> | null;
  categories: { name: string; count: number; percentage: number }[];
  top_issues: { issue: string; frequency: number; severity: string }[];
  recommendations: string[];
  customer_insights: string[];
  summary: string | null;
  created_at: string;
}

const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#F97316', '#14B8A6', '#6366F1'];

export function LabelingDashboard() {
  const { userProfile } = useAuth();
  const { language } = useLanguage();
  const t = language === 'tr';

  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');

  const fetchReports = useCallback(async () => {
    if (!userProfile?.tenant_id) return;
    setLoading(true);

    let query = supabase
      .from('labeling_analysis_reports')
      .select('*')
      .eq('tenant_id', userProfile.tenant_id)
      .order('created_at', { ascending: false });

    if (dateRange !== 'all') {
      const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90;
      const since = new Date(Date.now() - days * 86400000).toISOString();
      query = query.gte('created_at', since);
    }

    const { data } = await query;
    setReports((data as Report[]) || []);
    setLoading(false);
  }, [userProfile?.tenant_id, dateRange]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const deleteReport = async (id: string) => {
    await supabase.from('labeling_analysis_reports').delete().eq('id', id);
    if (selectedReport?.id === id) setSelectedReport(null);
    fetchReports();
  };

  // Cumulative Stats
  const totalRecords = reports.reduce((s, r) => s + r.total_records, 0);
  const totalLabeled = reports.reduce((s, r) => s + r.labeled_count, 0);
  const totalUnlabeled = reports.reduce((s, r) => s + r.unlabeled_count, 0);
  const avgSentiment = reports.length > 0
    ? Math.round(reports.filter(r => r.sentiment_score != null).reduce((s, r) => s + (r.sentiment_score || 0), 0) / Math.max(reports.filter(r => r.sentiment_score != null).length, 1))
    : 0;

  // Cumulative label distribution
  const cumulativeLabels: Record<string, number> = {};
  reports.forEach(r => {
    if (r.label_distribution) {
      Object.entries(r.label_distribution).forEach(([k, v]) => {
        cumulativeLabels[k] = (cumulativeLabels[k] || 0) + (v as number);
      });
    }
  });
  const labelPieData = Object.entries(cumulativeLabels)
    .sort(([, a], [, b]) => b - a)
    .map(([name, value], i) => ({ name, value, color: CHART_COLORS[i % CHART_COLORS.length] }));

  // Cumulative categories
  const cumulativeCategories: Record<string, number> = {};
  reports.forEach(r => {
    ((r.categories as any[]) || []).forEach((cat: any) => {
      cumulativeCategories[cat.name] = (cumulativeCategories[cat.name] || 0) + (cat.count || 0);
    });
  });
  const categoryBarData = Object.entries(cumulativeCategories)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([name, value]) => ({ name: name.length > 20 ? name.slice(0, 18) + '...' : name, value }));

  // Cumulative issues
  const cumulativeIssues: Record<string, { frequency: number; severity: string }> = {};
  reports.forEach(r => {
    ((r.top_issues as any[]) || []).forEach((iss: any) => {
      if (cumulativeIssues[iss.issue]) {
        cumulativeIssues[iss.issue].frequency += iss.frequency || 1;
      } else {
        cumulativeIssues[iss.issue] = { frequency: iss.frequency || 1, severity: iss.severity };
      }
    });
  });
  const topIssuesList = Object.entries(cumulativeIssues)
    .sort(([, a], [, b]) => b.frequency - a.frequency)
    .slice(0, 8);

  // Sentiment trend line
  const sentimentTrend = reports
    .filter(r => r.sentiment_score != null)
    .slice()
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map(r => ({
      date: new Date(r.created_at).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' }),
      score: r.sentiment_score || 0,
      records: r.total_records,
    }));

  // Records over time
  const recordsTrend = reports
    .slice()
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map(r => ({
      date: new Date(r.created_at).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' }),
      total: r.total_records,
      labeled: r.labeled_count,
    }));

  // Cumulative recommendations
  const allRecommendations: Record<string, number> = {};
  reports.forEach(r => {
    ((r.recommendations as string[]) || []).forEach(rec => {
      const key = rec.length > 80 ? rec.slice(0, 78) + '...' : rec;
      allRecommendations[key] = (allRecommendations[key] || 0) + 1;
    });
  });
  const topRecommendations = Object.entries(allRecommendations)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6);

  const sentimentColor = (score: number) => {
    if (score >= 60) return 'text-emerald-400';
    if (score >= 40) return 'text-amber-400';
    return 'text-red-400';
  };

  const severityBadge = (sev: string) => {
    const l = (sev || '').toLowerCase();
    if (l.includes('yüksek') || l === 'high') return 'bg-red-500/15 text-red-400 border-red-500/30';
    if (l.includes('orta') || l === 'medium') return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <div className="p-2 rounded-xl bg-blue-500/20">
                <BarChart3 className="w-6 h-6 text-blue-400" />
              </div>
              {t ? 'Etiketleme Rapor Paneli' : 'Labeling Dashboard'}
            </h1>
            <p className="text-slate-400 mt-1 text-sm">
              {t ? 'Kümülatif analiz sonuçları ve trendler' : 'Cumulative analysis results and trends'}
            </p>
          </div>
          <div className="flex gap-1 bg-slate-800/80 rounded-xl p-1">
            {(['7d', '30d', '90d', 'all'] as const).map(range => (
              <button key={range} onClick={() => setDateRange(range)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  dateRange === range ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                }`}>
                {range === '7d' ? (t ? '7 Gün' : '7D') :
                 range === '30d' ? (t ? '30 Gün' : '30D') :
                 range === '90d' ? (t ? '90 Gün' : '90D') :
                 (t ? 'Tümü' : 'All')}
              </button>
            ))}
          </div>
        </div>

        {reports.length === 0 ? (
          <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-12 text-center">
            <Brain className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">{t ? 'Henüz rapor yok' : 'No reports yet'}</h3>
            <p className="text-slate-400 text-sm max-w-md mx-auto">
              {t ? 'Veri Etiketleme sayfasında AI Analiz çalıştırdığınızda sonuçlar otomatik olarak burada birikir.' : 'Run AI Analysis on the Data Labeling page and results will accumulate here automatically.'}
            </p>
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-blue-500/15"><FileText className="w-4 h-4 text-blue-400" /></div>
                  <span className="text-xs text-slate-500">{reports.length} {t ? 'analiz' : 'runs'}</span>
                </div>
                <p className="text-2xl font-bold text-white">{totalRecords.toLocaleString()}</p>
                <p className="text-xs text-slate-400 mt-1">{t ? 'Toplam Kayıt' : 'Total Records'}</p>
              </div>

              <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-emerald-500/15"><Tags className="w-4 h-4 text-emerald-400" /></div>
                  {totalRecords > 0 && (
                    <span className="text-xs text-emerald-400 font-medium">{Math.round((totalLabeled / totalRecords) * 100)}%</span>
                  )}
                </div>
                <p className="text-2xl font-bold text-white">{totalLabeled.toLocaleString()}</p>
                <p className="text-xs text-slate-400 mt-1">{t ? 'Etiketlenen' : 'Labeled'}</p>
              </div>

              <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-amber-500/15"><AlertCircle className="w-4 h-4 text-amber-400" /></div>
                </div>
                <p className="text-2xl font-bold text-white">{totalUnlabeled.toLocaleString()}</p>
                <p className="text-xs text-slate-400 mt-1">{t ? 'Etiketlenmemiş' : 'Unlabeled'}</p>
              </div>

              <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-cyan-500/15"><TrendingUp className="w-4 h-4 text-cyan-400" /></div>
                  {avgSentiment >= 50
                    ? <ArrowUpRight className="w-4 h-4 text-emerald-400" />
                    : <ArrowDownRight className="w-4 h-4 text-red-400" />}
                </div>
                <p className={`text-2xl font-bold ${sentimentColor(avgSentiment)}`}>{avgSentiment}</p>
                <p className="text-xs text-slate-400 mt-1">{t ? 'Ort. Duygu Puanı' : 'Avg Sentiment'}</p>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid lg:grid-cols-2 gap-4">
              {/* Sentiment Trend */}
              {sentimentTrend.length > 1 && (
                <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                  <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-cyan-400" />
                    {t ? 'Duygu Puanı Trendi' : 'Sentiment Trend'}
                  </h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={sentimentTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: 12 }} />
                      <Line type="monotone" dataKey="score" stroke="#06b6d4" strokeWidth={2.5} dot={{ fill: '#06b6d4', r: 4 }} name={t ? 'Duygu Puanı' : 'Sentiment'} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Records Over Time */}
              {recordsTrend.length > 1 && (
                <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                  <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-blue-400" />
                    {t ? 'Analiz Edilen Kayıtlar' : 'Analyzed Records'}
                  </h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={recordsTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: 12 }} />
                      <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} name={t ? 'Toplam' : 'Total'} />
                      <Bar dataKey="labeled" fill="#10b981" radius={[4, 4, 0, 0]} name={t ? 'Etiketli' : 'Labeled'} />
                      <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Label Distribution + Categories */}
            <div className="grid lg:grid-cols-2 gap-4">
              {/* Label Pie Chart */}
              {labelPieData.length > 0 && (
                <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                  <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <PieChartIcon className="w-4 h-4 text-violet-400" />
                    {t ? 'Etiket Dağılımı (Kümülatif)' : 'Label Distribution (Cumulative)'}
                  </h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={labelPieData} cx="50%" cy="50%" innerRadius={55} outerRadius={95}
                        dataKey="value" nameKey="name" paddingAngle={2}>
                        {labelPieData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* AI Category Bar Chart */}
              {categoryBarData.length > 0 && (
                <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                  <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <Target className="w-4 h-4 text-orange-400" />
                    {t ? 'AI Kategori Dağılımı' : 'AI Category Distribution'}
                  </h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={categoryBarData} layout="vertical" margin={{ left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: 12 }} />
                      <Bar dataKey="value" fill="#f97316" radius={[0, 4, 4, 0]} name={t ? 'Kayıt' : 'Records'} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Top Issues + Top Recommendations */}
            <div className="grid lg:grid-cols-2 gap-4">
              {/* Top Issues */}
              {topIssuesList.length > 0 && (
                <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                  <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400" />
                    {t ? 'En Sık Sorunlar (Kümülatif)' : 'Top Issues (Cumulative)'}
                  </h3>
                  <div className="space-y-2.5">
                    {topIssuesList.map(([issue, data], i) => (
                      <div key={i} className="flex items-start gap-3 bg-slate-900/50 rounded-xl p-3.5 border border-slate-700/40">
                        <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-slate-700/60 text-white text-xs font-bold flex-shrink-0">{i + 1}</div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-white leading-snug">{issue}</p>
                          <div className="flex items-center gap-3 mt-1.5">
                            <span className="text-xs text-slate-400">{t ? 'Sıklık' : 'Freq'}: <span className="text-white font-medium">{data.frequency}</span></span>
                            <span className={`text-xs px-2 py-0.5 rounded-md border font-medium ${severityBadge(data.severity)}`}>{data.severity}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Top Recommendations */}
              {topRecommendations.length > 0 && (
                <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
                  <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-400" />
                    {t ? 'En Çok Tekrarlayan Öneriler' : 'Most Recurring Recommendations'}
                  </h3>
                  <div className="space-y-2.5">
                    {topRecommendations.map(([rec, count], i) => (
                      <div key={i} className="flex items-start gap-3 bg-gradient-to-br from-amber-500/5 to-orange-500/5 rounded-xl p-3.5 border border-amber-500/15">
                        <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 text-xs font-bold flex-shrink-0">{i + 1}</div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-slate-200 leading-snug">{rec}</p>
                          {count > 1 && <p className="text-xs text-amber-400/70 mt-1">{count}x {t ? 'tekrarlandı' : 'repeated'}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Analysis History */}
            <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50">
              <div className="p-5 border-b border-slate-700/50">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  {t ? 'Analiz Geçmişi' : 'Analysis History'}
                  <span className="px-2 py-0.5 rounded-full text-xs bg-slate-700 text-slate-300">{reports.length}</span>
                </h3>
              </div>
              <div className="divide-y divide-slate-700/50">
                {reports.map(report => (
                  <div key={report.id} className="flex items-center gap-4 px-5 py-4 hover:bg-slate-700/15 transition-colors group">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-medium text-white truncate">{report.title || (t ? 'Adsız Analiz' : 'Unnamed Analysis')}</p>
                        <span className="px-2 py-0.5 rounded text-xs bg-slate-700 text-slate-400 flex-shrink-0">
                          {report.source_type === 'excel' ? 'Excel' : (t ? 'Metin' : 'Text')}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        <span>{new Date(report.created_at).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        <span>{report.total_records} {t ? 'kayıt' : 'records'}</span>
                        {report.sentiment_score != null && (
                          <span className={`flex items-center gap-1 ${sentimentColor(report.sentiment_score)}`}>
                            {report.sentiment_score >= 60 ? <ThumbsUp className="w-3 h-3" /> : report.sentiment_score < 40 ? <ThumbsDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                            {report.sentiment_score}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setSelectedReport(selectedReport?.id === report.id ? null : report)}
                        className="p-1.5 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors">
                        <Eye className="w-4 h-4" />
                      </button>
                      {(userProfile?.role === 'admin' || userProfile?.role === 'superadmin') && (
                        <button onClick={() => deleteReport(report.id)}
                          className="p-1.5 hover:bg-red-900/50 rounded-lg text-slate-400 hover:text-red-400 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Selected Report Detail */}
            {selectedReport && (
              <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-blue-500/30 p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                    <Brain className="w-5 h-5 text-blue-400" />
                    {selectedReport.title}
                  </h3>
                  <button onClick={() => setSelectedReport(null)} className="text-slate-400 hover:text-white text-sm">{t ? 'Kapat' : 'Close'}</button>
                </div>

                {selectedReport.summary && (
                  <div className="bg-slate-900/60 rounded-xl p-4 border border-slate-700/40">
                    <p className="text-sm text-slate-300 leading-relaxed">{selectedReport.summary}</p>
                  </div>
                )}

                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-700/40 text-center">
                    <p className="text-lg font-bold text-white">{selectedReport.total_records}</p>
                    <p className="text-xs text-slate-400">{t ? 'Toplam Kayıt' : 'Total Records'}</p>
                  </div>
                  <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-700/40 text-center">
                    <p className="text-lg font-bold text-emerald-400">{selectedReport.labeled_count}</p>
                    <p className="text-xs text-slate-400">{t ? 'Etiketli' : 'Labeled'}</p>
                  </div>
                  <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-700/40 text-center">
                    <p className={`text-lg font-bold ${sentimentColor(selectedReport.sentiment_score || 50)}`}>{selectedReport.sentiment_score ?? '-'}</p>
                    <p className="text-xs text-slate-400">{selectedReport.sentiment_label || (t ? 'Duygu' : 'Sentiment')}</p>
                  </div>
                </div>

                {((selectedReport.customer_insights as string[]) || []).length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-amber-400" />
                      {t ? 'Müşteri İçgörüleri' : 'Customer Insights'}
                    </h4>
                    <div className="space-y-1.5">
                      {((selectedReport.customer_insights as string[]) || []).map((ins, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 flex-shrink-0" />
                          <p className="text-sm text-slate-300">{ins}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {((selectedReport.recommendations as string[]) || []).length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                      <Target className="w-4 h-4 text-blue-400" />
                      {t ? 'Öneriler' : 'Recommendations'}
                    </h4>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {((selectedReport.recommendations as string[]) || []).map((rec, i) => (
                        <div key={i} className="flex items-start gap-2 bg-blue-500/5 rounded-lg p-3 border border-blue-500/10">
                          <span className="text-xs text-blue-400 font-bold mt-0.5">{i + 1}.</span>
                          <p className="text-sm text-slate-300">{rec}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
