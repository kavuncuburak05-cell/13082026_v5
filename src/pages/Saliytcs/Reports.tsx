import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import * as XLSX from 'xlsx';
import {
  Download, Loader2, FileSpreadsheet, FileJson, FileText,
  Filter, Calendar, Brain, Search, ChevronDown, BarChart3,
  ArrowUpDown, Eye, X, Clock, Sparkles
} from 'lucide-react';

interface Model {
  id: string;
  name: string;
}

interface AnalysisRow {
  id: string;
  title: string;
  input_text: string;
  analysis_result: any;
  summary: string;
  sentiment: string;
  status: string;
  provider_used: string;
  created_at: string;
  model_id: string;
}

export default function SaliytcsReports() {
  const { user, userProfile } = useAuth();
  const [models, setModels] = useState<Model[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ loaded: number; total: number } | null>(null);

  const [filterModel, setFilterModel] = useState('all');
  const [filterSentiment, setFilterSentiment] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'title'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [previewItem, setPreviewItem] = useState<AnalysisRow | null>(null);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [modelsRes, analysesRes, countRes] = await Promise.all([
        supabase.from('saliytcs_models').select('id, name').order('name'),
        supabase
          .from('saliytcs_model_analyses')
          .select('id, title, input_text, analysis_result, summary, sentiment, status, provider_used, created_at, model_id')
          .eq('status', 'completed')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('saliytcs_model_analyses')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'completed'),
      ]);
      setModels(modelsRes.data || []);
      setAnalyses(analysesRes.data || []);
      setTotalCount(countRes.count || 0);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const getModelName = (modelId: string) => {
    return models.find(m => m.id === modelId)?.name || '-';
  };

  const getSentimentLabel = (s: string) => {
    switch (s) {
      case 'positive': return 'Pozitif';
      case 'negative': return 'Negatif';
      case 'neutral': return 'Notr';
      default: return s || '-';
    }
  };

  const getSentimentColor = (s: string) => {
    switch (s) {
      case 'positive': return 'bg-emerald-100 text-emerald-700';
      case 'negative': return 'bg-red-100 text-red-700';
      case 'neutral': return 'bg-slate-100 text-slate-600';
      default: return 'bg-slate-100 text-slate-600';
    }
  };

  const filteredAnalyses = analyses.filter(a => {
    if (filterModel !== 'all' && a.model_id !== filterModel) return false;
    if (filterSentiment !== 'all' && a.sentiment !== filterSentiment) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      if (!a.title.toLowerCase().includes(term) &&
          !a.input_text.toLowerCase().includes(term) &&
          !a.summary.toLowerCase().includes(term)) return false;
    }
    return true;
  }).sort((a, b) => {
    const dir = sortDir === 'asc' ? 1 : -1;
    if (sortBy === 'date') return dir * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    return dir * a.title.localeCompare(b.title);
  });

  const flattenForExport = (a: AnalysisRow) => {
    const r = a.analysis_result || {};
    const isCustom = r.analysis_type === 'custom';

    const base: Record<string, any> = {
      id: a.id,
      baslik: a.title || '',
      model: getModelName(a.model_id),
      tarih: a.created_at ? new Date(a.created_at).toLocaleString('tr-TR') : '',
      duygu: getSentimentLabel(a.sentiment),
      ozet: a.summary || r.summary || '',
      orijinal_veri: a.input_text || '',
      analiz_tipi: isCustom ? 'Ozel Analiz' : 'Kampanya Analizi',
      musteri_niyeti: r.intent || '',
      sonuc: r.outcome || '',
      kalite_skoru: r.quality_score ?? '',
      provider: a.provider_used || '',
    };

    if (isCustom) {
      base.tespit_edilen_oruntu = r.pattern_detected || '';
      base.detayli_yorum = r.detailed_commentary || '';
      base.etiketler = Array.isArray(r.labels)
        ? r.labels.map((l: any) => `${l.label}: ${l.value || ''}`).join(' | ')
        : '';
      base.musteri_cevaplari = Array.isArray(r.customer_responses)
        ? r.customer_responses.map((cr: any) =>
            `[${cr.category || ''}] ${cr.question}: ${cr.answer}${cr.corrected_answer && cr.corrected_answer !== cr.answer ? ' -> ' + cr.corrected_answer : ''}`
          ).join(' | ')
        : '';
      base.tespitler = Array.isArray(r.findings) ? r.findings.join(' | ') : '';
      base.eslesen_bilgi_kaynaklari = Array.isArray(r.matched_knowledge_items)
        ? r.matched_knowledge_items.map((mk: any) => `${mk.knowledge_title || ''} (${mk.relevance || ''}): ${mk.explanation || ''}`).join(' | ')
        : '';
    } else {
      const cca = r.customer_campaign_analysis || {};
      const align = r.campaign_alignment || {};
      base.kampanya_uyum_skoru = align.alignment_score ?? '';
      base.kampanya_firsat_skoru = cca.campaign_opportunity_score ?? '';
      base.firsat_tipi = cca.campaign_opportunity_type || '';
      base.onerilen_kampanya = cca.recommended_campaign || '';
      base.onerilen_aksiyon = cca.recommended_action || '';
      base.musteri_profili = cca.customer_profile || '';
      base.anahtar_sinyaller = Array.isArray(cca.key_signals) ? cca.key_signals.join(' | ') : '';
      base.itirazlar = Array.isArray(r.objections) ? r.objections.join(' | ') : '';
      base.eslesen_bilgi_kaynaklari = Array.isArray(cca.matched_knowledge_items)
        ? cca.matched_knowledge_items.map((mk: any) => `${mk.knowledge_title || ''} (${mk.relevance || ''}): ${mk.explanation || ''}`).join(' | ')
        : '';
    }

    base.anahtar_konular = Array.isArray(r.key_topics || r.topics) ? (r.key_topics || r.topics).join(' | ') : '';
    base.oneriler = Array.isArray(r.recommendations) ? r.recommendations.join(' | ') : '';
    base.riskler = Array.isArray(r.risks) ? r.risks.join(' | ') : '';

    return base;
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 150);
  };

  const exportAll = async (format: 'xlsx' | 'csv' | 'json') => {
    if (exporting) return;
    setExporting(true);
    setExportProgress(null);
    try {
      const PAGE_SIZE = 1000;
      const rows: AnalysisRow[] = [];
      let from = 0;

      let countQuery = supabase
        .from('saliytcs_model_analyses')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed');
      if (filterModel !== 'all') countQuery = countQuery.eq('model_id', filterModel);
      if (filterSentiment !== 'all') countQuery = countQuery.eq('sentiment', filterSentiment);
      const { count } = await countQuery;
      const total = count || 0;

      if (total === 0) {
        setExporting(false);
        setExportProgress(null);
        alert('Indirilecek analiz sonucu bulunamadi.');
        return;
      }

      setExportProgress({ loaded: 0, total });

      while (true) {
        let query = supabase
          .from('saliytcs_model_analyses')
          .select('id, title, input_text, analysis_result, summary, sentiment, status, provider_used, created_at, model_id')
          .eq('status', 'completed')
          .order('created_at', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (filterModel !== 'all') query = query.eq('model_id', filterModel);
        if (filterSentiment !== 'all') query = query.eq('sentiment', filterSentiment);

        const { data, error } = await query;
        if (error) {
          console.error('Export query error:', error);
          break;
        }
        const batch = data || [];
        rows.push(...batch);
        setExportProgress({ loaded: rows.length, total });
        if (batch.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      if (rows.length === 0) {
        setExporting(false);
        setExportProgress(null);
        return;
      }

      const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const modelSuffix = filterModel !== 'all' ? `-${getModelName(filterModel).replace(/\s+/g, '-').substring(0, 20)}` : '';

      if (format === 'json') {
        const exportData = rows.map(r => ({
          id: r.id,
          title: r.title || '',
          model: getModelName(r.model_id),
          date: r.created_at,
          sentiment: r.sentiment || '',
          original_input: r.input_text || '',
          analysis_output: r.analysis_result || {},
          summary: r.summary || '',
          provider: r.provider_used || '',
        }));
        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json;charset=utf-8' });
        triggerDownload(blob, `model-analiz-rapor${modelSuffix}-${ts}.json`);
      } else {
        const flattened = rows.map(flattenForExport);

        if (flattened.length === 0) {
          setExporting(false);
          setExportProgress(null);
          return;
        }

        const ws = XLSX.utils.json_to_sheet(flattened);
        const keys = Object.keys(flattened[0]);
        ws['!cols'] = keys.map(key => {
          if (key === 'orijinal_veri') return { wch: 80 };
          if (key === 'ozet' || key === 'detayli_yorum') return { wch: 60 };
          return { wch: 25 };
        });

        if (format === 'csv') {
          const csv = XLSX.utils.sheet_to_csv(ws);
          const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
          triggerDownload(blob, `model-analiz-rapor${modelSuffix}-${ts}.csv`);
        } else {
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, ws, 'Analiz Sonuclari');

          if (filterModel !== 'all') {
            const inputOnly = rows.map(r => ({
              id: r.id,
              baslik: r.title || '',
              tarih: r.created_at ? new Date(r.created_at).toLocaleString('tr-TR') : '',
              orijinal_veri: r.input_text || '',
            }));
            const wsInput = XLSX.utils.json_to_sheet(inputOnly);
            wsInput['!cols'] = [{ wch: 36 }, { wch: 30 }, { wch: 20 }, { wch: 120 }];
            XLSX.utils.book_append_sheet(wb, wsInput, 'Orijinal Veriler');
          }

          const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
          triggerDownload(new Blob([buf], { type: 'application/octet-stream' }), `model-analiz-rapor${modelSuffix}-${ts}.xlsx`);
        }
      }
    } catch (err: any) {
      console.error('Export error:', err);
    } finally {
      setExporting(false);
      setExportProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-md">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            Model Analiz Raporlari
          </h1>
          <p className="text-sm text-slate-500 mt-1.5">
            Tum model analizlerini orijinal verisiyle birlikte indirin
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="px-3 py-1.5 bg-teal-50 border border-teal-200 rounded-lg text-teal-700 font-semibold">
            {totalCount} analiz
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Baslik, icerik veya ozet ara..."
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
              />
            </div>
            <select
              value={filterModel}
              onChange={e => setFilterModel(e.target.value)}
              className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-teal-500 outline-none"
            >
              <option value="all">Tum Modeller</option>
              {models.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <select
              value={filterSentiment}
              onChange={e => setFilterSentiment(e.target.value)}
              className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-teal-500 outline-none"
            >
              <option value="all">Tum Duygular</option>
              <option value="positive">Pozitif</option>
              <option value="negative">Negatif</option>
              <option value="neutral">Notr</option>
            </select>
            <button
              onClick={() => { setSortDir(d => d === 'asc' ? 'desc' : 'asc'); }}
              className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
            >
              <ArrowUpDown className="w-4 h-4 text-slate-500" />
              {sortDir === 'desc' ? 'Yeniden Eskiye' : 'Eskiden Yeniye'}
            </button>
          </div>
        </div>

        <div className="p-5 bg-gradient-to-r from-teal-50 to-emerald-50 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-slate-700">Raporu Indir:</span>
            <button
              onClick={() => exportAll('xlsx')}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-md transition-all disabled:opacity-50"
            >
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              Excel (.xlsx)
            </button>
            <button
              onClick={() => exportAll('csv')}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-sm font-semibold shadow-md transition-all disabled:opacity-50"
            >
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              CSV
            </button>
            <button
              onClick={() => exportAll('json')}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-700 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold shadow-md transition-all disabled:opacity-50"
            >
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileJson className="w-4 h-4" />}
              JSON
            </button>
            {exportProgress && (
              <span className="text-xs text-slate-500 flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                {exportProgress.loaded}/{exportProgress.total} yukleniyor...
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-500 mt-2">
            Indirilen dosya hem orijinal girdi verisini hem analiz ciktisini icerir. Filtrelere gore indirilir.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 text-teal-600 animate-spin" />
          </div>
        ) : filteredAnalyses.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <BarChart3 className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-700 mb-2">Analiz bulunamadi</h3>
            <p className="text-sm text-slate-400">Filtreleri degistirerek tekrar deneyin</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {filteredAnalyses.map(a => (
              <div key={a.id} className="p-4 hover:bg-slate-50 transition-colors flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="text-sm font-semibold text-slate-900 truncate">{a.title || 'Isimsiz Analiz'}</h4>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${getSentimentColor(a.sentiment)}`}>
                      {getSentimentLabel(a.sentiment)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <Brain className="w-3 h-3" />
                      {getModelName(a.model_id)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(a.created_at).toLocaleString('tr-TR')}
                    </span>
                    {a.provider_used && (
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        {a.provider_used}
                      </span>
                    )}
                  </div>
                  {a.summary && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-1">{a.summary}</p>
                  )}
                </div>
                <button
                  onClick={() => setPreviewItem(a)}
                  className="flex-shrink-0 p-2 hover:bg-white rounded-lg border border-slate-200 transition-colors"
                  title="Detay"
                >
                  <Eye className="w-4 h-4 text-slate-500" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-teal-50">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{previewItem.title || 'Analiz Detayi'}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {getModelName(previewItem.model_id)} - {new Date(previewItem.created_at).toLocaleString('tr-TR')}
                </p>
              </div>
              <button onClick={() => setPreviewItem(null)} className="p-2 hover:bg-white rounded-lg transition-colors">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  Orijinal Girdi Verisi
                </h4>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 max-h-[300px] overflow-y-auto">
                  <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono leading-relaxed">{previewItem.input_text || '(Veri yok)'}</pre>
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5" />
                  Analiz Ciktisi
                </h4>
                <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 space-y-3">
                  {previewItem.summary && (
                    <div>
                      <span className="text-[10px] font-bold text-teal-600 uppercase">Ozet</span>
                      <p className="text-sm text-slate-800 mt-0.5">{previewItem.summary}</p>
                    </div>
                  )}
                  {previewItem.analysis_result && Object.keys(previewItem.analysis_result).length > 0 && (
                    <div>
                      <span className="text-[10px] font-bold text-teal-600 uppercase">Tam Sonuc</span>
                      <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono mt-1 bg-white p-3 rounded-lg border border-teal-100 max-h-[300px] overflow-y-auto leading-relaxed">
                        {JSON.stringify(previewItem.analysis_result, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
