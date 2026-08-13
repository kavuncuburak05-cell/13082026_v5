import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Trash2, Search, AlertTriangle, CheckCircle2, Clock, Languages, Zap } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface Session {
  id: string;
  title: string;
  source: string;
  status: string;
  error_count: number;
  processing_time_ms: number;
  created_at: string;
  input_text: string;
  output_text: string;
}

export default function SanormalizResults() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 15;

  useEffect(() => {
    if (user) loadSessions();
  }, [user, page]);

  const loadSessions = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'getSessions', page, limit }),
      });

      const data = await response.json();
      setSessions(data.sessions || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Error loading sessions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Bu analizi silmek istediginize emin misiniz?')) return;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
      await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'deleteSession', sessionId: id }),
      });

      setSessions((prev) => prev.filter((s) => s.id !== id));
      setTotal((prev) => prev - 1);
    } catch (err) {
      console.error('Error deleting session:', err);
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

  const filtered = search
    ? sessions.filter((s) =>
        s.title?.toLowerCase().includes(search.toLowerCase()) ||
        s.input_text?.toLowerCase().includes(search.toLowerCase())
      )
    : sessions;

  const totalPages = Math.ceil(total / limit);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-sky-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Analiz Sonuclari</h1>
          <p className="text-slate-500 text-sm mt-1">{total} analiz kaydi</p>
        </div>
        <button
          onClick={() => navigate('/sanormaliz/analyze')}
          className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-medium transition-all text-sm shadow-sm hover:shadow-md"
        >
          <Zap className="w-4 h-4" />
          Yeni Analiz
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Analiz basliginda ara..."
          className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200/80 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 shadow-sm transition-all"
        />
      </div>

      {/* Results List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-14 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center mx-auto mb-4">
            <Languages className="w-7 h-7 text-slate-300" />
          </div>
          <p className="text-slate-600 font-medium text-sm">Henuz analiz sonucu yok</p>
          <p className="text-slate-400 text-xs mt-1">Yeni bir analiz baslatarak sonuclari burada gorebilirsiniz</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((session) => (
            <div
              key={session.id}
              onClick={() => navigate(`/sanormaliz/results/${session.id}`)}
              className="bg-white border border-slate-200/80 rounded-2xl p-5 hover:border-sky-200 hover:shadow-md cursor-pointer transition-all group"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <h3 className="text-sm font-semibold text-slate-800 truncate">{session.title || 'Adsiz'}</h3>
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">
                      {sourceLabels[session.source] || session.source}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate max-w-lg leading-relaxed">
                    {session.input_text?.substring(0, 120)}...
                  </p>
                </div>
                <div className="flex items-center gap-5 ml-6">
                  <div className="flex items-center gap-1.5">
                    {session.error_count > 0 ? (
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    )}
                    <span className={`text-sm font-semibold ${session.error_count > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {session.error_count}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-xs text-slate-500 font-medium">{session.processing_time_ms}ms</span>
                  </div>
                  <span className="text-xs text-slate-400 min-w-[70px] text-right">
                    {new Date(session.created_at).toLocaleDateString('tr-TR')}
                  </span>
                  <button
                    onClick={(e) => handleDelete(session.id, e)}
                    className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 text-sm text-slate-600 bg-white border border-slate-200 rounded-xl disabled:opacity-40 hover:bg-slate-50 transition-colors font-medium"
          >
            Onceki
          </button>
          <span className="text-sm text-slate-500 font-medium">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-4 py-2 text-sm text-slate-600 bg-white border border-slate-200 rounded-xl disabled:opacity-40 hover:bg-slate-50 transition-colors font-medium"
          >
            Sonraki
          </button>
        </div>
      )}
    </div>
  );
}
