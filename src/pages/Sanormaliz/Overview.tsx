import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Languages, FileText, CheckCircle2, AlertTriangle, Clock, Zap, ArrowRight, BarChart3, BookOpen, Settings2, TrendingUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface Stats {
  totalSessions: number;
  totalErrors: number;
  avgProcessingTime: number;
  completedToday: number;
}

export default function SanormalizOverview() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats>({ totalSessions: 0, totalErrors: 0, avgProcessingTime: 0, completedToday: 0 });
  const [recentSessions, setRecentSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const loadData = async () => {
    try {
      const { data: sessions } = await supabase
        .from('normalization_sessions')
        .select('id, title, status, error_count, processing_time_ms, created_at, source')
        .order('created_at', { ascending: false })
        .limit(5);

      setRecentSessions(sessions || []);

      const { count: totalCount } = await supabase
        .from('normalization_sessions')
        .select('*', { count: 'exact', head: true });

      const { data: allSessions } = await supabase
        .from('normalization_sessions')
        .select('error_count, processing_time_ms, created_at')
        .eq('status', 'completed');

      const today = new Date().toISOString().split('T')[0];
      const todaySessions = (allSessions || []).filter(s => s.created_at?.startsWith(today));
      const totalErrors = (allSessions || []).reduce((sum, s) => sum + (s.error_count || 0), 0);
      const avgTime = allSessions?.length
        ? Math.round((allSessions || []).reduce((sum, s) => sum + (s.processing_time_ms || 0), 0) / allSessions.length)
        : 0;

      setStats({
        totalSessions: totalCount || 0,
        totalErrors,
        avgProcessingTime: avgTime,
        completedToday: todaySessions.length,
      });
    } catch (err) {
      console.error('Error loading stats:', err);
    } finally {
      setLoading(false);
    }
  };

  const sourceLabels: Record<string, string> = {
    manual: 'Manuel',
    vapi: 'VAPI',
    whisper: 'Whisper',
    google_stt: 'Google STT',
    azure_stt: 'Azure STT',
    api: 'API',
    other: 'Diger',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-sky-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Sanormaliz</h1>
          <p className="text-slate-500 text-sm mt-1">
            Turkce STT metinlerini analiz edin, hatalari bulun ve otomatik duzeltme yapin
          </p>
        </div>
        <button
          onClick={() => navigate('/sanormaliz/analyze')}
          className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-medium transition-all text-sm shadow-sm hover:shadow-md"
        >
          <Zap className="w-4 h-4" />
          Yeni Analiz
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center">
              <FileText className="w-5 h-5 text-sky-600" />
            </div>
            <TrendingUp className="w-4 h-4 text-slate-300" />
          </div>
          <p className="text-2xl font-bold text-slate-800">{stats.totalSessions.toLocaleString('tr-TR')}</p>
          <p className="text-sm text-slate-500 mt-0.5">Toplam Analiz</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
            </div>
            <TrendingUp className="w-4 h-4 text-slate-300" />
          </div>
          <p className="text-2xl font-bold text-slate-800">{stats.totalErrors.toLocaleString('tr-TR')}</p>
          <p className="text-sm text-slate-500 mt-0.5">Bulunan Hatalar</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
              <Clock className="w-5 h-5 text-emerald-600" />
            </div>
            <TrendingUp className="w-4 h-4 text-slate-300" />
          </div>
          <p className="text-2xl font-bold text-slate-800">{stats.avgProcessingTime}</p>
          <p className="text-sm text-slate-500 mt-0.5">Ort. Sure (ms)</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-cyan-600" />
            </div>
            <TrendingUp className="w-4 h-4 text-slate-300" />
          </div>
          <p className="text-2xl font-bold text-slate-800">{stats.completedToday}</p>
          <p className="text-sm text-slate-500 mt-0.5">Bugun Tamamlanan</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-semibold text-slate-700 mb-4">Hizli Islemler</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => navigate('/sanormaliz/analyze')}
            className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md hover:border-sky-200 transition-all text-left group"
          >
            <div className="w-10 h-10 rounded-xl bg-sky-50 group-hover:bg-sky-100 flex items-center justify-center mb-3 transition-colors">
              <Zap className="w-5 h-5 text-sky-600" />
            </div>
            <p className="text-sm font-semibold text-slate-800">Yeni Analiz</p>
            <p className="text-xs text-slate-500 mt-1">Metin yukleyerek analiz baslat</p>
            <ArrowRight className="w-4 h-4 text-slate-300 mt-3 group-hover:translate-x-1 group-hover:text-sky-500 transition-all" />
          </button>

          <button
            onClick={() => navigate('/sanormaliz/results')}
            className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md hover:border-emerald-200 transition-all text-left group"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 group-hover:bg-emerald-100 flex items-center justify-center mb-3 transition-colors">
              <BarChart3 className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-sm font-semibold text-slate-800">Gecmis Sonuclar</p>
            <p className="text-xs text-slate-500 mt-1">Onceki analizleri goruntule</p>
            <ArrowRight className="w-4 h-4 text-slate-300 mt-3 group-hover:translate-x-1 group-hover:text-emerald-500 transition-all" />
          </button>

          <button
            onClick={() => navigate('/sanormaliz/dictionary')}
            className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md hover:border-amber-200 transition-all text-left group"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-50 group-hover:bg-amber-100 flex items-center justify-center mb-3 transition-colors">
              <BookOpen className="w-5 h-5 text-amber-600" />
            </div>
            <p className="text-sm font-semibold text-slate-800">Sozluk</p>
            <p className="text-xs text-slate-500 mt-1">Ozel kelime sozlugunu yonet</p>
            <ArrowRight className="w-4 h-4 text-slate-300 mt-3 group-hover:translate-x-1 group-hover:text-amber-500 transition-all" />
          </button>

          <button
            onClick={() => navigate('/sanormaliz/rules')}
            className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md hover:border-cyan-200 transition-all text-left group"
          >
            <div className="w-10 h-10 rounded-xl bg-cyan-50 group-hover:bg-cyan-100 flex items-center justify-center mb-3 transition-colors">
              <Settings2 className="w-5 h-5 text-cyan-600" />
            </div>
            <p className="text-sm font-semibold text-slate-800">Kurallar</p>
            <p className="text-xs text-slate-500 mt-1">Normalizasyon kurallarini duzenle</p>
            <ArrowRight className="w-4 h-4 text-slate-300 mt-3 group-hover:translate-x-1 group-hover:text-cyan-500 transition-all" />
          </button>
        </div>
      </div>

      {/* Recent Sessions */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-700">Son Analizler</h2>
          {recentSessions.length > 0 && (
            <button
              onClick={() => navigate('/sanormaliz/results')}
              className="text-xs text-sky-600 hover:text-sky-700 font-medium transition-colors"
            >
              Tumunu Gor
            </button>
          )}
        </div>
        {recentSessions.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center mx-auto mb-4">
              <Languages className="w-7 h-7 text-slate-300" />
            </div>
            <p className="text-slate-600 font-medium text-sm">Henuz analiz yapilmadi</p>
            <p className="text-slate-400 text-xs mt-1">Ilk analizinizi baslatin ve sonuclari burada gorun</p>
            <button
              onClick={() => navigate('/sanormaliz/analyze')}
              className="mt-4 px-4 py-2 bg-sky-50 text-sky-600 hover:bg-sky-100 rounded-lg text-sm font-medium transition-colors"
            >
              Analiz Baslat
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Baslik</th>
                    <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Kaynak</th>
                    <th className="text-center text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Hatalar</th>
                    <th className="text-center text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Sure</th>
                    <th className="text-right text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Tarih</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSessions.map((session, idx) => (
                    <tr
                      key={session.id}
                      onClick={() => navigate(`/sanormaliz/results/${session.id}`)}
                      className={`hover:bg-sky-50/50 cursor-pointer transition-colors ${idx < recentSessions.length - 1 ? 'border-b border-slate-50' : ''}`}
                    >
                      <td className="px-5 py-3.5">
                        <p className="text-sm font-medium text-slate-700 truncate max-w-[200px]">{session.title || 'Adsiz'}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-medium">
                          {sourceLabels[session.source] || session.source}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          session.error_count > 0
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {session.error_count || 0}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className="text-xs text-slate-500">{session.processing_time_ms || 0}ms</span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="text-xs text-slate-400">
                          {new Date(session.created_at).toLocaleDateString('tr-TR')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
