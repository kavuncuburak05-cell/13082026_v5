import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Upload, ArrowRight, Copy, CheckCircle2, AlertCircle, Loader2, Sparkles, Cpu, BookOpen, Clock, Eye, ThumbsUp, ThumbsDown, Gauge, FileText } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Correction {
  original: string;
  corrected: string;
  position: number;
  rule: string;
  category: string;
  approved?: boolean;
}

interface NormalizationResult {
  outputText: string;
  corrections: Correction[];
  metrics: {
    totalErrors: number;
    vowelHarmonyErrors: number;
    consonantErrors: number;
    punctuationErrors: number;
    capitalizationErrors: number;
    conjunctionErrors: number;
    spellingErrors: number;
  };
  sessionId?: string;
  processingTime?: number;
  qualityScore?: number;
}

function calculateQualityScore(inputText: string, corrections: Correction[]): number {
  if (!inputText.trim()) return 100;
  const words = inputText.split(/\s+/).filter(Boolean).length;
  if (words === 0) return 100;
  const errorRate = corrections.length / words;
  const score = Math.max(0, Math.round(100 - (errorRate * 150)));
  return score;
}

function renderDiffView(original: string, corrections: Correction[]): JSX.Element[] {
  if (corrections.length === 0) return [<span key="0">{original}</span>];

  const sorted = [...corrections].sort((a, b) => (a.position || 0) - (b.position || 0));
  const parts: JSX.Element[] = [];
  let lastIndex = 0;

  sorted.forEach((c, i) => {
    const pos = original.toLowerCase().indexOf(c.original.toLowerCase(), lastIndex);
    if (pos === -1) return;

    if (pos > lastIndex) {
      parts.push(<span key={`t-${i}`}>{original.slice(lastIndex, pos)}</span>);
    }
    parts.push(
      <span key={`d-${i}`} className="relative inline-block group">
        <span className="bg-red-100 text-red-600 line-through px-0.5 rounded">{original.slice(pos, pos + c.original.length)}</span>
        <span className="bg-emerald-100 text-emerald-700 font-semibold px-0.5 rounded ml-0.5">{c.corrected}</span>
      </span>
    );
    lastIndex = pos + c.original.length;
  });

  if (lastIndex < original.length) {
    parts.push(<span key="end">{original.slice(lastIndex)}</span>);
  }

  return parts;
}

export default function SanormalizAnalyze() {
  const navigate = useNavigate();
  const [inputText, setInputText] = useState('');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('manual');
  const [mode, setMode] = useState<'basic' | 'llm' | 'dictionary'>('basic');
  const [provider, setProvider] = useState('');
  const [result, setResult] = useState<NormalizationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'result' | 'diff'>('result');
  const [approvalMode, setApprovalMode] = useState(false);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleAnalyze = async () => {
    if (!inputText.trim()) {
      setError('Lutfen analiz edilecek metin girin.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);
    setApprovalMode(false);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Oturum bulunamadi');

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'normalize',
          text: inputText,
          mode,
          provider: mode === 'llm' ? provider : undefined,
          source,
          title: title || `Analiz ${new Date().toLocaleDateString('tr-TR')}`,
        }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      const qualityScore = calculateQualityScore(inputText, data.corrections || []);
      const enrichedResult = { ...data, qualityScore };
      setResult(enrichedResult);
      setCorrections((data.corrections || []).map((c: Correction) => ({ ...c, approved: true })));
    } catch (err: any) {
      setError(err.message || 'Analiz sirasinda hata olustu');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (result?.outputText) {
      navigator.clipboard.writeText(result.outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      setInputText(text);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
    };
    reader.readAsText(file);
  };

  const toggleApproval = (index: number) => {
    setCorrections(prev => prev.map((c, i) => i === index ? { ...c, approved: !c.approved } : c));
  };

  const applyApprovedCorrections = () => {
    let text = inputText;
    const approved = corrections.filter(c => c.approved);
    const sorted = [...approved].sort((a, b) => (b.position || 0) - (a.position || 0));
    for (const c of sorted) {
      const pos = text.toLowerCase().indexOf(c.original.toLowerCase());
      if (pos !== -1) {
        text = text.slice(0, pos) + c.corrected + text.slice(pos + c.original.length);
      }
    }
    if (result) {
      setResult({ ...result, outputText: text, corrections: approved });
    }
    setApprovalMode(false);
  };

  const addToDictionary = async (correction: Correction) => {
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
        body: JSON.stringify({
          action: 'add_dictionary',
          word: correction.original,
          correct_form: correction.corrected,
          category: correction.category || 'spelling',
        }),
      });
    } catch {}
  };

  const categoryLabels: Record<string, { label: string; dotColor: string }> = {
    vowel_harmony: { label: 'Unlu Uyumu', dotColor: 'bg-rose-500' },
    consonant_mutation: { label: 'Unsuz Degisimi', dotColor: 'bg-orange-500' },
    spelling: { label: 'Yazim', dotColor: 'bg-amber-500' },
    punctuation: { label: 'Noktalama', dotColor: 'bg-sky-500' },
    capitalization: { label: 'Buyuk/Kucuk Harf', dotColor: 'bg-cyan-500' },
    conjunction: { label: 'Baglac', dotColor: 'bg-emerald-500' },
    suffix: { label: 'Ek Hatasi', dotColor: 'bg-teal-500' },
  };

  const sampleTexts = [
    'bende toplantiya geldim ama kimse yokdu herseyi hazirlamistim nasi olcak bilmiyorum',
    'musteri bizi aradi ve siparisini iptal etmek istedigini soyledi burda bir sorun var',
    'gelicek hafta toplanti yapacaz projeyi bitirmemiz lazim yoksa patron kizacak bize',
  ];

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
    if (score >= 60) return 'text-amber-600 bg-amber-50 border-amber-200';
    return 'text-red-600 bg-red-50 border-red-200';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 90) return 'Mukemmel';
    if (score >= 80) return 'Iyi';
    if (score >= 60) return 'Orta';
    if (score >= 40) return 'Zayif';
    return 'Cok Zayif';
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Metin Analizi</h1>
          <p className="text-slate-500 text-sm mt-1">STT ciktisini yapistirin veya dosya yukleyin, hatalari otomatik tespit edin</p>
        </div>
        <button
          onClick={() => navigate('/sanormaliz/batch')}
          className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors border border-slate-200"
        >
          <FileText className="w-4 h-4" />
          Toplu Analiz
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Panel */}
        <div className="space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Baslik</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Analiz basligi..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Kaynak</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
                >
                  <option value="manual">Manuel Giris</option>
                  <option value="vapi">VAPI</option>
                  <option value="whisper">Whisper</option>
                  <option value="google_stt">Google STT</option>
                  <option value="azure_stt">Azure STT</option>
                  <option value="api">API</option>
                  <option value="other">Diger</option>
                </select>
              </div>
            </div>

            {/* Mode Selection */}
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-2 block">Analiz Modu</label>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => setMode('basic')}
                  className={`flex items-center gap-2.5 px-3 py-3 rounded-xl border-2 text-sm font-medium transition-all ${
                    mode === 'basic'
                      ? 'bg-sky-50 border-sky-400 text-sky-700 shadow-sm'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Cpu className="w-4 h-4 flex-shrink-0" />
                  <div className="text-left">
                    <p className="font-semibold text-xs">Kural Tabanli</p>
                    <p className="text-[10px] opacity-70 mt-0.5">Hizli, yerel kurallar</p>
                  </div>
                </button>
                <button
                  onClick={() => setMode('dictionary')}
                  className={`flex items-center gap-2.5 px-3 py-3 rounded-xl border-2 text-sm font-medium transition-all ${
                    mode === 'dictionary'
                      ? 'bg-amber-50 border-amber-400 text-amber-700 shadow-sm'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <BookOpen className="w-4 h-4 flex-shrink-0" />
                  <div className="text-left">
                    <p className="font-semibold text-xs">Sozluk</p>
                    <p className="text-[10px] opacity-70 mt-0.5">Ozel sozluk ile duzelt</p>
                  </div>
                </button>
                <button
                  onClick={() => setMode('llm')}
                  className={`flex items-center gap-2.5 px-3 py-3 rounded-xl border-2 text-sm font-medium transition-all ${
                    mode === 'llm'
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-700 shadow-sm'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Sparkles className="w-4 h-4 flex-shrink-0" />
                  <div className="text-left">
                    <p className="font-semibold text-xs">AI Destekli</p>
                    <p className="text-[10px] opacity-70 mt-0.5">Derin dilbilgisi</p>
                  </div>
                </button>
              </div>
            </div>

            {mode === 'llm' && (
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">AI Saglayici</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
                >
                  <option value="">Otomatik (en uygun)</option>
                  <option value="groq">Groq (Hizli)</option>
                  <option value="gemini">Gemini</option>
                  <option value="openai">OpenAI</option>
                </select>
              </div>
            )}

            {/* Text Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-600">Metin</label>
                <label className="flex items-center gap-1.5 text-xs text-sky-600 hover:text-sky-700 cursor-pointer font-medium transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  Dosya Yukle (.txt, .srt, .vtt, .csv)
                  <input ref={fileRef} type="file" accept=".txt,.srt,.vtt,.csv" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="STT ciktisi metni buraya yapistirin..."
                rows={8}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 resize-none font-mono leading-relaxed transition-all"
              />
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-xs text-slate-400">{inputText.length} karakter</span>
                <span className="text-xs text-slate-400">{inputText.split(/\s+/).filter(Boolean).length} kelime</span>
              </div>
            </div>

            {/* Sample texts */}
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">Ornek Metinler</p>
              <div className="space-y-2">
                {sampleTexts.map((text, i) => (
                  <button
                    key={i}
                    onClick={() => setInputText(text)}
                    className="block w-full text-left text-xs text-slate-500 hover:text-sky-600 bg-slate-50 hover:bg-sky-50 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-sky-200 truncate transition-all"
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl">
                <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                <p className="text-xs text-red-700 font-medium">{error}</p>
              </div>
            )}

            <button
              onClick={handleAnalyze}
              disabled={loading || !inputText.trim()}
              className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl font-semibold transition-all text-sm shadow-sm hover:shadow-md disabled:shadow-none"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analiz ediliyor...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  Analiz Et
                </>
              )}
            </button>
          </div>
        </div>

        {/* Output Panel */}
        <div className="space-y-5">
          {result ? (
            <>
              {/* Quality Score */}
              <div className={`border rounded-2xl p-5 shadow-sm flex items-center justify-between ${getScoreColor(result.qualityScore || 0)}`}>
                <div className="flex items-center gap-3">
                  <Gauge className="w-6 h-6" />
                  <div>
                    <p className="text-xs font-medium opacity-80">Kalite Skoru</p>
                    <p className="text-2xl font-bold">{result.qualityScore}/100</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{getScoreLabel(result.qualityScore || 0)}</p>
                  <p className="text-xs opacity-70">{result.corrections.length} hata tespit edildi</p>
                </div>
              </div>

              {/* View Toggle */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setViewMode('result')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    viewMode === 'result' ? 'bg-sky-100 text-sky-700' : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Sonuc
                </button>
                <button
                  onClick={() => setViewMode('diff')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    viewMode === 'diff' ? 'bg-sky-100 text-sky-700' : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Diff Gorunumu
                </button>
                <button
                  onClick={() => { setApprovalMode(!approvalMode); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ml-auto ${
                    approvalMode ? 'bg-amber-100 text-amber-700' : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  Onayla/Reddet
                </button>
              </div>

              {/* Diff View */}
              {viewMode === 'diff' && (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-sky-500" />
                    Karsilastirma Gorunumu
                  </h3>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap font-mono">
                      {renderDiffView(inputText, result.corrections)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 mt-3">
                    <span className="flex items-center gap-1.5 text-xs text-red-500">
                      <span className="w-3 h-3 bg-red-100 border border-red-300 rounded" />
                      Kaldirilan
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-emerald-600">
                      <span className="w-3 h-3 bg-emerald-100 border border-emerald-300 rounded" />
                      Eklenen
                    </span>
                  </div>
                </div>
              )}

              {/* Result View */}
              {viewMode === 'result' && (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      Duzeltilmis Metin
                    </h3>
                    <button
                      onClick={handleCopy}
                      className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-sky-600 font-medium transition-colors"
                    >
                      {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Kopyalandi' : 'Kopyala'}
                    </button>
                  </div>
                  <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4">
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {result.outputText}
                    </p>
                  </div>
                  {result.processingTime && (
                    <p className="text-xs text-slate-400 mt-2.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Islem suresi: {result.processingTime}ms
                    </p>
                  )}
                </div>
              )}

              {/* Human-in-the-Loop Approval */}
              {approvalMode && corrections.length > 0 && (
                <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-semibold text-amber-800 mb-4 flex items-center gap-2">
                    <ThumbsUp className="w-4 h-4" />
                    Duzeltmeleri Onayla / Reddet
                  </h3>
                  <p className="text-xs text-slate-500 mb-3">Her duzeltmeyi tek tek onaylayabilir veya reddedebilirsiniz. Reddedilenler uygulanmaz.</p>
                  <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                    {corrections.map((c, i) => (
                      <div key={i} className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${c.approved ? 'bg-emerald-50/50 border-emerald-200' : 'bg-red-50/50 border-red-200'}`}>
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${categoryLabels[c.category]?.dotColor || 'bg-slate-400'}`} />
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="text-xs line-through text-red-500 font-mono">{c.original}</span>
                          <ArrowRight className="w-3 h-3 text-slate-400 flex-shrink-0" />
                          <span className="text-xs text-emerald-600 font-semibold font-mono">{c.corrected}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => addToDictionary(c)}
                            className="p-1.5 hover:bg-sky-100 rounded-lg transition-colors"
                            title="Sozluge Ekle"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-sky-500" />
                          </button>
                          <button
                            onClick={() => toggleApproval(i)}
                            className={`p-1.5 rounded-lg transition-colors ${c.approved ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-500'}`}
                          >
                            {c.approved ? <ThumbsUp className="w-3.5 h-3.5" /> : <ThumbsDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={applyApprovedCorrections}
                    className="w-full mt-4 flex items-center justify-center gap-2 px-4 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-semibold text-sm transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Onaylanan Duzeltmeleri Uygula ({corrections.filter(c => c.approved).length}/{corrections.length})
                  </button>
                </div>
              )}

              {/* Metrics */}
              {!approvalMode && (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-800 mb-4">Hata Dagilimi</h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {Object.entries(result.metrics).filter(([k]) => k !== 'totalErrors').map(([key, val]) => {
                      const catKey = key.replace('Errors', '');
                      const cat = categoryLabels[catKey];
                      return (
                        <div key={key} className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-100">
                          <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${cat?.dotColor || 'bg-slate-400'}`} />
                            <span className="text-xs text-slate-600">{cat?.label || catKey}</span>
                          </div>
                          <span className={`text-xs font-bold ${val > 0 ? 'text-slate-800' : 'text-slate-300'}`}>{val}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex items-center justify-between px-4 py-3 bg-sky-50 border border-sky-100 rounded-xl">
                    <span className="text-sm font-semibold text-sky-700">Toplam Hata</span>
                    <span className="text-xl font-bold text-sky-700">{result.metrics.totalErrors}</span>
                  </div>
                </div>
              )}

              {/* Corrections List (when not in approval mode) */}
              {!approvalMode && result.corrections.length > 0 && (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-800 mb-4">
                    Duzeltmeler ({result.corrections.length})
                  </h3>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {result.corrections.map((c, i) => (
                      <div key={i} className="flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-xl border border-slate-100">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${categoryLabels[c.category]?.dotColor || 'bg-slate-400'}`} />
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="text-xs line-through text-red-500 font-mono">{c.original}</span>
                          <ArrowRight className="w-3 h-3 text-slate-400 flex-shrink-0" />
                          <span className="text-xs text-emerald-600 font-semibold font-mono">{c.corrected}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 flex-shrink-0 max-w-[120px] truncate">{c.rule}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.sessionId && (
                <button
                  onClick={() => navigate(`/sanormaliz/results/${result.sessionId}`)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors"
                >
                  Detayli Sonucu Gor
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </>
          ) : (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-14 text-center shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center mx-auto mb-4">
                <Gauge className="w-8 h-8 text-slate-300" />
              </div>
              <h3 className="text-sm font-semibold text-slate-600 mb-1">Sonuc Alani</h3>
              <p className="text-xs text-slate-400 max-w-[200px] mx-auto">
                Sol panelden metin girisi yapip "Analiz Et" butonuna tiklayin
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
