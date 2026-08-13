import { useState, useEffect, useRef, useCallback } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import {
  TrendingUp, TrendingDown, Minus, Activity,
  Brain, Shield, Zap, Heart, BarChart3, ChevronDown, ChevronUp,
  AlertCircle, Wifi, WifiOff
} from 'lucide-react';

interface VoiceMetrics {
  sentiment: number;
  confidence: number;
  stress: number;
  energy: number;
  engagement: number;
  dominantEmotion: string;
  topEmotions: { name: string; score: number }[];
}

interface MetricHistory {
  timestamp: number;
  sentiment: number;
  confidence: number;
  stress: number;
  energy: number;
  engagement: number;
}

interface Props {
  volume: number;
  isSpeaking: boolean;
  isConnected: boolean;
  transcript: { role: string; text: string }[];
}

const HISTORY_MAX = 60;
const ANALYSIS_INTERVAL_MS = 3500;

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val));
}

function lerp(current: number, target: number, speed: number) {
  return current + (target - current) * speed;
}

function getMetricColor(value: number, type: 'sentiment' | 'confidence' | 'stress' | 'energy' | 'engagement') {
  if (type === 'stress') {
    if (value > 0.7) return { text: 'text-red-400', bg: 'bg-red-500', glow: 'shadow-red-500/30' };
    if (value > 0.4) return { text: 'text-amber-400', bg: 'bg-amber-500', glow: 'shadow-amber-500/30' };
    return { text: 'text-emerald-400', bg: 'bg-emerald-500', glow: 'shadow-emerald-500/30' };
  }
  if (type === 'sentiment') {
    if (value > 0.3) return { text: 'text-emerald-400', bg: 'bg-emerald-500', glow: 'shadow-emerald-500/30' };
    if (value < -0.3) return { text: 'text-red-400', bg: 'bg-red-500', glow: 'shadow-red-500/30' };
    return { text: 'text-sky-400', bg: 'bg-sky-500', glow: 'shadow-sky-500/30' };
  }
  if (value > 0.7) return { text: 'text-emerald-400', bg: 'bg-emerald-500', glow: 'shadow-emerald-500/30' };
  if (value > 0.4) return { text: 'text-sky-400', bg: 'bg-sky-500', glow: 'shadow-sky-500/30' };
  return { text: 'text-amber-400', bg: 'bg-amber-500', glow: 'shadow-amber-500/30' };
}

function MiniSparkline({ data, color, height = 32 }: { data: number[]; color: string; height?: number }) {
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 120;
  const h = height;
  const step = w / (data.length - 1);

  const points = data.map((v, i) => {
    const x = i * step;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${x},${y}`;
  });

  const areaPoints = [...points, `${w},${h}`, `0,${h}`].join(' ');
  const linePoints = points.join(' ');

  return (
    <svg width={w} height={h} className="flex-shrink-0">
      <defs>
        <linearGradient id={`grad-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#grad-${color})`} />
      <polyline points={linePoints} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {data.length > 0 && (
        <circle
          cx={(data.length - 1) * step}
          cy={h - ((data[data.length - 1] - min) / range) * (h - 4) - 2}
          r="2.5"
          fill={color}
        />
      )}
    </svg>
  );
}

function LiveBarChart({ data, maxBars = 30 }: { data: MetricHistory[]; maxBars?: number }) {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const sliced = data.slice(-maxBars);
  if (sliced.length === 0) return null;

  const barWidth = 100 / maxBars;
  const h = 80;

  return (
    <div className="mt-3">
      <div className="flex items-center gap-2 mb-2">
        <BarChart3 className="w-3.5 h-3.5 text-white/40" />
        <span className="text-[10px] text-white/40 font-medium uppercase tracking-wider">
          {tr ? 'Canli Duygu Analizi' : 'Live Emotion Analysis'}
        </span>
      </div>
      <div className="bg-white/5 rounded-xl p-3 border border-white/5">
        <svg width="100%" height={h} viewBox={`0 0 100 ${h}`} preserveAspectRatio="none">
          {sliced.map((entry, i) => {
            const sentimentNorm = (entry.sentiment + 1) / 2;
            const barH = Math.max(sentimentNorm * (h - 4), 2);
            const x = i * barWidth + barWidth * 0.15;
            const w = barWidth * 0.7;
            const y = h - barH;

            let fill = '#0ea5e9';
            if (entry.sentiment > 0.3) fill = '#10b981';
            else if (entry.sentiment < -0.3) fill = '#ef4444';

            return (
              <rect
                key={i}
                x={x}
                y={y}
                width={w}
                height={barH}
                rx="1"
                fill={fill}
                opacity={0.4 + (i / sliced.length) * 0.6}
              />
            );
          })}
        </svg>
        <div className="flex justify-between mt-1.5">
          <span className="text-[9px] text-white/30">{tr ? 'Negatif' : 'Negative'}</span>
          <span className="text-[9px] text-white/30">{tr ? 'Notr' : 'Neutral'}</span>
          <span className="text-[9px] text-white/30">{tr ? 'Pozitif' : 'Positive'}</span>
        </div>
      </div>
    </div>
  );
}

const emotionTranslations: Record<string, string> = {
  'joy': 'Mutluluk',
  'excitement': 'Heyecan',
  'interest': 'Ilgi',
  'amusement': 'Eglence',
  'anger': 'Ofke',
  'sadness': 'Uzuntu',
  'fear': 'Korku',
  'calmness': 'Sakinlik',
  'concentration': 'Konsantrasyon',
  'determination': 'Kararlilik',
  'confusion': 'Kafa Karisikligi',
  'contempt': 'Kucumseme',
  'disgust': 'Tiksinme',
  'distress': 'Sikinti',
  'guilt': 'Sucluluk',
  'horror': 'Dehset',
  'shame': 'Utanc',
  'pride': 'Gurur',
  'love': 'Sevgi',
  'admiration': 'Hayranlik',
  'gratitude': 'Minnettarlik',
  'relief': 'Rahatlama',
  'satisfaction': 'Tatmin',
  'triumph': 'Zafer',
  'anxiety': 'Endise',
  'awkwardness': 'Gariplik',
  'ecstasy': 'Coskku',
  'desire': 'Arzu',
  'realization': 'Farkina Varma',
  'contemplation': 'Derin Dusunce',
  'surprise (positive)': 'Surpriz (Olumlu)',
  'surprise (negative)': 'Surpriz (Olumsuz)',
  'enthusiasm': 'Coskunluk',
  'boredom': 'Can Sikintisi',
  'tiredness': 'Yorgunluk',
  'empathic pain': 'Empati Agrisi',
  'pain': 'Agri',
  'sympathy': 'Sempati',
  'nostalgia': 'Nostalji',
  'envy': 'Kiskanclk',
  'craving': 'Ozlem',
  'disappointment': 'Hayal Kirikligi',
  'romance': 'Romantizm',
  'aesthetic appreciation': 'Estetik Begeni',
  'adoration': 'Tapinma',
  'awe': 'Hayret',
  'entrancement': 'Buyulenmislik',
};

function translateEmotion(name: string, isTr: boolean): string {
  if (!isTr) return name;
  return emotionTranslations[name.toLowerCase()] || name;
}

function TopEmotionsBadges({ emotions, isTr }: { emotions: { name: string; score: number }[]; isTr: boolean }) {
  if (emotions.length === 0) return null;

  const emotionColors: Record<string, string> = {
    joy: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
    excitement: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
    interest: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
    amusement: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    anger: 'bg-red-500/20 text-red-300 border-red-500/30',
    sadness: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    fear: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    calmness: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    concentration: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    determination: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
    confusion: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  };

  const defaultColor = 'bg-white/10 text-white/70 border-white/20';

  return (
    <div className="mt-3">
      <span className="text-[10px] text-white/40 font-medium uppercase tracking-wider mb-2 block">
        {isTr ? 'On Plana Cikan Duygular' : 'Top Emotions'}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {emotions.map((e) => {
          const colorClass = emotionColors[e.name.toLowerCase()] || defaultColor;
          return (
            <span
              key={e.name}
              className={`px-2 py-1 rounded-lg text-[10px] font-semibold border ${colorClass}`}
            >
              {translateEmotion(e.name, isTr)} {(e.score * 100).toFixed(0)}%
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function LiveVoiceAnalytics({ volume, isSpeaking, isConnected, transcript }: Props) {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [humeStatus, setHumeStatus] = useState<'connecting' | 'active' | 'no_key' | 'error'>('connecting');
  const [errorMsg, setErrorMsg] = useState('');

  const [metrics, setMetrics] = useState<VoiceMetrics>({
    sentiment: 0,
    confidence: 0.5,
    stress: 0.3,
    energy: 0.5,
    engagement: 0.5,
    dominantEmotion: '',
    topEmotions: [],
  });

  const [history, setHistory] = useState<MetricHistory[]>([]);
  const metricsRef = useRef(metrics);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const analysisIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastTranscriptRef = useRef('');
  const isAnalyzingRef = useRef(false);

  const sendAudioToHume = useCallback(async (audioBase64: string) => {
    if (isAnalyzingRef.current) return;
    isAnalyzingRef.current = true;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/hume-voice-emotion`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ audio: audioBase64 }),
        }
      );

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        if (err.code === 'NO_API_KEY') {
          setHumeStatus('no_key');
          return;
        }
        throw new Error(err.error || 'API failed');
      }

      const result = await response.json();
      setHumeStatus('active');

      const prev = metricsRef.current;
      const lerpSpeed = 0.4;

      const newMetrics: VoiceMetrics = {
        sentiment: lerp(prev.sentiment, clamp(result.sentiment, -1, 1), lerpSpeed),
        confidence: lerp(prev.confidence, clamp(result.confidence, 0, 1), lerpSpeed),
        stress: lerp(prev.stress, clamp(result.stress, 0, 1), lerpSpeed),
        energy: lerp(prev.energy, clamp(result.energy, 0, 1), lerpSpeed),
        engagement: lerp(prev.engagement, clamp(result.engagement, 0, 1), lerpSpeed),
        dominantEmotion: result.dominantEmotion || prev.dominantEmotion,
        topEmotions: result.topEmotions || prev.topEmotions,
      };

      metricsRef.current = newMetrics;
      setMetrics(newMetrics);

      setHistory(prev => {
        const entry: MetricHistory = {
          timestamp: Date.now(),
          sentiment: newMetrics.sentiment,
          confidence: newMetrics.confidence,
          stress: newMetrics.stress,
          energy: newMetrics.energy,
          engagement: newMetrics.engagement,
        };
        const next = [...prev, entry];
        if (next.length > HISTORY_MAX) next.shift();
        return next;
      });
    } catch (err) {
      console.error('Hume analysis error:', err);
      setHumeStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      isAnalyzingRef.current = false;
    }
  }, []);

  const sendTextToHume = useCallback(async (text: string) => {
    if (isAnalyzingRef.current || !text.trim()) return;
    isAnalyzingRef.current = true;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/hume-voice-emotion`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ text }),
        }
      );

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        if (err.code === 'NO_API_KEY') {
          setHumeStatus('no_key');
          return;
        }
        return;
      }

      const result = await response.json();
      setHumeStatus('active');

      const prev = metricsRef.current;
      const lerpSpeed = 0.3;

      const newMetrics: VoiceMetrics = {
        sentiment: lerp(prev.sentiment, clamp(result.sentiment, -1, 1), lerpSpeed),
        confidence: lerp(prev.confidence, clamp(result.confidence, 0, 1), lerpSpeed),
        stress: lerp(prev.stress, clamp(result.stress, 0, 1), lerpSpeed),
        energy: lerp(prev.energy, clamp(result.energy, 0, 1), lerpSpeed),
        engagement: lerp(prev.engagement, clamp(result.engagement, 0, 1), lerpSpeed),
        dominantEmotion: result.dominantEmotion || prev.dominantEmotion,
        topEmotions: result.topEmotions || prev.topEmotions,
      };

      metricsRef.current = newMetrics;
      setMetrics(newMetrics);

      setHistory(prev => {
        const entry: MetricHistory = {
          timestamp: Date.now(),
          sentiment: newMetrics.sentiment,
          confidence: newMetrics.confidence,
          stress: newMetrics.stress,
          energy: newMetrics.energy,
          engagement: newMetrics.engagement,
        };
        const next = [...prev, entry];
        if (next.length > HISTORY_MAX) next.shift();
        return next;
      });
    } catch {
      // silent
    } finally {
      isAnalyzingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!isConnected) return;

    let cancelled = false;

    const startRecording = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: 16000,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
        });

        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        streamRef.current = stream;

        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : 'audio/mp4';

        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            audioChunksRef.current.push(e.data);
          }
        };

        recorder.start(1000);
        setHumeStatus('connecting');

        analysisIntervalRef.current = setInterval(async () => {
          if (audioChunksRef.current.length === 0) return;

          const chunks = audioChunksRef.current.splice(0);
          const blob = new Blob(chunks, { type: mimeType });

          if (blob.size < 1000) return;

          const reader = new FileReader();
          reader.onloadend = () => {
            const base64 = (reader.result as string).split(',')[1];
            if (base64) {
              sendAudioToHume(base64);
            }
          };
          reader.readAsDataURL(blob);
        }, ANALYSIS_INTERVAL_MS);
      } catch (err) {
        console.error('Microphone access error:', err);
        setHumeStatus('error');
        setErrorMsg(tr ? 'Mikrofon erisimi saglanamadi' : 'Could not access microphone');
      }
    };

    startRecording();

    return () => {
      cancelled = true;
      if (analysisIntervalRef.current) {
        clearInterval(analysisIntervalRef.current);
        analysisIntervalRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try { mediaRecorderRef.current.stop(); } catch {}
      }
      mediaRecorderRef.current = null;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
      audioChunksRef.current = [];
    };
  }, [isConnected, sendAudioToHume, tr]);

  useEffect(() => {
    if (!isConnected) return;

    const userMessages = transcript.filter(t => t.role === 'user');
    if (userMessages.length === 0) return;

    const lastMsg = userMessages[userMessages.length - 1].text;
    if (lastMsg && lastMsg !== lastTranscriptRef.current) {
      lastTranscriptRef.current = lastMsg;
      sendTextToHume(lastMsg);
    }
  }, [transcript, isConnected, sendTextToHume]);

  if (!isConnected) return null;

  const metricConfigs = [
    {
      key: 'sentiment' as const,
      label: tr ? 'Duygu Durumu' : 'Sentiment',
      icon: Heart,
      value: metrics.sentiment,
      displayValue: metrics.sentiment > 0.2 ? (tr ? 'Pozitif' : 'Positive') : metrics.sentiment < -0.2 ? (tr ? 'Negatif' : 'Negative') : (tr ? 'Notr' : 'Neutral'),
      percent: ((metrics.sentiment + 1) / 2) * 100,
      sparkColor: metrics.sentiment > 0.2 ? '#10b981' : metrics.sentiment < -0.2 ? '#ef4444' : '#0ea5e9',
      type: 'sentiment' as const,
    },
    {
      key: 'confidence' as const,
      label: tr ? 'Ozguven' : 'Confidence',
      icon: Shield,
      value: metrics.confidence,
      displayValue: `${Math.round(metrics.confidence * 100)}%`,
      percent: metrics.confidence * 100,
      sparkColor: '#10b981',
      type: 'confidence' as const,
    },
    {
      key: 'stress' as const,
      label: tr ? 'Stres Seviyesi' : 'Stress Level',
      icon: Brain,
      value: metrics.stress,
      displayValue: metrics.stress > 0.6 ? (tr ? 'Yuksek' : 'High') : metrics.stress > 0.35 ? (tr ? 'Orta' : 'Medium') : (tr ? 'Dusuk' : 'Low'),
      percent: metrics.stress * 100,
      sparkColor: metrics.stress > 0.6 ? '#ef4444' : metrics.stress > 0.35 ? '#f59e0b' : '#10b981',
      type: 'stress' as const,
    },
    {
      key: 'energy' as const,
      label: tr ? 'Enerji' : 'Energy',
      icon: Zap,
      value: metrics.energy,
      displayValue: `${Math.round(metrics.energy * 100)}%`,
      percent: metrics.energy * 100,
      sparkColor: '#f59e0b',
      type: 'energy' as const,
    },
    {
      key: 'engagement' as const,
      label: tr ? 'Katilim' : 'Engagement',
      icon: Activity,
      value: metrics.engagement,
      displayValue: `${Math.round(metrics.engagement * 100)}%`,
      percent: metrics.engagement * 100,
      sparkColor: '#06b6d4',
      type: 'engagement' as const,
    },
  ];

  const trendIcon = metrics.sentiment > 0.2 ? TrendingUp : metrics.sentiment < -0.2 ? TrendingDown : Minus;
  const TrendIcon = trendIcon;

  return (
    <div className="bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden transition-all duration-300">
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-gradient-to-br from-sky-500/30 to-emerald-500/30 rounded-lg flex items-center justify-center">
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <span className="text-xs font-bold text-white/80 uppercase tracking-wider">
            {tr ? 'Canli Ses Analizi' : 'Live Voice Analytics'}
          </span>
          <div className="flex items-center gap-1 ml-1">
            {humeStatus === 'active' ? (
              <>
                <Wifi className="w-3 h-3 text-emerald-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[9px] text-emerald-400 font-medium">{tr ? 'CANLI' : 'LIVE'}</span>
              </>
            ) : humeStatus === 'connecting' ? (
              <>
                <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-[9px] text-amber-400 font-medium">
                  {tr ? 'BAGLANIYOR' : 'CONNECTING'}
                </span>
              </>
            ) : humeStatus === 'no_key' ? (
              <>
                <WifiOff className="w-3 h-3 text-amber-400" />
                <span className="text-[9px] text-amber-400 font-medium">
                  {tr ? 'ANAHTAR YOK' : 'NO KEY'}
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3 h-3 text-red-400" />
                <span className="text-[9px] text-red-400 font-medium">{tr ? 'HATA' : 'ERROR'}</span>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {humeStatus === 'active' && (
            <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
              getMetricColor(metrics.sentiment, 'sentiment').text
            } bg-white/5`}>
              <TrendIcon className="w-3 h-3" />
              {metrics.sentiment > 0.2 ? (tr ? 'Pozitif' : 'Positive') : metrics.sentiment < -0.2 ? (tr ? 'Negatif' : 'Negative') : (tr ? 'Notr' : 'Neutral')}
            </div>
          )}
          {isCollapsed ? <ChevronDown className="w-4 h-4 text-white/30" /> : <ChevronUp className="w-4 h-4 text-white/30" />}
        </div>
      </button>

      {!isCollapsed && (
        <div className="px-4 pb-4 space-y-3 animate-in fade-in duration-200">
          {humeStatus === 'no_key' && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-[11px] text-amber-300 font-semibold">
                    {tr ? 'Ses Analizi API anahtari yapilandirilmamis' : 'Voice Analytics API key not configured'}
                  </p>
                  <p className="text-[10px] text-amber-300/70 mt-1">
                    {tr
                      ? 'Admin Panel > API Yonetimi > Ses Analizi bolumunden API anahtarinizi ekleyin'
                      : 'Add your key in Admin Panel > API Management > Voice Analytics'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {humeStatus === 'error' && errorMsg && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                <p className="text-[11px] text-red-300">{errorMsg}</p>
              </div>
            </div>
          )}

          {metrics.dominantEmotion && humeStatus === 'active' && (
            <div className="bg-white/5 rounded-xl px-3 py-2 border border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-white/40 font-medium uppercase tracking-wider">
                  {tr ? 'Baskin Duygu' : 'Dominant Emotion'}
                </span>
                <span className="text-xs font-bold text-white/90 capitalize">
                  {translateEmotion(metrics.dominantEmotion, tr)}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {metricConfigs.map(mc => {
              const Icon = mc.icon;
              const colors = getMetricColor(mc.value, mc.type);
              const historyData = history.map(h => h[mc.key]);

              return (
                <div key={mc.key} className="group">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-3.5 h-3.5 ${colors.text}`} />
                      <span className="text-[11px] font-semibold text-white/60">{mc.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MiniSparkline data={historyData} color={mc.sparkColor} height={20} />
                      <span className={`text-[11px] font-bold ${colors.text} min-w-[48px] text-right`}>
                        {mc.displayValue}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ease-out ${colors.bg}`}
                      style={{
                        width: `${mc.percent}%`,
                        boxShadow: `0 0 8px ${mc.sparkColor}40`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {humeStatus === 'active' && (
            <TopEmotionsBadges emotions={metrics.topEmotions} isTr={tr} />
          )}

          <LiveBarChart data={history} />
        </div>
      )}
    </div>
  );
}
