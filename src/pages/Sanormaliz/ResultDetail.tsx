import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, CheckCircle2, AlertTriangle, Clock, FileText, ArrowRight, Download } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Correction {
  original: string;
  corrected: string;
  position: number;
  rule: string;
  category: string;
}

interface SessionData {
  id: string;
  title: string;
  input_text: string;
  output_text: string;
  source: string;
  status: string;
  error_count: number;
  corrections: Correction[];
  metrics: Record<string, number>;
  processing_time_ms: number;
  created_at: string;
}

export default function SanormalizResultDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (id) loadSession();
  }, [id]);

  const loadSession = async () => {
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession) return;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authSession.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'getSession', sessionId: id }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error);
      setSession(data);
    } catch (err) {
      console.error('Error loading session:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (session?.output_text) {
      navigator.clipboard.writeText(session.output_text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExport = () => {
    if (!session) return;
    const content = `# Sanormaliz Raporu
## ${session.title}
Tarih: ${new Date(session.created_at).toLocaleDateString('tr-TR')}
Kaynak: ${session.source}
Toplam Hata: ${session.error_count}
Islem Suresi: ${session.processing_time_ms}ms

## Orijinal Metin
${session.input_text}

## Duzeltilmis Metin
${session.output_text}

## Duzeltmeler
${(session.corrections || []).map((c, i) => `${i + 1}. "${c.original}" -> "${c.corrected}" (${c.rule})`).join('\n')}
`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sanormaliz-${session.id.substring(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const categoryLabels: Record<string, { label: string; color: string; bg: string }> = {
    vowel_harmony: { label: 'Unlu Uyumu', color: 'text-rose-700', bg: 'bg-rose-50 border-rose-100' },
    consonant_mutation: { label: 'Unsuz Degisimi', color: 'text-orange-700', bg: 'bg-orange-50 border-orange-100' },
    spelling: { label: 'Yazim', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-100' },
    punctuation: { label: 'Noktalama', color: 'text-sky-700', bg: 'bg-sky-50 border-sky-100' },
    capitalization: { label: 'Buyuk/Kucuk Harf', color: 'text-cyan-700', bg: 'bg-cyan-50 border-cyan-100' },
    conjunction: { label: 'Baglac', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100' },
    suffix: { label: 'Ek Hatasi', color: 'text-teal-700', bg: 'bg-teal-50 border-teal-100' },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-sky-600 border-t-transparent" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-500">Oturum bulunamadi</p>
        <button onClick={() => navigate('/sanormaliz/results')} className="mt-3 text-sky-600 text-sm font-medium">
          Geri Don
        </button>
      </div>
    );
  }

  const corrections = session.corrections || [];
  const metrics = session.metrics || {};

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/sanormaliz/results')}
            className="p-2.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-800">{session.title || 'Adsiz'}</h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs text-slate-400">
                {new Date(session.created_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="text-xs px-2.5 py-0.5 bg-slate-100 text-slate-500 rounded-full font-medium">{session.source}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-4 py-2.5 text-sm text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl transition-all hover:shadow-sm font-medium"
          >
            <Download className="w-4 h-4" />
            Indir
          </button>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-4 py-2.5 text-sm text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl transition-all hover:shadow-sm font-medium"
          >
            {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Kopyalandi' : 'Kopyala'}
          </button>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 flex items-center gap-4 shadow-sm">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${session.error_count > 0 ? 'bg-amber-50' : 'bg-emerald-50'}`}>
            <AlertTriangle className={`w-5 h-5 ${session.error_count > 0 ? 'text-amber-600' : 'text-emerald-600'}`} />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{session.error_count}</p>
            <p className="text-xs text-slate-500">Bulunan Hata</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 flex items-center gap-4 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-sky-50 flex items-center justify-center">
            <Clock className="w-5 h-5 text-sky-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{session.processing_time_ms}ms</p>
            <p className="text-xs text-slate-500">Islem Suresi</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 flex items-center gap-4 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-cyan-50 flex items-center justify-center">
            <FileText className="w-5 h-5 text-cyan-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{session.input_text?.split(/\s+/).length || 0}</p>
            <p className="text-xs text-slate-500">Kelime Sayisi</p>
          </div>
        </div>
      </div>

      {/* Text Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-600 mb-3 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-400" />
            Orijinal Metin
          </h3>
          <div className="bg-red-50/50 border border-red-100 rounded-xl p-4 max-h-[280px] overflow-y-auto">
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{session.input_text}</p>
          </div>
        </div>
        <div className="bg-white border border-emerald-200/60 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-600 mb-3 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400" />
            Duzeltilmis Metin
          </h3>
          <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 max-h-[280px] overflow-y-auto">
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap font-medium">{session.output_text}</p>
          </div>
        </div>
      </div>

      {/* Error Categories */}
      {Object.keys(metrics).length > 0 && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 mb-4">Hata Dagilimi</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {Object.entries(metrics)
              .filter(([key, val]) => key !== 'totalErrors' && val > 0)
              .map(([key, val]) => {
                const catKey = key.replace('Errors', '');
                const cat = categoryLabels[catKey] || { label: catKey, color: 'text-slate-700', bg: 'bg-slate-50 border-slate-100' };
                return (
                  <div key={key} className={`px-4 py-3 rounded-xl border ${cat.bg}`}>
                    <p className={`text-xl font-bold ${cat.color}`}>{val}</p>
                    <p className={`text-xs mt-0.5 ${cat.color} opacity-70`}>{cat.label}</p>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Corrections Detail */}
      {corrections.length > 0 && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 mb-4">
            Yapilan Duzeltmeler ({corrections.length})
          </h3>
          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
            {corrections.map((c, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5 bg-slate-50 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors">
                <span className="text-xs text-slate-400 font-mono w-6 text-right">{i + 1}</span>
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <span className="text-sm text-red-500 line-through font-mono truncate">{c.original}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  <span className="text-sm text-emerald-600 font-semibold font-mono truncate">{c.corrected}</span>
                </div>
                <span className={`text-[11px] px-2.5 py-1 rounded-full border font-medium flex-shrink-0 ${categoryLabels[c.category]?.bg || 'bg-slate-50 border-slate-100'} ${categoryLabels[c.category]?.color || 'text-slate-600'}`}>
                  {categoryLabels[c.category]?.label || c.category}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
