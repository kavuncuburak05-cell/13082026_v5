import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { parseFile, parsedFilesAsCalls } from '../../utils/fileParser';
import {
  parseSellerWorkbook,
  buildLlmRequest,
  buildOriginalInputDisplay,
  validateLlmResponse,
  type SellerPayload,
} from '../../lib/n11ExcelParser';
import * as XLSX from 'xlsx';
import {
  Sparkles,
  Brain,
  Send,
  Loader2,
  Upload,
  FileText,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  Target,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  FileSpreadsheet,
  FileType,
  X,
  MessageSquareQuote,
  BookOpen,
  Zap,
  ShieldAlert,
  Lightbulb,
  Megaphone,
  Download,
  Filter,
} from 'lucide-react';

interface TrainedModel {
  id: string;
  name: string;
  description: string;
  status: string;
  document_count: number;
  provider: string;
}

interface AnalysisRecord {
  id: string;
  title: string;
  summary: string;
  sentiment: string;
  status: string;
  analysis_result: any;
  created_at: string;
  model_id: string;
}

export default function SaliytcsAnalyze() {
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const preselectedModel = searchParams.get('model') || '';

  const [models, setModels] = useState<TrainedModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [inputText, setInputText] = useState('');
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentResult, setCurrentResult] = useState<any>(null);
  const [history, setHistory] = useState<AnalysisRecord[]>([]);
  const [error, setError] = useState('');
  const [batchQueue, setBatchQueue] = useState<
    Array<{ id: string; title: string; text: string; payload?: SellerPayload; displayText?: string }>
  >([]);
  const [batchProgress, setBatchProgress] = useState<{
    total: number;
    done: number;
    current: string;
  } | null>(null);
  const [batchResults, setBatchResults] = useState<
    Array<{ id?: string; title: string; ok: boolean; result?: any; error?: string; durationSec?: number }>
  >([]);
  const [singleDuration, setSingleDuration] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [showHistoryExport, setShowHistoryExport] = useState(false);
  const [exportingHistory, setExportingHistory] = useState(false);
  const [totalAnalysesCount, setTotalAnalysesCount] = useState<number>(0);
  const [exportProgress, setExportProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [historyModelFilter, setHistoryModelFilter] = useState<string>('all');
  const [showModelExportMenu, setShowModelExportMenu] = useState(false);
  const [pendingAnalyses, setPendingAnalyses] = useState<AnalysisRecord[]>([]);

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  useEffect(() => {
    if (pendingAnalyses.length === 0) return;
    const interval = setInterval(async () => {
      const ids = pendingAnalyses.map(a => a.id);
      const { data } = await supabase
        .from('saliytcs_model_analyses')
        .select('id, title, summary, sentiment, status, analysis_result, created_at, model_id')
        .in('id', ids);
      if (!data) return;

      const stillProcessing: AnalysisRecord[] = [];
      const justCompleted: AnalysisRecord[] = [];
      for (const a of data) {
        if (a.status === 'processing') {
          stillProcessing.push(a);
        } else {
          justCompleted.push(a);
        }
      }

      if (justCompleted.length > 0) {
        const latest = justCompleted[0];
        if (latest.status === 'completed' && latest.analysis_result && Object.keys(latest.analysis_result).length > 1) {
          setCurrentResult(latest.analysis_result);
        }
        setLoading(false);
        setTimerActive(false);
        loadData();
      }

      setPendingAnalyses(stillProcessing);
    }, 3000);
    return () => clearInterval(interval);
  }, [pendingAnalyses]);

  useEffect(() => {
    if (!timerActive) return;
    setElapsedSec(0);
    const interval = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [timerActive]);

  useEffect(() => {
    if (preselectedModel) {
      setSelectedModel(preselectedModel);
    } else if (!selectedModel && models.length > 0) {
      const ready = models.find((m) => m.status === 'ready' && (m.document_count || 0) > 0);
      setSelectedModel(ready?.id || models[0].id);
    }
  }, [preselectedModel, models]);

  const loadData = async () => {
    const [mRes, hRes] = await Promise.all([
      supabase
        .from('saliytcs_models')
        .select('id, name, description, status, document_count, provider')
        .order('created_at', { ascending: false }),
      supabase
        .from('saliytcs_model_analyses')
        .select('id, title, summary, sentiment, status, analysis_result, created_at, model_id')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);
    setModels(mRes.data || []);
    const allHistory = hRes.data || [];
    setHistory(allHistory);

    const processing = allHistory.filter(a => a.status === 'processing');
    if (processing.length > 0 && !loading && pendingAnalyses.length === 0) {
      setPendingAnalyses(processing);
      setLoading(true);
      setTimerActive(true);
    }

    const { count } = await supabase
      .from('saliytcs_model_analyses')
      .select('id', { count: 'exact', head: true });
    setTotalAnalysesCount(count || 0);
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const flattenAnalysis = (a: any) => {
    const r = a.analysis_result || {};
    const isCustom = r.analysis_type === 'custom';

    const base: Record<string, any> = {
      id: a.id,
      baslik: a.title || '',
      tarih: a.created_at ? new Date(a.created_at).toLocaleString('tr-TR') : '',
      durum: a.status || '',
      analiz_tipi: isCustom ? 'Ozel Analiz' : 'Kampanya Analizi',
      duygu: a.sentiment || r.sentiment || '',
      ozet: a.summary || r.summary || '',
      musteri_niyeti: r.intent || '',
      sonuc: r.outcome || '',
      kalite_skoru: r.quality_score ?? '',
    };

    if (isCustom) {
      base.tespit_edilen_oruntu = r.pattern_detected || '';
      base.detayli_yorum = r.detailed_commentary || '';
      base.etiketler = Array.isArray(r.labels)
        ? r.labels.map((l: any) => `${l.label}: ${l.value ?? ''}`).join(' | ')
        : '';
      base.musteri_cevaplari = Array.isArray(r.customer_responses)
        ? r.customer_responses.map((cr: any) =>
            `[${cr.category || ''}] ${cr.question}: ${cr.answer}${cr.corrected_answer && cr.corrected_answer !== cr.answer ? ' -> ' + cr.corrected_answer : ''}`
          ).join(' | ')
        : '';
      base.tespitler = Array.isArray(r.findings) ? r.findings.join(' | ') : '';
      base.eslesen_bilgi_kaynaklari = Array.isArray(r.matched_knowledge_items)
        ? r.matched_knowledge_items
            .map((mk: any) => `${mk.knowledge_title || ''} (${mk.relevance || ''}): ${mk.explanation || ''}`)
            .join(' | ')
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
        ? cca.matched_knowledge_items
            .map((mk: any) => `${mk.knowledge_title || ''} (${mk.relevance || ''}): ${mk.explanation || ''}`)
            .join(' | ')
        : '';
    }

    base.anahtar_konular = Array.isArray(r.key_topics || r.topics) ? (r.key_topics || r.topics).join(' | ') : '';
    base.oneriler = Array.isArray(r.recommendations) ? r.recommendations.join(' | ') : '';
    base.riskler = Array.isArray(r.risks) ? r.risks.join(' | ') : '';

    return base;
  };

  const exportAllHistory = async (format: 'xlsx' | 'csv' | 'json') => {
    if (!user) return;
    setExportingHistory(true);
    try {
      const { count: totalCount } = await supabase
        .from('saliytcs_model_analyses')
        .select('id', { count: 'exact', head: true });
      const total = totalCount || 0;
      setExportProgress({ loaded: 0, total });

      const PAGE_SIZE = 1000;
      const rows: any[] = [];
      let from = 0;
      while (true) {
        const to = from + PAGE_SIZE - 1;
        const { data, error } = await supabase
          .from('saliytcs_model_analyses')
          .select('id, title, summary, sentiment, status, analysis_result, created_at')
          .order('created_at', { ascending: false })
          .range(from, to);
        if (error) throw error;
        const batch = data || [];
        rows.push(...batch);
        setExportProgress({ loaded: rows.length, total });
        if (batch.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }
      setTotalAnalysesCount(rows.length);
      if (rows.length === 0) {
        alert('Indirilecek analiz bulunamadi.');
        return;
      }

      const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

      if (format === 'json') {
        const blob = new Blob([JSON.stringify(rows, null, 2)], {
          type: 'application/json;charset=utf-8',
        });
        triggerDownload(blob, `saliytcs-analizler-${ts}.json`);
      } else {
        const flattened = rows.map(flattenAnalysis);
        const ws = XLSX.utils.json_to_sheet(flattened);
        if (format === 'csv') {
          const csv = XLSX.utils.sheet_to_csv(ws);
          const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
          triggerDownload(blob, `saliytcs-analizler-${ts}.csv`);
        } else {
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, ws, 'Analizler');
          const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
          triggerDownload(
            new Blob([buf], { type: 'application/octet-stream' }),
            `saliytcs-analizler-${ts}.xlsx`
          );
        }
      }
    } catch (err: any) {
      console.error('Export history error', err);
      alert('Indirme sirasinda hata olustu: ' + (err?.message || ''));
    } finally {
      setExportingHistory(false);
      setShowHistoryExport(false);
      setExportProgress(null);
    }
  };

  const exportModelHistory = async (modelId: string, format: 'xlsx' | 'csv' | 'json') => {
    if (!user) return;
    const modelData = models.find(m => m.id === modelId);
    const modelName = modelData?.name || 'model';
    setExportingHistory(true);
    setShowModelExportMenu(false);
    try {
      const { count: totalCount } = await supabase
        .from('saliytcs_model_analyses')
        .select('id', { count: 'exact', head: true })
        .eq('model_id', modelId);
      const total = totalCount || 0;
      if (total === 0) {
        alert('Bu modele ait indirilecek analiz bulunamadi.');
        return;
      }
      setExportProgress({ loaded: 0, total });

      const PAGE_SIZE = 1000;
      const rows: any[] = [];
      let from = 0;
      while (true) {
        const to = from + PAGE_SIZE - 1;
        const { data, error } = await supabase
          .from('saliytcs_model_analyses')
          .select('id, title, summary, sentiment, status, analysis_result, created_at, model_id')
          .eq('model_id', modelId)
          .order('created_at', { ascending: false })
          .range(from, to);
        if (error) throw error;
        const batch = data || [];
        rows.push(...batch);
        setExportProgress({ loaded: rows.length, total });
        if (batch.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      const safeName = modelName.replace(/[^a-zA-Z0-9\u00C0-\u024F\u0400-\u04FF\u4E00-\u9FFF\s_-]/g, '').replace(/\s+/g, '-').substring(0, 40);
      const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

      if (format === 'json') {
        const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json;charset=utf-8' });
        triggerDownload(blob, `${safeName}-analizler-${ts}.json`);
      } else {
        const flattened = rows.map(flattenAnalysis);
        const ws = XLSX.utils.json_to_sheet(flattened);
        if (format === 'csv') {
          const csv = XLSX.utils.sheet_to_csv(ws);
          const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
          triggerDownload(blob, `${safeName}-analizler-${ts}.csv`);
        } else {
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, ws, 'Analizler');
          const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
          triggerDownload(new Blob([buf], { type: 'application/octet-stream' }), `${safeName}-analizler-${ts}.xlsx`);
        }
      }
    } catch (err: any) {
      console.error('Model export error', err);
      alert('Indirme sirasinda hata olustu: ' + (err?.message || ''));
    } finally {
      setExportingHistory(false);
      setExportProgress(null);
    }
  };

  const saveN11Analysis = async (
    modelId: string,
    analysisTitle: string,
    inputForDisplay: string,
    result: any,
    provider: string | undefined
  ) => {
    if (!user?.id || !userProfile?.tenant_id) {
      throw new Error('Kullanici veya tenant bilgisi bulunamadi, sonuc kaydedilemedi.');
    }
    const summary = typeof result?.summary === 'string' ? result.summary : '';
    const sentiment = typeof result?.sentiment === 'string' ? result.sentiment.toLowerCase() : '';
    const { error: insertError } = await supabase.from('saliytcs_model_analyses').insert({
      model_id: modelId,
      tenant_id: userProfile.tenant_id,
      user_id: user.id,
      title: analysisTitle,
      input_text: inputForDisplay,
      status: 'completed',
      analysis_result: result,
      summary,
      sentiment,
      provider_used: provider || '',
    });
    if (insertError) throw new Error(insertError.message);
  };

  const callAnalyze = async (
    modelId: string,
    text: string,
    analysisTitle: string,
    opts: { payload?: SellerPayload; displayText?: string } = {},
    maxRetries = 3
  ): Promise<any> => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) throw new Error('Oturum bulunamadi');

    const isN11 = !!opts.payload;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/saliytcs-analyze`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            modelId,
            inputText: text,
            title: analysisTitle,
            echoValidation: isN11,
          }),
        }
      );
      const data = await res.json();

      if (res.ok) {
        const result = data.result;
        if (isN11 && opts.payload) {
          // Dogrulama basarisiz olursa hata firlatir; asagidaki kayit calismaz.
          validateLlmResponse(opts.payload, result);
          await saveN11Analysis(
            modelId,
            analysisTitle,
            opts.displayText ?? text,
            result,
            data.provider
          );
        }
        return result;
      }

      const isRateLimit = res.status === 429 || (data?.details || '').includes('429');
      if (isRateLimit && attempt < maxRetries) {
        const waitSec = Math.pow(2, attempt + 1) * 2;
        await new Promise((r) => setTimeout(r, waitSec * 1000));
        continue;
      }

      throw new Error(data?.details || data?.error || 'Analiz basarisiz');
    }

    throw new Error('Maksimum deneme sayisina ulasildi');
  };

  const handleAnalyze = async () => {
    if (!selectedModel) {
      setError('Lutfen bir model secin');
      return;
    }
    const selected = models.find((m) => m.id === selectedModel);
    if (selected && (selected.document_count || 0) === 0) {
      setError(
        'Bu model henuz egitim dokumani icermiyor. Once model detay sayfasindan dosya yukleyin.'
      );
      return;
    }
    if (batchQueue.length > 0) {
      await runBatch();
      return;
    }
    if (!inputText.trim()) {
      setError('Lutfen analiz edilecek metni girin veya dosya yukleyin');
      return;
    }
    setError('');
    setLoading(true);
    setCurrentResult(null);
    setSingleDuration(null);
    setTimerActive(true);
    const t0 = performance.now();
    try {
      const result = await callAnalyze(
        selectedModel,
        inputText,
        title || `Analiz ${new Date().toLocaleString('tr-TR')}`
      );
      setSingleDuration(Math.round((performance.now() - t0) / 1000));
      setCurrentResult(result);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Analiz sirasinda hata olustu');
    } finally {
      setLoading(false);
      setTimerActive(false);
    }
  };

  const runBatch = async () => {
    setError('');
    setLoading(true);
    setTimerActive(true);

    const { data: existingAnalyses } = await supabase
      .from('saliytcs_model_analyses')
      .select('title, analysis_result, summary, sentiment, status')
      .eq('model_id', selectedModel)
      .eq('user_id', user?.id)
      .eq('status', 'completed')
      .in('title', batchQueue.map((q) => q.title));

    const completedMap = new Map<string, any>();
    for (const a of existingAnalyses || []) {
      if (a.title && a.analysis_result && Object.keys(a.analysis_result).length > 1) {
        completedMap.set(a.title, a.analysis_result);
      }
    }

    const resumed: Array<{ id?: string; title: string; ok: boolean; result?: any; error?: string; durationSec?: number }> = [];
    const pending: Array<{ index: number; item: typeof batchQueue[0] }> = [];

    for (let i = 0; i < batchQueue.length; i++) {
      const item = batchQueue[i];
      const cached = completedMap.get(item.title);
      if (cached) {
        resumed.push({ id: item.id, title: item.title, ok: true, result: cached, durationSec: 0 });
      } else {
        pending.push({ index: i, item });
      }
    }

    const allResults = [...resumed];
    setBatchResults([...allResults]);

    const skippedCount = resumed.length;
    const totalToProcess = batchQueue.length;
    setBatchProgress({ total: totalToProcess, done: skippedCount, current: skippedCount > 0 ? `${skippedCount} onceki sonuc yuklendi` : '' });

    for (let i = 0; i < pending.length; i++) {
      const { item } = pending[i];
      setBatchProgress({ total: totalToProcess, done: skippedCount + i, current: item.title });
      const t0 = performance.now();
      try {
        const result = await callAnalyze(selectedModel, item.text, item.title, {
          payload: item.payload,
          displayText: item.displayText,
        });
        const dur = Math.round((performance.now() - t0) / 1000);
        const entry = { id: item.id, title: item.title, ok: true, result, durationSec: dur };
        allResults.push(entry);
        setBatchResults([...allResults]);
      } catch (err: any) {
        const dur = Math.round((performance.now() - t0) / 1000);
        const entry = { id: item.id, title: item.title, ok: false, error: err?.message || 'Hata', durationSec: dur };
        allResults.push(entry);
        setBatchResults([...allResults]);
      }
    }

    setBatchResults([...allResults]);
    setBatchProgress(null);
    setLoading(false);
    setTimerActive(false);
    loadData();
    const firstOk = allResults.find((r) => r.ok);
    if (firstOk) setCurrentResult(firstOk.result);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError('');
    try {
      const n11Items: Array<{
        id: string;
        title: string;
        text: string;
        payload: SellerPayload;
        displayText: string;
      }> = [];
      const genericFiles: File[] = [];

      for (const f of files) {
        const isExcel = /\.(xlsx|xls)$/i.test(f.name);
        if (!isExcel) {
          genericFiles.push(f);
          continue;
        }
        try {
          const buffer = await f.arrayBuffer();
          const payloads = parseSellerWorkbook(buffer);
          const fileId = `${f.name}:${f.size}`;
          for (const p of payloads) {
            n11Items.push({
              id: `${fileId}:${p.source_row}`,
              title: `#${p.record_index} - ${p.SELLER_NICKNAME || p.SELLER_ID || 'Kayit'} (satir ${p.source_row})`,
              text: buildLlmRequest(p),
              payload: p,
              displayText: buildOriginalInputDisplay(p),
            });
          }
        } catch (err: any) {
          const msg = err?.message || '';
          const notN11Structure =
            msg.includes('Zorunlu kolon') || msg.includes('calisma sayfasi') || msg.includes('çalışma sayfası');
          if (!notN11Structure) {
            // n11 formatinda ama kritik dogrulama basarisiz -> analizi baslatma.
            setError('Excel dogrulama hatasi: ' + msg);
            return;
          }
          genericFiles.push(f);
        }
      }

      let genericCalls: Array<{ id: string; title: string; text: string }> = [];
      if (genericFiles.length > 0) {
        const allParsed: Awaited<ReturnType<typeof parseFile>> = [];
        for (const f of genericFiles) {
          const parsed = await parseFile(f, {
            tenantId: userProfile?.tenant_id,
            userId: user?.id,
            context: 'saliytcs_analyze',
          });
          allParsed.push(...parsed);
        }
        genericCalls = parsedFilesAsCalls(allParsed);
      }

      if (n11Items.length > 0) {
        setBatchQueue([...n11Items, ...genericCalls]);
        setInputText('');
        setTitle('');
        return;
      }

      const calls = genericCalls;
      if (calls.length === 0) {
        setError('Dosyadan icerik cikarilamadi');
        return;
      }
      if (calls.length === 1) {
        setInputText(calls[0].text);
        setTitle(calls[0].title);
        setBatchQueue([]);
      } else {
        setBatchQueue(calls);
        setInputText('');
        setTitle('');
      }
    } catch (err: any) {
      setError('Dosya okunamadi: ' + (err?.message || ''));
    } finally {
      e.target.value = '';
    }
  };

  const clearBatch = () => {
    setBatchQueue([]);
    setBatchResults([]);
    setBatchProgress(null);
  };

  const exportBatchToExcel = () => {
    if (batchResults.length === 0) return;

    const rows = batchResults.map((r) => {
      const res = r.result || {};
      const isCustom = res.analysis_type === 'custom';
      const cca = res.customer_campaign_analysis || {};
      const ca = res.campaign_alignment || {};
      const compliance = res.compliance || {};

      const base: Record<string, any> = {
        'Baslik': r.title,
        'Durum': r.ok ? 'Basarili' : 'Basarisiz',
        'Analiz Tipi': isCustom ? 'Ozel Analiz' : 'Kampanya Analizi',
        'Sure (sn)': r.durationSec ?? '',
        'Hata': r.error || '',
        'Ozet': res.summary || '',
        'Duygu': res.sentiment || '',
        'Duygu Skoru': res.sentiment_score ?? '',
        'Kalite Skoru': res.quality_score ?? '',
        'Niyet': res.intent || '',
        'Sonuc': res.outcome || '',
      };

      if (isCustom) {
        base['Tespit Edilen Oruntu'] = res.pattern_detected || '';
        base['Detayli Yorum'] = res.detailed_commentary || '';
        base['Etiketler'] = Array.isArray(res.labels)
          ? res.labels.map((l: any) => `${l.label}: ${l.value ?? ''}`).join(' | ')
          : '';
        base['Musteri Cevaplari'] = Array.isArray(res.customer_responses)
          ? res.customer_responses.map((cr: any) =>
              `[${cr.category || ''}] ${cr.question}: ${cr.answer}${cr.corrected_answer && cr.corrected_answer !== cr.answer ? ' -> ' + cr.corrected_answer : ''}`
            ).join(' | ')
          : '';
        base['Tespitler'] = Array.isArray(res.findings) ? res.findings.join(' | ') : '';
        base['Eslesen Bilgi Kaynaklari'] = (res.matched_knowledge_items || [])
          .map((mk: any) => `${mk.knowledge_title} (${mk.relevance}): ${mk.explanation}`)
          .join(' | ');
      } else {
        base['Kampanya Uyum Skoru'] = ca.alignment_score ?? '';
        base['Eslesen Kampanyalar'] = (ca.matched_campaigns || []).join(', ');
        base['Kampanya Uyum Detayi'] = ca.details || '';
        base['Kampanya Firsat Skoru'] = cca.campaign_opportunity_score ?? '';
        base['Firsat Turu'] = cca.campaign_opportunity_type || '';
        base['Kampanya Tespiti Var'] = cca.campaign_mentions_detected ? 'Evet' : 'Hayir';
        base['Musteri Ifadeleri'] = (cca.customer_exact_phrases || []).join(' | ');
        base['Detayli Yorum'] = cca.detailed_commentary || '';
        base['Onerilen Aksiyonlar'] = (cca.recommended_actions || []).join(' | ');
        base['Risk Faktorleri'] = (cca.risk_factors || []).join(' | ');
        base['Guclu Yonler'] = (res.strengths || []).join(' | ');
        base['Zayif Yonler'] = (res.weaknesses || []).join(' | ');
        base['Script Uyumu'] = compliance.followed_script != null ? (compliance.followed_script ? 'Evet' : 'Hayir') : '';
        base['Script Notlari'] = compliance.notes || '';
        base['Eslesen Bilgi Kaynaklari'] = (cca.matched_knowledge_items || [])
          .map((mk: any) => `${mk.knowledge_title} (${mk.relevance}): ${mk.explanation}`)
          .join(' | ');
      }

      base['Oneriler'] = (res.recommendations || []).join(' | ');
      base['Konular'] = (res.topics || []).join(', ');
      base['Anahtar Kelimeler'] = (res.keywords || []).join(', ');
      base['Riskler'] = (res.risks || []).join(' | ');

      return base;
    });

    const ws = XLSX.utils.json_to_sheet(rows);

    const colWidths = Object.keys(rows[0] || {}).map((key) => {
      const maxLen = Math.max(
        key.length,
        ...rows.map((r) => String((r as any)[key] || '').length)
      );
      return { wch: Math.min(maxLen + 2, 60) };
    });
    ws['!cols'] = colWidths;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Analiz Sonuclari');

    const modelName = selectedModelData?.name || 'analiz';
    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `${modelName}_toplu_analiz_${dateStr}.xlsx`);
  };

  const selectedModelData = models.find((m) => m.id === selectedModel);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}dk ${s}sn` : `${s}sn`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-teal-50/30 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate('/saliytcs/models')}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/30">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Model Analizi</h1>
            <p className="text-sm text-slate-600">
              Egitilmis modelinizi kullanarak cagri metinlerini analiz edin
            </p>
          </div>
        </div>

        {pendingAnalyses.length > 0 && (
          <div className="mb-5 flex items-center gap-3 p-4 bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 rounded-xl shadow-sm">
            <div className="w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Loader2 className="w-5 h-5 text-teal-600 animate-spin" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-teal-900">
                {pendingAnalyses.length === 1
                  ? 'Devam eden bir analiz bulundu'
                  : `${pendingAnalyses.length} devam eden analiz bulundu`}
              </p>
              <p className="text-xs text-teal-700 mt-0.5 truncate">
                {pendingAnalyses.map(a => a.title || 'Basliksiz').join(', ')} - sonuc bekleniyor...
              </p>
            </div>
            <div className="flex-shrink-0">
              <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-600 text-white rounded-lg text-xs font-semibold">
                <Clock className="w-3 h-3" />
                {formatDuration(elapsedSec)}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100">
                <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Brain className="w-5 h-5 text-teal-600" /> Model Secimi
                </h2>
              </div>
              <div className="p-5">
                {models.length === 0 ? (
                  <div className="text-center py-8">
                    <Brain className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-600 mb-3">Henuz model olusturmadiniz</p>
                    <button
                      onClick={() => navigate('/saliytcs/models')}
                      className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium"
                    >
                      Model Olustur
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {models.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setSelectedModel(m.id)}
                        className={`text-left p-4 rounded-xl border transition-all ${
                          selectedModel === m.id
                            ? 'border-teal-500 bg-teal-50 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between mb-1.5">
                          <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                            <Brain className="w-4 h-4 text-teal-600" />
                          </div>
                          {selectedModel === m.id && (
                            <CheckCircle2 className="w-4 h-4 text-teal-600" />
                          )}
                        </div>
                        <div className="font-medium text-slate-900 text-sm truncate">{m.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {m.description || 'Aciklama yok'}
                        </div>
                        <div className="flex items-center gap-2 mt-2 text-xs">
                          <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">
                            {m.document_count} dokuman
                          </span>
                          <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">
                            {m.provider}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-teal-600" /> Cagri Metni
                </h2>
                <label className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-2">
                  <Upload className="w-3.5 h-3.5" />
                  Dosya Yukle
                  <input
                    type="file"
                    multiple
                    accept=".xlsx,.xls,.docx,.pdf,.txt,.json,.md,.csv"
                    className="hidden"
                    onChange={handleFile}
                  />
                </label>
              </div>
              <div className="p-5 space-y-3">
                {batchQueue.length > 0 ? (
                  <div className="border border-teal-200 bg-teal-50/50 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-semibold text-teal-800">
                        <FileSpreadsheet className="w-4 h-4" />
                        Toplu Analiz Sirasi: {batchQueue.length} kayit
                      </div>
                      <button
                        onClick={clearBatch}
                        className="text-xs text-slate-500 hover:text-red-600 flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> Temizle
                      </button>
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {batchQueue.slice(0, 50).map((q, i) => (
                        <div
                          key={q.id}
                          className="flex items-center gap-2 text-xs text-slate-600 bg-white px-2 py-1 rounded border border-slate-100"
                        >
                          <span className="font-mono text-slate-400 w-6">{i + 1}.</span>
                          <span className="flex-1 truncate">{q.title}</span>
                          <span className="text-slate-400">{q.text.length} krkt</span>
                        </div>
                      ))}
                      {batchQueue.length > 50 && (
                        <div className="text-xs text-slate-500 pl-8">
                          +{batchQueue.length - 50} daha...
                        </div>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      Excel/CSV'deki her satir ayri bir cagri olarak analiz edilecek. "Analiz Et"
                      butonuna basarak basliyin.
                    </div>
                  </div>
                ) : (
                  <>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Analiz basligi (opsiyonel)"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <textarea
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      rows={10}
                      placeholder="Analiz edilecek cagri metnini buraya yapistirin veya dosya (Excel/Word/PDF/TXT) yukleyin..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono text-sm resize-none"
                    />
                  </>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    {batchQueue.length > 0
                      ? `${batchQueue.length} kayit hazir`
                      : `${inputText.length.toLocaleString('tr-TR')} karakter`}
                  </span>
                  {selectedModelData && (
                    <span className="text-xs text-teal-600 font-medium">
                      {selectedModelData.name} ile analiz edilecek
                    </span>
                  )}
                </div>

                {batchProgress && (
                  <div className="p-3 border border-teal-200 bg-teal-50 rounded-lg">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-teal-800">
                        {batchProgress.done}/{batchProgress.total} analiz edildi
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-teal-700 truncate max-w-[200px]">
                          {batchProgress.current}
                        </span>
                        <span className="text-xs font-mono font-semibold text-teal-900 bg-white/70 px-2 py-0.5 rounded">
                          {formatDuration(elapsedSec)}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-white rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-teal-500 to-emerald-600 transition-all"
                        style={{
                          width: `${(batchProgress.done / batchProgress.total) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {batchResults.length > 0 && (() => {
                  const totalSec = batchResults.reduce((s, r) => s + (r.durationSec || 0), 0);
                  const newResults = batchResults.filter((r) => (r.durationSec || 0) > 0);
                  const avgSec = newResults.length > 0 ? Math.round(totalSec / newResults.length) : 0;
                  const resumedCount = batchResults.filter((r) => r.ok && r.durationSec === 0).length;
                  return (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="px-3 py-2 bg-slate-50 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0 flex-wrap">
                          <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                            Toplu Analiz Sonuclari ({batchResults.filter((r) => r.ok).length}/
                            {batchProgress ? batchProgress.total : batchResults.length} basarili)
                          </span>
                          {resumedCount > 0 && (
                            <span className="text-[10px] font-medium text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                              {resumedCount} onceden tamamlanmis
                            </span>
                          )}
                          {newResults.length > 0 && (
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded whitespace-nowrap flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Toplam: {formatDuration(totalSec)} / Ort: {avgSec}sn
                            </span>
                          )}
                        </div>
                        {!batchProgress && (
                          <button
                            onClick={exportBatchToExcel}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors shadow-sm flex-shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Excel'e Aktar
                          </button>
                        )}
                      </div>
                      <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                        {batchResults.map((r, i) => (
                          <button
                            key={r.id ?? `${r.title}:${i}`}
                            onClick={() => r.ok && setCurrentResult(r.result)}
                            className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2"
                          >
                            {r.ok ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                            )}
                            <span className="text-sm text-slate-700 flex-1 truncate">{r.title}</span>
                            {r.ok && r.durationSec === 0 && (
                              <span className="text-[10px] text-teal-600 bg-teal-50 px-1.5 py-0.5 rounded flex-shrink-0">
                                onceden kayitli
                              </span>
                            )}
                            <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                              {(r.durationSec || 0) > 0 ? `${r.durationSec}sn` : ''}
                            </span>
                            {r.ok && r.result?.sentiment && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {String(r.result.sentiment).toUpperCase()}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                {error && (
                  <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {error}
                  </div>
                )}
                {selectedModelData && (selectedModelData.document_count || 0) === 0 && (
                  <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Model egitim dokumani icermiyor</div>
                      <div className="text-xs mt-0.5">
                        Model detay sayfasindan veya "Yeni Model" penceresinden egitim dosyalari
                        yukleyin. Dokumansiz model analiz kalitesini dusurur.
                      </div>
                    </div>
                  </div>
                )}
                <button
                  onClick={handleAnalyze}
                  disabled={
                    loading ||
                    !selectedModel ||
                    (batchQueue.length === 0 && !inputText.trim())
                  }
                  className="w-full px-4 py-3 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-xl font-semibold flex items-center justify-center gap-2 hover:shadow-lg hover:shadow-teal-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {batchProgress
                        ? `${batchProgress.done}/${batchProgress.total} Analiz Ediliyor...`
                        : pendingAnalyses.length > 0
                          ? `${pendingAnalyses.length} devam eden analiz takip ediliyor...`
                          : 'Analiz Ediliyor...'}
                      <span className="font-mono text-sm opacity-80">{formatDuration(elapsedSec)}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      {batchQueue.length > 0
                        ? `${batchQueue.length} Kaydi Analiz Et`
                        : 'Analiz Et'}
                    </>
                  )}
                </button>
              </div>
            </div>

            {currentResult && <ResultPanel result={currentResult} durationSec={singleDuration} onExportExcel={() => {
              const res = currentResult;
              const isCustom = res.analysis_type === 'custom';
              const cca = res.customer_campaign_analysis || {};
              const ca = res.campaign_alignment || {};
              const compliance = res.compliance || {};

              const row: Record<string, any> = {
                'Baslik': title || 'Analiz',
                'Analiz Tipi': isCustom ? 'Ozel Analiz' : 'Kampanya Analizi',
                'Ozet': res.summary || '',
                'Duygu': res.sentiment || '',
                'Duygu Skoru': res.sentiment_score ?? '',
                'Kalite Skoru': res.quality_score ?? '',
                'Niyet': res.intent || '',
                'Sonuc': res.outcome || '',
              };

              if (isCustom) {
                row['Tespit Edilen Oruntu'] = res.pattern_detected || '';
                row['Detayli Yorum'] = res.detailed_commentary || '';
                row['Etiketler'] = Array.isArray(res.labels)
                  ? res.labels.map((l: any) => `${l.label}: ${l.value ?? ''}`).join(' | ')
                  : '';
                row['Musteri Cevaplari'] = Array.isArray(res.customer_responses)
                  ? res.customer_responses.map((cr: any) =>
                      `[${cr.category || ''}] ${cr.question}: ${cr.answer}${cr.corrected_answer && cr.corrected_answer !== cr.answer ? ' -> ' + cr.corrected_answer : ''}`
                    ).join(' | ')
                  : '';
                row['Tespitler'] = Array.isArray(res.findings) ? res.findings.join(' | ') : '';
                row['Eslesen Bilgi Kaynaklari'] = (res.matched_knowledge_items || [])
                  .map((mk: any) => `${mk.knowledge_title} (${mk.relevance}): ${mk.explanation}`)
                  .join(' | ');
              } else {
                row['Kampanya Uyum Skoru'] = ca.alignment_score ?? '';
                row['Eslesen Kampanyalar'] = (ca.matched_campaigns || []).join(', ');
                row['Kampanya Uyum Detayi'] = ca.details || '';
                row['Kampanya Firsat Skoru'] = cca.campaign_opportunity_score ?? '';
                row['Firsat Turu'] = cca.campaign_opportunity_type || '';
                row['Kampanya Tespiti Var'] = cca.campaign_mentions_detected ? 'Evet' : 'Hayir';
                row['Musteri Ifadeleri'] = (cca.customer_exact_phrases || []).join(' | ');
                row['Detayli Yorum'] = cca.detailed_commentary || '';
                row['Onerilen Aksiyonlar'] = (cca.recommended_actions || []).join(' | ');
                row['Risk Faktorleri'] = (cca.risk_factors || []).join(' | ');
                row['Guclu Yonler'] = (res.strengths || []).join(' | ');
                row['Zayif Yonler'] = (res.weaknesses || []).join(' | ');
                row['Script Uyumu'] = compliance.followed_script != null ? (compliance.followed_script ? 'Evet' : 'Hayir') : '';
                row['Script Notlari'] = compliance.notes || '';
                row['Eslesen Bilgi Kaynaklari'] = (cca.matched_knowledge_items || [])
                  .map((mk: any) => `${mk.knowledge_title} (${mk.relevance}): ${mk.explanation}`)
                  .join(' | ');
              }

              row['Oneriler'] = (res.recommendations || []).join(' | ');
              row['Konular'] = (res.topics || []).join(', ');
              row['Anahtar Kelimeler'] = (res.keywords || []).join(', ');
              row['Riskler'] = (res.risks || []).join(' | ');

              const ws = XLSX.utils.json_to_sheet([row]);
              const colWidths = Object.keys(row).map((key) => ({
                wch: Math.min(Math.max(key.length, String(row[key] || '').length) + 2, 60),
              }));
              ws['!cols'] = colWidths;
              const wb = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(wb, ws, 'Analiz Sonucu');
              const dateStr = new Date().toISOString().slice(0, 10);
              XLSX.writeFile(wb, `analiz_sonucu_${dateStr}.xlsx`);
            }} />}
          </div>

          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden sticky top-6">
              <div className="p-4 border-b border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm whitespace-nowrap">
                    <Clock className="w-4 h-4 text-teal-600 flex-shrink-0" /> Son Analizler
                  </h2>
                  <div className="relative flex-shrink-0">
                    <button
                      onClick={() => setShowHistoryExport((v) => !v)}
                      disabled={exportingHistory}
                      className="flex items-center gap-1 px-2 py-1.5 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-lg text-[10px] font-semibold hover:from-teal-600 hover:to-emerald-700 transition-all shadow-sm disabled:opacity-50 whitespace-nowrap"
                      title="Tum analizleri indir"
                    >
                      {exportingHistory ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          {exportProgress
                            ? `${exportProgress.loaded}/${exportProgress.total}`
                            : '...'}
                        </>
                      ) : (
                        <>
                          <Download className="w-3 h-3" />
                          Tumu{totalAnalysesCount > 0 ? ` (${totalAnalysesCount})` : ''}
                        </>
                      )}
                    </button>
                    {showHistoryExport && !exportingHistory && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setShowHistoryExport(false)}
                        />
                        <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                          <button
                            onClick={() => exportAllHistory('xlsx')}
                            className="w-full px-4 py-2.5 text-left hover:bg-emerald-50 transition-colors flex items-center gap-3 text-sm border-b border-slate-100"
                          >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                            <div>
                              <div className="font-semibold text-slate-900">Excel (.xlsx)</div>
                              <div className="text-[10px] text-slate-500">Duzenli tablo</div>
                            </div>
                          </button>
                          <button
                            onClick={() => exportAllHistory('csv')}
                            className="w-full px-4 py-2.5 text-left hover:bg-teal-50 transition-colors flex items-center gap-3 text-sm border-b border-slate-100"
                          >
                            <FileText className="w-4 h-4 text-teal-600" />
                            <div>
                              <div className="font-semibold text-slate-900">CSV</div>
                              <div className="text-[10px] text-slate-500">Elektronik tablo</div>
                            </div>
                          </button>
                          <button
                            onClick={() => exportAllHistory('json')}
                            className="w-full px-4 py-2.5 text-left hover:bg-blue-50 transition-colors flex items-center gap-3 text-sm"
                          >
                            <FileType className="w-4 h-4 text-blue-600" />
                            <div>
                              <div className="font-semibold text-slate-900">JSON</div>
                              <div className="text-[10px] text-slate-500">Ham veri</div>
                            </div>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  <select
                    value={historyModelFilter}
                    onChange={(e) => setHistoryModelFilter(e.target.value)}
                    className="min-w-0 flex-1 text-[11px] border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50 text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-400 truncate"
                  >
                    <option value="all">Tum Modeller</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                  {historyModelFilter !== 'all' && (
                    <div className="relative flex-shrink-0">
                      <button
                        onClick={() => setShowModelExportMenu((v) => !v)}
                        disabled={exportingHistory}
                        className="flex items-center gap-1 px-2 py-1.5 bg-blue-600 text-white rounded-lg text-[10px] font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                        title="Secili modelin analizlerini indir"
                      >
                        <Download className="w-3 h-3" />
                        Indir
                      </button>
                      {showModelExportMenu && !exportingHistory && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setShowModelExportMenu(false)} />
                          <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                            <div className="px-4 py-2 bg-slate-50 border-b border-slate-100">
                              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Model Bazli Indir</p>
                              <p className="text-xs text-slate-700 font-medium truncate">{models.find(m => m.id === historyModelFilter)?.name}</p>
                            </div>
                            <button
                              onClick={() => exportModelHistory(historyModelFilter, 'xlsx')}
                              className="w-full px-4 py-2 text-left hover:bg-emerald-50 transition-colors flex items-center gap-3 text-sm border-b border-slate-100"
                            >
                              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                              <span className="text-xs font-semibold text-slate-900">Excel (.xlsx)</span>
                            </button>
                            <button
                              onClick={() => exportModelHistory(historyModelFilter, 'csv')}
                              className="w-full px-4 py-2 text-left hover:bg-teal-50 transition-colors flex items-center gap-3 text-sm border-b border-slate-100"
                            >
                              <FileText className="w-4 h-4 text-teal-600" />
                              <span className="text-xs font-semibold text-slate-900">CSV</span>
                            </button>
                            <button
                              onClick={() => exportModelHistory(historyModelFilter, 'json')}
                              className="w-full px-4 py-2 text-left hover:bg-blue-50 transition-colors flex items-center gap-3 text-sm"
                            >
                              <FileType className="w-4 h-4 text-blue-600" />
                              <span className="text-xs font-semibold text-slate-900">JSON</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
              {(() => {
                const filtered = historyModelFilter === 'all'
                  ? history
                  : history.filter(h => h.model_id === historyModelFilter);
                const modelNameMap = new Map(models.map(m => [m.id, m.name]));
                return filtered.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    {historyModelFilter === 'all' ? 'Henuz analiz yapilmamis' : 'Bu modele ait analiz bulunamadi'}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                    {filtered.map((h) => (
                      <button
                        key={h.id}
                        onClick={() => h.status !== 'processing' && setCurrentResult(h.analysis_result)}
                        className={`w-full text-left p-4 transition-colors ${h.status === 'processing' ? 'bg-teal-50/50 cursor-default' : 'hover:bg-slate-50'}`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {h.title || 'Basliksiz'}
                          </span>
                          {h.status === 'processing' ? (
                            <span className="flex items-center gap-1 px-2 py-0.5 bg-teal-100 text-teal-700 rounded-full text-[10px] font-semibold flex-shrink-0">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Analiz Ediliyor
                            </span>
                          ) : h.status === 'failed' ? (
                            <span className="flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-[10px] font-semibold flex-shrink-0">
                              <AlertCircle className="w-3 h-3" />
                              Basarisiz
                            </span>
                          ) : (
                            <SentimentBadge sentiment={h.sentiment} />
                          )}
                        </div>
                        {h.status === 'processing' ? (
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex-1 h-1 bg-teal-200 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full animate-pulse" style={{ width: '60%' }} />
                            </div>
                            <span className="text-[10px] text-teal-600">devam ediyor...</span>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 line-clamp-2">{h.summary}</p>
                        )}
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-[10px] text-slate-400">
                            {new Date(h.created_at).toLocaleString('tr-TR')}
                          </span>
                          {historyModelFilter === 'all' && modelNameMap.get(h.model_id) && (
                            <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded font-medium truncate max-w-[100px]">
                              {modelNameMap.get(h.model_id)}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultPanel({ result, durationSec, onExportExcel }: { result: any; durationSec?: number | null; onExportExcel?: () => void }) {
  const isCustom = result?.analysis_type === 'custom';

  const sentiment = String(result?.sentiment || '').toLowerCase();
  const qualityScore = Number(result?.quality_score || 0);

  const headerGradient = isCustom
    ? 'from-blue-50 to-cyan-50'
    : 'from-teal-50 to-emerald-50';
  const headerIconCls = isCustom ? 'text-blue-600' : 'text-teal-600';
  const btnCls = isCustom
    ? 'bg-blue-600 hover:bg-blue-700'
    : 'bg-emerald-600 hover:bg-emerald-700';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className={`p-5 border-b border-slate-100 bg-gradient-to-r ${headerGradient} flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <Sparkles className={`w-5 h-5 ${headerIconCls}`} /> Analiz Sonucu
          </h2>
          {durationSec != null && durationSec > 0 && (
            <span className="text-[10px] font-mono text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {durationSec >= 60
                ? `${Math.floor(durationSec / 60)}dk ${durationSec % 60}sn`
                : `${durationSec}sn`}
            </span>
          )}
        </div>
        {onExportExcel && (
          <button
            onClick={onExportExcel}
            className={`flex items-center gap-1.5 px-3 py-1.5 ${btnCls} text-white rounded-lg text-xs font-semibold transition-colors shadow-sm`}
          >
            <Download className="w-3.5 h-3.5" />
            Excel'e Aktar
          </button>
        )}
      </div>
      <div className="p-5 space-y-5">
        {result?.summary && (
          <Section title="Ozet">
            <p className="text-sm text-slate-700 leading-relaxed">{result.summary}</p>
          </Section>
        )}

        {isCustom ? (
          <CustomResultBody result={result} qualityScore={qualityScore} sentiment={sentiment} />
        ) : (
          <CampaignResultBody result={result} qualityScore={qualityScore} sentiment={sentiment} />
        )}

        {result?.recommendations?.length > 0 && (
          <Section title="Oneriler">
            <ul className="space-y-1.5">
              {result.recommendations.map((s: string, i: number) => (
                <li key={i} className="text-sm text-slate-700 flex gap-2">
                  <ChevronRight className="w-4 h-4 text-teal-500 flex-shrink-0 mt-0.5" />
                  {s}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {(result?.topics?.length > 0 || result?.keywords?.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result?.topics?.length > 0 && (
              <Section title="Konular">
                <div className="flex flex-wrap gap-1.5">
                  {result.topics.map((t: string, i: number) => (
                    <span key={i} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs">{t}</span>
                  ))}
                </div>
              </Section>
            )}
            {result?.keywords?.length > 0 && (
              <Section title="Anahtar Kelimeler">
                <div className="flex flex-wrap gap-1.5">
                  {result.keywords.map((k: string, i: number) => (
                    <span key={i} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs">{k}</span>
                  ))}
                </div>
              </Section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function CustomResultBody({ result, qualityScore, sentiment }: { result: any; qualityScore: number; sentiment: string }) {
  const categoryColors: Record<string, string> = {
    hafif: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    agir: 'bg-red-100 text-red-800 border-red-200',
    sert: 'bg-orange-100 text-orange-800 border-orange-200',
    aci: 'bg-amber-100 text-amber-800 border-amber-200',
    'rahatsiz edici': 'bg-rose-100 text-rose-800 border-rose-200',
    pozitif: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    negatif: 'bg-red-100 text-red-800 border-red-200',
    notr: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const getCategoryCls = (cat: string) => {
    const lower = (cat || '').toLowerCase();
    for (const key of Object.keys(categoryColors)) {
      if (lower.includes(key)) return categoryColors[key];
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <ScoreCard label="Kalite Skoru" value={qualityScore} max={100} color="teal" />
        <SentimentCard sentiment={sentiment} />
      </div>

      {result?.intent && (
        <Section title="Musteri Niyeti" icon={Target}>
          <p className="text-sm text-slate-700">{result.intent}</p>
        </Section>
      )}

      {result?.outcome && (
        <Section title="Sonuc">
          <p className="text-sm text-slate-700">{result.outcome}</p>
        </Section>
      )}

      {result?.pattern_detected && (
        <div className="border-2 border-amber-200 rounded-2xl overflow-hidden bg-gradient-to-br from-amber-50/50 to-orange-50/30">
          <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-orange-500 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-white" />
            <h3 className="font-bold text-white">Tespit Edilen Oruntu</h3>
          </div>
          <div className="p-5">
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">{result.pattern_detected}</p>
          </div>
        </div>
      )}

      {result?.labels?.length > 0 && (
        <div className="border-2 border-blue-200 rounded-2xl overflow-hidden bg-gradient-to-br from-blue-50/50 to-cyan-50/30">
          <div className="px-5 py-4 bg-gradient-to-r from-blue-600 to-cyan-600">
            <h3 className="font-bold text-white flex items-center gap-2">
              <Target className="w-5 h-5" /> Etiketler
            </h3>
          </div>
          <div className="p-5 space-y-2">
            {result.labels.map((lbl: any, i: number) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-sm font-bold text-slate-900">{lbl.label}</span>
                  {lbl.value && (
                    <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold border flex-shrink-0 ${getCategoryCls(lbl.value)}`}>
                      {lbl.value}
                    </span>
                  )}
                </div>
                {lbl.explanation && (
                  <p className="text-xs text-slate-600 leading-relaxed">{lbl.explanation}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {result?.customer_responses?.length > 0 && (
        <div className="border-2 border-cyan-200 rounded-2xl overflow-hidden bg-gradient-to-br from-cyan-50/50 to-blue-50/30">
          <div className="px-5 py-4 bg-gradient-to-r from-cyan-600 to-blue-600">
            <h3 className="font-bold text-white flex items-center gap-2">
              <MessageSquareQuote className="w-5 h-5" /> Musteri Cevaplari
            </h3>
          </div>
          <div className="p-5 space-y-3">
            {result.customer_responses.map((cr: any, i: number) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Soru / Konu</p>
                    <p className="text-sm font-medium text-slate-900">{cr.question}</p>
                  </div>
                  {cr.category && (
                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold border flex-shrink-0 ${getCategoryCls(cr.category)}`}>
                      {cr.category}
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  <div className="bg-slate-50 rounded-lg px-4 py-3 relative before:content-[''] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-blue-500 before:rounded-l-lg">
                    <p className="text-xs font-semibold text-slate-500 mb-1">Orijinal Cevap</p>
                    <p className="text-sm text-slate-700 italic">"{cr.answer}"</p>
                  </div>
                  {cr.corrected_answer && cr.corrected_answer !== cr.answer && (
                    <div className="bg-emerald-50 rounded-lg px-4 py-3 relative before:content-[''] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-emerald-500 before:rounded-l-lg">
                      <p className="text-xs font-semibold text-emerald-700 mb-1">Duzeltilmis Cevap</p>
                      <p className="text-sm text-slate-700">{cr.corrected_answer}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result?.detailed_commentary && (
        <Section title="Detayli Yorum" icon={Lightbulb}>
          <div className="bg-slate-50 rounded-xl p-4">
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">{result.detailed_commentary}</p>
          </div>
        </Section>
      )}

      {result?.matched_knowledge_items?.length > 0 && (
        <Section title="Eslesen Bilgi Bankasi" icon={BookOpen}>
          <div className="space-y-2">
            {result.matched_knowledge_items.map((item: any, i: number) => {
              const relColors: Record<string, string> = {
                high: 'bg-emerald-100 text-emerald-800 border-emerald-200',
                medium: 'bg-amber-100 text-amber-800 border-amber-200',
                low: 'bg-slate-100 text-slate-600 border-slate-200',
              };
              const relCls = relColors[item.relevance] || relColors.low;
              return (
                <div key={i} className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-sm font-semibold text-slate-900">{item.knowledge_title}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border flex-shrink-0 ${relCls}`}>
                      {item.relevance === 'high' ? 'Yuksek' : item.relevance === 'medium' ? 'Orta' : 'Dusuk'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.explanation}</p>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {result?.findings?.length > 0 && (
        <Section title="Tespitler">
          <ul className="space-y-1.5">
            {result.findings.map((f: string, i: number) => (
              <li key={i} className="text-sm text-slate-700 flex gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                {f}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {result?.risks?.length > 0 && (
        <Section title="Riskler" icon={ShieldAlert}>
          <ul className="space-y-1.5">
            {result.risks.map((r: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                <ShieldAlert className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                {r}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function CampaignResultBody({ result, qualityScore, sentiment }: { result: any; qualityScore: number; sentiment: string }) {
  const alignScore = Number(result?.campaign_alignment?.alignment_score || 0);
  const cca = result?.customer_campaign_analysis;
  const campaignScore = Number(cca?.campaign_opportunity_score || 0);

  const opportunityTypeLabels: Record<string, { label: string; cls: string }> = {
    existing_interest: { label: 'Mevcut Ilgi', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    upsell_potential: { label: 'Upsell Firsati', cls: 'bg-blue-100 text-blue-800 border-blue-200' },
    retention_risk: { label: 'Kayip Riski', cls: 'bg-red-100 text-red-800 border-red-200' },
    new_lead: { label: 'Yeni Lead', cls: 'bg-teal-100 text-teal-800 border-teal-200' },
    complaint_resolution: { label: 'Sikayet Cozumu', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
    no_opportunity: { label: 'Firsat Yok', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  };
  const oppType = opportunityTypeLabels[cca?.campaign_opportunity_type] || opportunityTypeLabels.no_opportunity;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <ScoreCard label="Kalite Skoru" value={qualityScore} max={100} color="teal" />
        <ScoreCard label="Kampanya Uyumu" value={alignScore} max={100} color="emerald" />
        <ScoreCard label="Kampanya Firsati" value={campaignScore} max={100} color="teal" />
        <SentimentCard sentiment={sentiment} />
      </div>

      {result?.intent && (
        <Section title="Musteri Niyeti" icon={Target}>
          <p className="text-sm text-slate-700">{result.intent}</p>
        </Section>
      )}

      {result?.outcome && (
        <Section title="Sonuc">
          <p className="text-sm text-slate-700">{result.outcome}</p>
        </Section>
      )}

      {cca && (
        <div className="border-2 border-teal-200 rounded-2xl overflow-hidden bg-gradient-to-br from-teal-50/50 to-emerald-50/30">
          <div className="px-5 py-4 bg-gradient-to-r from-teal-600 to-emerald-600 flex items-center justify-between">
            <h3 className="font-bold text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5" /> Kampanya Istihbarat Raporu
            </h3>
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-1 rounded-md text-xs font-bold border ${oppType.cls}`}>
                {oppType.label}
              </span>
              {cca.campaign_mentions_detected && (
                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-white/20 text-white border border-white/30">
                  Kampanya Tespiti Var
                </span>
              )}
            </div>
          </div>

          <div className="p-5 space-y-5">
            {cca.detailed_commentary && (
              <div className="bg-white rounded-xl border border-teal-100 p-4">
                <h4 className="text-xs font-semibold text-teal-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" /> Detayli Yorum
                </h4>
                <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {cca.detailed_commentary}
                </p>
              </div>
            )}

            {cca.customer_exact_phrases?.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <MessageSquareQuote className="w-3.5 h-3.5" /> Musterinin Kampanya Ifadeleri
                </h4>
                <div className="space-y-2">
                  {cca.customer_exact_phrases.map((phrase: string, i: number) => (
                    <div
                      key={i}
                      className="bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm text-slate-700 italic relative before:content-[''] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-teal-500 before:rounded-l-lg"
                    >
                      "{phrase}"
                    </div>
                  ))}
                </div>
              </div>
            )}

            {cca.matched_knowledge_items?.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" /> Eslesen Bilgi Bankasi Ogeler
                </h4>
                <div className="space-y-2">
                  {cca.matched_knowledge_items.map((item: any, i: number) => {
                    const relColors: Record<string, string> = {
                      high: 'bg-emerald-100 text-emerald-800 border-emerald-200',
                      medium: 'bg-amber-100 text-amber-800 border-amber-200',
                      low: 'bg-slate-100 text-slate-600 border-slate-200',
                    };
                    const relCls = relColors[item.relevance] || relColors.low;
                    return (
                      <div key={i} className="bg-white border border-slate-200 rounded-xl p-4">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className="text-sm font-semibold text-slate-900">{item.knowledge_title}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border flex-shrink-0 ${relCls}`}>
                            {item.relevance === 'high' ? 'Yuksek' : item.relevance === 'medium' ? 'Orta' : 'Dusuk'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{item.explanation}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {cca.recommended_actions?.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" /> Onerilen Aksiyonlar
                </h4>
                <ul className="space-y-1.5">
                  {cca.recommended_actions.map((a: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-700 bg-white border border-slate-100 rounded-lg px-3 py-2">
                      <Zap className="w-4 h-4 text-teal-500 flex-shrink-0 mt-0.5" />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {cca.risk_factors?.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" /> Risk Faktorleri
                </h4>
                <ul className="space-y-1.5">
                  {cca.risk_factors.map((r: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                      <ShieldAlert className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {result?.campaign_alignment?.matched_campaigns?.length > 0 && (
        <Section title="Eslesen Kampanyalar">
          <div className="flex flex-wrap gap-2">
            {result.campaign_alignment.matched_campaigns.map((c: string, i: number) => (
              <span key={i} className="px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded-md text-xs font-medium">
                {c}
              </span>
            ))}
          </div>
          {result.campaign_alignment.details && (
            <p className="text-xs text-slate-600 mt-2">{result.campaign_alignment.details}</p>
          )}
        </Section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {result?.strengths?.length > 0 && (
          <Section title="Guclu Yonler">
            <ul className="space-y-1.5">
              {result.strengths.map((s: string, i: number) => (
                <li key={i} className="text-sm text-slate-700 flex gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                  {s}
                </li>
              ))}
            </ul>
          </Section>
        )}
        {result?.weaknesses?.length > 0 && (
          <Section title="Gelistirilmesi Gerekenler">
            <ul className="space-y-1.5">
              {result.weaknesses.map((s: string, i: number) => (
                <li key={i} className="text-sm text-slate-700 flex gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                  {s}
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: any;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {title}
      </h3>
      {children}
    </div>
  );
}

function ScoreCard({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const colors: Record<string, string> = {
    teal: 'from-teal-500 to-emerald-600',
    emerald: 'from-emerald-500 to-teal-600',
  };
  return (
    <div className="p-4 border border-slate-200 rounded-xl">
      <div className="text-xs text-slate-500 mb-1">{label}</div>
      <div className="text-2xl font-bold text-slate-900 mb-2">
        {value.toFixed(0)}
        <span className="text-sm text-slate-400 font-normal">/{max}</span>
      </div>
      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full bg-gradient-to-r ${colors[color]} transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function SentimentCard({ sentiment }: { sentiment: string }) {
  const cfg: Record<string, { label: string; cls: string; icon: any }> = {
    positive: {
      label: 'Pozitif',
      cls: 'from-emerald-500 to-teal-600 text-white',
      icon: TrendingUp,
    },
    negative: { label: 'Negatif', cls: 'from-red-500 to-rose-600 text-white', icon: TrendingDown },
    neutral: { label: 'Notr', cls: 'from-slate-400 to-slate-500 text-white', icon: Minus },
  };
  const v = cfg[sentiment] || cfg.neutral;
  const Icon = v.icon;
  return (
    <div className={`p-4 rounded-xl bg-gradient-to-br ${v.cls} flex flex-col justify-center`}>
      <div className="text-xs opacity-90 mb-1">Duygu Durumu</div>
      <div className="flex items-center gap-2">
        <Icon className="w-5 h-5" />
        <span className="text-xl font-bold">{v.label}</span>
      </div>
    </div>
  );
}

function SentimentBadge({ sentiment }: { sentiment: string }) {
  const s = String(sentiment || '').toLowerCase();
  const cfg: Record<string, string> = {
    positive: 'bg-emerald-100 text-emerald-700',
    negative: 'bg-red-100 text-red-700',
    neutral: 'bg-slate-100 text-slate-600',
  };
  if (!cfg[s]) return null;
  return (
    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${cfg[s]} flex-shrink-0`}>
      {s.toUpperCase()}
    </span>
  );
}
