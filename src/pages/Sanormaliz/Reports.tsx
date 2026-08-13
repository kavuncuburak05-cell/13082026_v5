import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, TrendingDown, Calendar, Download, Filter, Loader2, AlertCircle, FileText, Gauge } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface SessionStat {
  id: string;
  title: string;
  source: string;
  error_count: number;
  created_at: string;
  processing_time_ms: number;
  metrics: {
    totalErrors: number;
    vowelHarmonyErrors: number;
    consonantErrors: number;
    punctuationErrors: number;
    capitalizationErrors: number;
    conjunctionErrors: number;
    spellingErrors: number;
  };
}

export default function SanormalizReports() {
  const [sessions, setSessions] = useState<SessionStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [sourceFilter, setSourceFilter] = useState('all');

  useEffect(() => {
    fetchSessions();
  }, [dateRange, sourceFilter]);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      let query = supabase
        .from('normalization_sessions')
        .select('id, title, source, error_count, created_at, processing_time_ms, metrics')
        .order('created_at', { ascending: false });

      if (dateRange !== 'all') {
        const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90;
        const since = new Date();
        since.setDate(since.getDate() - days);
        query = query.gte('created_at', since.toISOString());
      }

      if (sourceFilter !== 'all') {
        query = query.eq('source', sourceFilter);
      }

      const { data } = await query.limit(500);
      setSessions(data || []);
    } catch {} finally {
      setLoading(false);
    }
  };

  const totalSessions = sessions.length;
  const totalErrors = sessions.reduce((s, r) => s + (r.error_count || 0), 0);
  const avgErrors = totalSessions > 0 ? Math.round(totalErrors / totalSessions) : 0;
  const avgProcessingTime = totalSessions > 0
    ? Math.round(sessions.reduce((s, r) => s + (r.processing_time_ms || 0), 0) / totalSessions)
    : 0;

  const errorByCategory = {
    vowelHarmony: sessions.reduce((s, r) => s + (r.metrics?.vowelHarmonyErrors || 0), 0),
    consonant: sessions.reduce((s, r) => s + (r.metrics?.consonantErrors || 0), 0),
    punctuation: sessions.reduce((s, r) => s + (r.metrics?.punctuationErrors || 0), 0),
    capitalization: sessions.reduce((s, r) => s + (r.metrics?.capitalizationErrors || 0), 0),
    conjunction: sessions.reduce((s, r) => s + (r.metrics?.conjunctionErrors || 0), 0),
    spelling: sessions.reduce((s, r) => s + (r.metrics?.spellingErrors || 0), 0),
  };

  const topCategory = Object.entries(errorByCategory).sort((a, b) => b[1] - a[1])[0];

  const categoryNames: Record<string, string> = {
    vowelHarmony: 'Unlu Uyumu',
    consonant: 'Unsuz Degisimi',
    punctuation: 'Noktalama',
    capitalization: 'Buyuk/Kucuk Harf',
    conjunction: 'Baglac',
    spelling: 'Yazim',
  };

  const sourceStats = sessions.reduce((acc, s) => {
    const src = s.source || 'bilinmiyor';
    if (!acc[src]) acc[src] = { count: 0, errors: 0 };
    acc[src].count++;
    acc[src].errors += s.error_count || 0;
    return acc;
  }, {} as Record<string, { count: number; errors: number }>);

  const weeklyTrend = (() => {
    const weeks: Record<string, { count: number; errors: number }> = {};
    sessions.forEach(s => {
      const d = new Date(s.created_at);
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - d.getDay());
      const key = weekStart.toISOString().slice(0, 10);
      if (!weeks[key]) weeks[key] = { count: 0, errors: 0 };
      weeks[key].count++;
      weeks[key].errors += s.error_count || 0;
    });
    return Object.entries(weeks).sort((a, b) => a[0].localeCompare(b[0])).slice(-8);
  })();

  const exportReport = () => {
    const lines = [
      'Sanormaliz Performans Raporu',
      `Tarih: ${new Date().toLocaleDateString('tr-TR')}`,
      `Donem: ${dateRange === 'all' ? 'Tum zamanlar' : `Son ${dateRange.replace('d', ' gun')}`}`,
      '',
      `Toplam Analiz: ${totalSessions}`,
      `Toplam Hata: ${totalErrors}`,
      `Ortalama Hata/Analiz: ${avgErrors}`,
      `Ortalama Islem Suresi: ${avgProcessingTime}ms`,
      '',
      'Kategori Bazli Hatalar:',
      ...Object.entries(errorByCategory).map(([k, v]) => `  ${categoryNames[k]}: ${v}`),
      '',
      'Kaynak Bazli Istatistikler:',
      ...Object.entries(sourceStats).map(([k, v]) => `  ${k}: ${v.count} analiz, ${v.errors} hata (ort: ${Math.round(v.errors / v.count)})`),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `normalizasyon_rapor_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Performans Raporlari</h1>
          <p className="text-slate-500 text-sm mt-1">Hata trendleri, kaynak bazli kalite ve kategori analizleri</p>
        </div>
        <button
          onClick={exportReport}
          className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors border border-slate-200"
        >
          <Download className="w-4 h-4" />
          Rapor Indir
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
          {(['7d', '30d', '90d', 'all'] as const).map((range) => (
            <button
              key={range}
              onClick={() => setDateRange(range)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                dateRange === range ? 'bg-sky-100 text-sky-700' : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              {range === '7d' ? '7 Gun' : range === '30d' ? '30 Gun' : range === '90d' ? '90 Gun' : 'Tumu'}
            </button>
          ))}
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-600 focus:outline-none"
        >
          <option value="all">Tum Kaynaklar</option>
          <option value="manual">Manuel</option>
          <option value="vapi">VAPI</option>
          <option value="whisper">Whisper</option>
          <option value="batch">Toplu</option>
          <option value="api">API</option>
        </select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-xl bg-sky-50 flex items-center justify-center">
              <FileText className="w-4 h-4 text-sky-500" />
            </div>
            <span className="text-xs font-medium text-slate-500">Toplam Analiz</span>
          </div>
          <p className="text-2xl font-bold text-slate-800">{totalSessions}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-xl bg-red-50 flex items-center justify-center">
              <AlertCircle className="w-4 h-4 text-red-500" />
            </div>
            <span className="text-xs font-medium text-slate-500">Toplam Hata</span>
          </div>
          <p className="text-2xl font-bold text-slate-800">{totalErrors}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center">
              <TrendingDown className="w-4 h-4 text-amber-500" />
            </div>
            <span className="text-xs font-medium text-slate-500">Ort. Hata/Analiz</span>
          </div>
          <p className="text-2xl font-bold text-slate-800">{avgErrors}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center">
              <Gauge className="w-4 h-4 text-emerald-500" />
            </div>
            <span className="text-xs font-medium text-slate-500">Ort. Islem Suresi</span>
          </div>
          <p className="text-2xl font-bold text-slate-800">{avgProcessingTime}ms</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Category Distribution */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-500" />
            Kategori Bazli Hatalar
          </h3>
          <div className="space-y-3">
            {Object.entries(errorByCategory)
              .sort((a, b) => b[1] - a[1])
              .map(([key, val]) => {
                const max = Math.max(...Object.values(errorByCategory), 1);
                const pct = (val / max) * 100;
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-slate-600">{categoryNames[key]}</span>
                      <span className="text-xs font-bold text-slate-800">{val}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-sky-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
          </div>
          {topCategory && (
            <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100">
              En sik yapilan hata: <span className="font-semibold text-slate-700">{categoryNames[topCategory[0]]}</span> ({topCategory[1]} adet)
            </p>
          )}
        </div>

        {/* Source Quality */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            Kaynak Bazli Kalite
          </h3>
          {Object.entries(sourceStats).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(sourceStats)
                .sort((a, b) => (b[1].errors / b[1].count) - (a[1].errors / a[1].count))
                .map(([src, stat]) => {
                  const avgErr = Math.round(stat.errors / stat.count);
                  const score = Math.max(0, 100 - avgErr * 10);
                  return (
                    <div key={src} className="flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-800 capitalize">{src}</p>
                        <p className="text-xs text-slate-400">{stat.count} analiz, ort. {avgErr} hata</p>
                      </div>
                      <div className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        score >= 70 ? 'bg-emerald-50 text-emerald-700' :
                        score >= 40 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'
                      }`}>
                        {score}
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <p className="text-xs text-slate-400 text-center py-8">Veri bulunamadi</p>
          )}
        </div>
      </div>

      {/* Weekly Trend */}
      {weeklyTrend.length > 0 && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-sky-500" />
            Haftalik Trend
          </h3>
          <div className="flex items-end gap-2 h-32">
            {weeklyTrend.map(([week, data]) => {
              const maxErrors = Math.max(...weeklyTrend.map(w => w[1].errors), 1);
              const height = (data.errors / maxErrors) * 100;
              return (
                <div key={week} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-slate-600">{data.errors}</span>
                  <div className="w-full bg-slate-100 rounded-t-lg relative" style={{ height: '100px' }}>
                    <div
                      className="absolute bottom-0 w-full bg-sky-400 rounded-t-lg transition-all"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(week).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
