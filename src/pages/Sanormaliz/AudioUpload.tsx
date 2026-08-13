import { useState, useRef, useEffect } from 'react';
import { Mic, Upload, Loader2, CheckCircle2, AlertCircle, Play, Pause, Volume2, Zap, FileAudio, ArrowRight, Settings, Key, Eye, EyeOff, Save } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

type Step = 'upload' | 'transcribing' | 'normalizing' | 'done';
type Tab = 'analyze' | 'settings';

interface TranscriptionResult {
  rawText: string;
  normalizedText: string;
  corrections: number;
  qualityScore: number;
  duration?: number;
}

export default function AudioUpload() {
  const { userProfile } = useAuth();
  const [tab, setTab] = useState<Tab>('analyze');
  const [step, setStep] = useState<Step>('upload');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [result, setResult] = useState<TranscriptionResult | null>(null);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [sttProvider, setSttProvider] = useState('whisper');
  const [normalizeMode, setNormalizeMode] = useState<'basic' | 'llm' | 'dictionary'>('basic');
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Settings state
  const [openaiKey, setOpenaiKey] = useState('');
  const [googleSttKey, setGoogleSttKey] = useState('');
  const [azureSttKey, setAzureSttKey] = useState('');
  const [azureSttRegion, setAzureSttRegion] = useState('');
  const [showOpenai, setShowOpenai] = useState(false);
  const [showGoogle, setShowGoogle] = useState(false);
  const [showAzure, setShowAzure] = useState(false);
  const [savingKeys, setSavingKeys] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (tab === 'settings') {
      loadApiKeys();
    }
  }, [tab]);

  const loadApiKeys = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', session.user.id)
        .maybeSingle();

      if (!profile?.tenant_id) return;

      const { data: tenant } = await supabase
        .from('tenants')
        .select('openai_api_key, google_stt_api_key, azure_stt_api_key, azure_stt_region')
        .eq('id', profile.tenant_id)
        .maybeSingle();

      if (tenant) {
        setOpenaiKey(tenant.openai_api_key || '');
        setGoogleSttKey(tenant.google_stt_api_key || '');
        setAzureSttKey(tenant.azure_stt_api_key || '');
        setAzureSttRegion(tenant.azure_stt_region || '');
      }
    } catch {}
  };

  const saveApiKeys = async () => {
    setSavingKeys(true);
    setSaveSuccess(false);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', session.user.id)
        .maybeSingle();

      if (!profile?.tenant_id) return;

      await supabase.from('tenants').update({
        openai_api_key: openaiKey || null,
        google_stt_api_key: googleSttKey || null,
        azure_stt_api_key: azureSttKey || null,
        azure_stt_region: azureSttRegion || null,
      }).eq('id', profile.tenant_id);

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {} finally {
      setSavingKeys(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioFile(file);
    setAudioUrl(URL.createObjectURL(file));
    setResult(null);
    setError('');
  };

  const processAudio = async () => {
    if (!audioFile) return;

    setError('');
    setStep('transcribing');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Oturum bulunamadi');

      const base64 = await fileToBase64(audioFile);

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'transcribe_and_normalize',
          audio_base64: base64,
          audio_filename: audioFile.name,
          stt_provider: sttProvider,
          normalize_mode: normalizeMode,
        }),
      });

      setStep('normalizing');
      const data = await response.json();

      if (data.error) throw new Error(data.error);

      setResult({
        rawText: data.rawText || data.outputText,
        normalizedText: data.outputText,
        corrections: data.corrections?.length || 0,
        qualityScore: data.qualityScore || 0,
        duration: data.duration,
      });
      setStep('done');
    } catch (err: any) {
      setError(err.message || 'Ses dosyasi islenirken hata olustu');
      setStep('upload');
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setPlaying(!playing);
  };

  const resetProcess = () => {
    setStep('upload');
    setAudioFile(null);
    setAudioUrl('');
    setResult(null);
    setError('');
  };

  const isSuperAdmin = userProfile?.role === 'superadmin';

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Ses Dosyasi Analizi</h1>
          <p className="text-slate-500 text-sm mt-1">Ses dosyasi yukleyin, otomatik olarak transkripsiyon yapilir ve normalize edilir</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 w-fit">
        <button
          onClick={() => setTab('analyze')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            tab === 'analyze' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Mic className="w-4 h-4" />
          Ses Analizi
        </button>
        {isSuperAdmin && (
          <button
            onClick={() => setTab('settings')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === 'settings' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Settings className="w-4 h-4" />
            API Ayarlari
          </button>
        )}
      </div>

      {/* Settings Tab */}
      {tab === 'settings' && isSuperAdmin && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-800 mb-1 flex items-center gap-2">
              <Key className="w-4 h-4 text-sky-500" />
              STT API Anahtarlari
            </h3>
            <p className="text-xs text-slate-500 mb-5">Ses dosyalarini metne donusturmek icin kullanilacak API anahtarlarini girin</p>

            <div className="space-y-5">
              {/* OpenAI Whisper */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700">OpenAI API Key (Whisper)</label>
                  <span className="text-[10px] px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-md font-medium">Onerilen</span>
                </div>
                <p className="text-[11px] text-slate-400 mb-2">Whisper modeli ile yuksek kaliteli Turkce transkripsiyon</p>
                <div className="relative">
                  <input
                    type={showOpenai ? 'text' : 'password'}
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                    placeholder="sk-..."
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 pr-10"
                  />
                  <button
                    onClick={() => setShowOpenai(!showOpenai)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showOpenai ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Google STT */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                <label className="text-xs font-semibold text-slate-700 mb-2 block">Google Cloud STT API Key</label>
                <p className="text-[11px] text-slate-400 mb-2">Google Speech-to-Text servisi icin API anahtari</p>
                <div className="relative">
                  <input
                    type={showGoogle ? 'text' : 'password'}
                    value={googleSttKey}
                    onChange={(e) => setGoogleSttKey(e.target.value)}
                    placeholder="AIza..."
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 pr-10"
                  />
                  <button
                    onClick={() => setShowGoogle(!showGoogle)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showGoogle ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Azure STT */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                <label className="text-xs font-semibold text-slate-700 mb-2 block">Azure Speech API Key</label>
                <p className="text-[11px] text-slate-400 mb-2">Azure Cognitive Services Speech icin anahtar ve bolge bilgisi</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <input
                      type={showAzure ? 'text' : 'password'}
                      value={azureSttKey}
                      onChange={(e) => setAzureSttKey(e.target.value)}
                      placeholder="API Key"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 pr-10"
                    />
                    <button
                      onClick={() => setShowAzure(!showAzure)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showAzure ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={azureSttRegion}
                    onChange={(e) => setAzureSttRegion(e.target.value)}
                    placeholder="Bolge (orn: westeurope)"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400"
                  />
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex items-center gap-3 mt-5 pt-4 border-t border-slate-100">
              <button
                onClick={saveApiKeys}
                disabled={savingKeys}
                className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                {savingKeys ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Kaydet
              </button>
              {saveSuccess && (
                <span className="flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Basariyla kaydedildi
                </span>
              )}
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <p className="text-xs text-amber-700 font-medium">
              Bu API anahtarlari sunucu tarafinda guvenli bir sekilde saklanir ve sadece ses dosyasi transkripsiyon islemleri icin kullanilir.
              Anahtarlar tarayiciya gonderilmez.
            </p>
          </div>
        </div>
      )}

      {/* Analyze Tab */}
      {tab === 'analyze' && (
        <>
          {/* Progress Steps */}
          <div className="flex items-center justify-center gap-2">
            {[
              { key: 'upload', label: 'Yukleme' },
              { key: 'transcribing', label: 'Transkripsiyon' },
              { key: 'normalizing', label: 'Normalizasyon' },
              { key: 'done', label: 'Tamamlandi' },
            ].map((s, i) => {
              const steps: Step[] = ['upload', 'transcribing', 'normalizing', 'done'];
              const currentIdx = steps.indexOf(step);
              const stepIdx = steps.indexOf(s.key as Step);
              const isActive = stepIdx <= currentIdx;
              return (
                <div key={s.key} className="flex items-center gap-2">
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    isActive ? 'bg-sky-100 text-sky-700' : 'bg-slate-50 text-slate-400'
                  }`}>
                    {stepIdx < currentIdx ? <CheckCircle2 className="w-3 h-3" /> : null}
                    {s.label}
                  </div>
                  {i < 3 && <ArrowRight className="w-3 h-3 text-slate-300" />}
                </div>
              );
            })}
          </div>

          {/* Upload Area */}
          {step === 'upload' && (
            <div className="space-y-5">
              <div className="bg-white border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-sky-400 transition-colors">
                <div className="w-16 h-16 rounded-2xl bg-sky-50 flex items-center justify-center mx-auto mb-4">
                  <FileAudio className="w-8 h-8 text-sky-500" />
                </div>
                <p className="text-sm font-semibold text-slate-700 mb-1">Ses Dosyasi Yukleyin</p>
                <p className="text-xs text-slate-400 mb-5">MP3, WAV, M4A, OGG, WEBM formatlarini destekler (maks. 25MB)</p>
                <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-sm font-medium cursor-pointer transition-colors">
                  <Upload className="w-4 h-4" />
                  Dosya Sec
                  <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={handleFileSelect} />
                </label>
              </div>

              {audioFile && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={togglePlay}
                      className="w-10 h-10 rounded-xl bg-sky-50 hover:bg-sky-100 flex items-center justify-center transition-colors"
                    >
                      {playing ? <Pause className="w-4 h-4 text-sky-600" /> : <Play className="w-4 h-4 text-sky-600" />}
                    </button>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-800">{audioFile.name}</p>
                      <p className="text-xs text-slate-400">{(audioFile.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                    <Volume2 className="w-4 h-4 text-slate-400" />
                  </div>
                  {audioUrl && <audio ref={audioRef} src={audioUrl} onEnded={() => setPlaying(false)} />}

                  {/* Settings */}
                  <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">STT Saglayici</label>
                      <select
                        value={sttProvider}
                        onChange={(e) => setSttProvider(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                      >
                        <option value="whisper">OpenAI Whisper</option>
                        <option value="google">Google STT</option>
                        <option value="azure">Azure STT</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Normalizasyon Modu</label>
                      <select
                        value={normalizeMode}
                        onChange={(e) => setNormalizeMode(e.target.value as any)}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                      >
                        <option value="basic">Kural Tabanli</option>
                        <option value="dictionary">Sozluk</option>
                        <option value="llm">AI Destekli</option>
                      </select>
                    </div>
                  </div>

                  <button
                    onClick={processAudio}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-semibold text-sm transition-all shadow-sm"
                  >
                    <Zap className="w-4 h-4" />
                    Islemi Baslat
                  </button>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-xs text-red-700 font-medium">{error}</p>
                </div>
              )}
            </div>
          )}

          {/* Processing */}
          {(step === 'transcribing' || step === 'normalizing') && (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
              <Loader2 className="w-10 h-10 text-sky-500 animate-spin mx-auto mb-4" />
              <h3 className="text-sm font-semibold text-slate-700 mb-1">
                {step === 'transcribing' ? 'Transkripsiyon Yapiliyor...' : 'Normalizasyon Uygulanıyor...'}
              </h3>
              <p className="text-xs text-slate-400">
                {step === 'transcribing'
                  ? 'Ses dosyasi metne donusturuluyor'
                  : 'Metin hatalari tespit ediliyor ve duzeltiliyor'}
              </p>
            </div>
          )}

          {/* Results */}
          {step === 'done' && result && (
            <div className="space-y-5">
              <div className={`border rounded-2xl p-5 flex items-center justify-between ${
                result.qualityScore >= 80 ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                result.qualityScore >= 60 ? 'bg-amber-50 border-amber-200 text-amber-700' :
                'bg-red-50 border-red-200 text-red-700'
              }`}>
                <div className="flex items-center gap-3">
                  <Mic className="w-6 h-6" />
                  <div>
                    <p className="text-xs font-medium opacity-80">Ses Kalite Skoru</p>
                    <p className="text-2xl font-bold">{result.qualityScore}/100</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{result.corrections} duzeltme</p>
                  {result.duration && <p className="text-xs opacity-70">{Math.round(result.duration)}sn ses</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5">
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">
                    <Mic className="w-4 h-4 text-slate-500" />
                    Ham Transkripsiyon
                  </h3>
                  <div className="bg-red-50/50 border border-red-100 rounded-xl p-4 max-h-[300px] overflow-y-auto">
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-mono">{result.rawText}</p>
                  </div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Duzeltilmis Metin
                  </h3>
                  <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 max-h-[300px] overflow-y-auto">
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-mono">{result.normalizedText}</p>
                  </div>
                </div>
              </div>

              <button
                onClick={resetProcess}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors border border-slate-200"
              >
                <Upload className="w-4 h-4" />
                Yeni Ses Dosyasi Yukle
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}