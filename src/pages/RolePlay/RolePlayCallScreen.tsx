import { useState, useEffect, useRef, useCallback, memo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import Vapi from '@vapi-ai/web';
import {
  Phone, PhoneOff, Mic, MicOff, Volume2, X, Loader2,
  Bot, Timer, CheckCircle2, User, ClipboardList, Activity,
  Lightbulb, AlertTriangle, ThumbsUp, Bell, Play, Pause, Users
} from 'lucide-react';
import LiveVoiceAnalytics from '../../components/LiveVoiceAnalytics';

let vapiSingleton: Vapi | null = null;
let vapiMountCount = 0;

function stopVapi() {
  if (vapiSingleton) {
    try {
      vapiSingleton.removeAllListeners();
      vapiSingleton.stop();
    } catch (_) {}
    vapiSingleton = null;
  }
}

let warmMicStream: MediaStream | null = null;

async function requestMicrophoneAccess(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    warmMicStream = stream;
    return true;
  } catch {
    return false;
  }
}

function releaseWarmMicStream() {
  if (warmMicStream) {
    warmMicStream.getTracks().forEach(track => track.stop());
    warmMicStream = null;
  }
}

const SoundBars = memo(function SoundBars({ isSpeaking, volume }: { isSpeaking: boolean; volume: number }) {
  const barsRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number>(0);

  useEffect(() => {
    const container = barsRef.current;
    if (!container) return;

    const bars = container.children;
    let running = true;

    const animate = () => {
      if (!running) return;
      for (let i = 0; i < bars.length; i++) {
        const bar = bars[i] as HTMLElement;
        const height = isSpeaking
          ? Math.random() * 100 + 15
          : 15 + volume * 80;
        bar.style.height = `${height}%`;
        bar.style.opacity = `${0.6 + Math.random() * 0.4}`;
      }
      animFrameRef.current = requestAnimationFrame(animate);
    };

    animFrameRef.current = requestAnimationFrame(animate);
    return () => { running = false; cancelAnimationFrame(animFrameRef.current); };
  }, [isSpeaking, volume]);

  return (
    <div ref={barsRef} className="relative flex items-end justify-center gap-1 h-28">
      {[...Array(24)].map((_, i) => (
        <div
          key={i}
          className="w-2 rounded-full"
          style={{
            height: '15%',
            background: 'linear-gradient(to top, #0ea5e9, #10b981)',
            opacity: 0.6,
            transition: 'height 100ms ease, opacity 100ms ease',
          }}
        />
      ))}
    </div>
  );
});

interface TranscriptMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  isFinal: boolean;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
  description: string;
  platform: string;
  model: string;
  elevenlabs_agent_id: string | null;
  vapi_assistant_id: string | null;
}

interface CoachingTip {
  id: string;
  session_id: string;
  tip_text: string;
  tip_type: string;
  sent_by_name: string | null;
  media_url: string | null;
  media_type: 'audio' | 'image' | null;
  created_at: string;
}

const COACH_TIP_STYLES: Record<string, { icon: typeof Lightbulb; color: string; bg: string; border: string; label_tr: string; label_en: string }> = {
  suggestion: { icon: Lightbulb, color: 'text-sky-300', bg: 'bg-sky-500/20', border: 'border-sky-500/30', label_tr: 'Oneri', label_en: 'Suggestion' },
  warning: { icon: AlertTriangle, color: 'text-amber-300', bg: 'bg-amber-500/20', border: 'border-amber-500/30', label_tr: 'Uyari', label_en: 'Warning' },
  praise: { icon: ThumbsUp, color: 'text-emerald-300', bg: 'bg-emerald-500/20', border: 'border-emerald-500/30', label_tr: 'Tebrik', label_en: 'Praise' },
};

interface Props {
  agent: Agent;
  title: string;
  vapiPublicKey: string;
  sessionId?: string;
  persona?: string;
  taskProperties?: string;
  durationMinutes?: number;
  onComplete: (transcript: TranscriptMessage[], durationSeconds: number, vapiCallId?: string) => void;
  onClose: () => void;
}

export default function RolePlayCallScreen({ agent, title, vapiPublicKey, sessionId, persona, taskProperties, durationMinutes, onComplete, onClose }: Props) {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const tr = language === 'tr';

  const totalDurationSeconds = durationMinutes ? durationMinutes * 60 : null;
  const totalDurationRef = useRef(totalDurationSeconds);

  const [micReady, setMicReady] = useState(false);
  const [micPromptError, setMicPromptError] = useState(false);
  const [callStatus, setCallStatus] = useState<'connecting' | 'connected' | 'ended'>('connecting');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [micHintVisible, setMicHintVisible] = useState(true);
  const [micToggleCount, setMicToggleCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [currentUserText, setCurrentUserText] = useState('');
  const [currentAssistantText, setCurrentAssistantText] = useState('');
  const [sideTab, setSideTab] = useState<'transcript' | 'persona' | 'taskProperties' | 'analytics' | 'coaching'>('transcript');
  const [micError, setMicError] = useState(false);
  const [connectionFailed, setConnectionFailed] = useState(false);
  const [failReason, setFailReason] = useState<'network' | 'websocket' | 'timeout' | 'generic'>('generic');
  const [retryCount, setRetryCount] = useState(0);
  const [queuePosition, setQueuePosition] = useState<number | null>(null);
  const [queueChecking, setQueueChecking] = useState(false);
  const [activePlayersCount, setActivePlayersCount] = useState<number>(0);
  const [coachingTips, setCoachingTips] = useState<CoachingTip[]>([]);
  const [unreadTips, setUnreadTips] = useState(0);
  const sideTabRef = useRef(sideTab);
  const coachTipsEndRef = useRef<HTMLDivElement>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const transcriptRef = useRef<TranscriptMessage[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);
  const completedRef = useRef(false);
  const mountIdRef = useRef(0);
  const vapiCallIdRef = useRef<string | undefined>(undefined);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const completeCall = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    stopVapi();
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    onCompleteRef.current(transcriptRef.current, elapsedRef.current, vapiCallIdRef.current);
  }, []);

  const handleMicActivate = async () => {
    const allowed = await requestMicrophoneAccess();
    if (allowed) {
      setMicReady(true);
    } else {
      setMicPromptError(true);
    }
  };

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, currentUserText, currentAssistantText]);

  useEffect(() => { sideTabRef.current = sideTab; }, [sideTab]);

  useEffect(() => {
    coachTipsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [coachingTips]);

  const VAPI_MAX_CONCURRENT = 10;

  useEffect(() => {
    if (!micReady) return;

    const myMount = ++vapiMountCount;
    mountIdRef.current = myMount;

    stopVapi();
    setConnectionFailed(false);
    setQueuePosition(null);
    setQueueChecking(true);

    let connectionTimeout: ReturnType<typeof setTimeout> | null = null;
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;
    let queuePollInterval: ReturnType<typeof setInterval> | null = null;
    let queueChannel: any = null;

    const checkSlotAvailability = async (): Promise<number> => {
      if (!userProfile?.tenant_id) return 0;
      const { data, error } = await supabase.rpc('get_active_vapi_session_count', {
        p_tenant_id: userProfile.tenant_id,
      });
      if (error) {
        console.error('Queue check error:', error);
        return 0;
      }
      return data || 0;
    };

    const getQueuePosition = async (): Promise<number> => {
      if (!sessionId || !userProfile?.tenant_id) return 1;
      const { data, error } = await supabase.rpc('get_vapi_queue_position', {
        p_tenant_id: userProfile.tenant_id,
        p_session_id: sessionId,
      });
      if (error) {
        console.error('Queue position error:', error);
        return 1;
      }
      return data || 1;
    };

    const startQueueWaiting = () => {
      setCallStatus('connecting');

      queuePollInterval = setInterval(async () => {
        if (mountIdRef.current !== myMount || completedRef.current) return;
        const activeCount = await checkSlotAvailability();
        setActivePlayersCount(activeCount);
        if (activeCount < VAPI_MAX_CONCURRENT) {
          if (queuePollInterval) clearInterval(queuePollInterval);
          if (queueChannel) { supabase.removeChannel(queueChannel); queueChannel = null; }
          setQueuePosition(null);
          attemptVapiConnect(0);
        } else {
          const pos = await getQueuePosition();
          setQueuePosition(pos);
        }
      }, 5000);

      queueChannel = supabase
        .channel(`vapi-queue-${userProfile?.tenant_id || 'default'}`)
        .on('postgres_changes', {
          event: 'UPDATE', schema: 'public', table: 'roleplay_sessions',
          filter: `tenant_id=eq.${userProfile?.tenant_id}`,
        }, async () => {
          if (mountIdRef.current !== myMount || completedRef.current) return;
          const activeCount = await checkSlotAvailability();
          if (activeCount < VAPI_MAX_CONCURRENT) {
            if (queuePollInterval) clearInterval(queuePollInterval);
            if (queueChannel) { supabase.removeChannel(queueChannel); queueChannel = null; }
            setQueuePosition(null);
            attemptVapiConnect(0);
          }
        })
        .subscribe();
    };

    const attemptVapiConnect = async (attempt: number) => {
      if (agent.platform !== 'vapi' || !agent.vapi_assistant_id) {
        setConnectionFailed(true);
        setCallStatus('connected');
        return;
      }
      if (!vapiPublicKey) {
        setConnectionFailed(true);
        setCallStatus('connected');
        return;
      }
      if (mountIdRef.current !== myMount || completedRef.current) return;

      const assistantId = agent.vapi_assistant_id;

      try {
        // Release warm mic stream before VAPI starts so Daily.co can acquire the mic
        releaseWarmMicStream();
        stopVapi();
        const vapi = new Vapi(vapiPublicKey);
        vapiSingleton = vapi;

        let callStarted = false;
        let handledFailure = false;

        const handleConnectionFailure = (source: string, errorDetail?: string) => {
          if (handledFailure || callStarted) return;
          handledFailure = true;
          if (connectionTimeout) { clearTimeout(connectionTimeout); connectionTimeout = null; }
          stopVapi();
          console.warn(`VAPI connection failure from ${source}, attempt ${attempt + 1}`, errorDetail || '');

          const errLower = (errorDetail || source || '').toLowerCase();
          const isWebSocket = errLower.includes('websocket') || errLower.includes('ws://') || errLower.includes('wss://');
          const isNetwork = errLower.includes('network') || errLower.includes('failed to fetch') || errLower.includes('err_connection') || errLower.includes('net::');

          if (isWebSocket || isNetwork) {
            setFailReason(isWebSocket ? 'websocket' : 'network');
            setConnectionFailed(true);
            setCallStatus('connected');
            return;
          }

          if (source === 'timeout') {
            setFailReason('timeout');
          } else {
            setFailReason('generic');
          }

          if (attempt < 3 && mountIdRef.current === myMount && !completedRef.current) {
            const backoffMs = Math.min(2000 * Math.pow(2, attempt), 10000);
            retryTimeout = setTimeout(() => attemptVapiConnect(attempt + 1), backoffMs);
          } else {
            setConnectionFailed(true);
            setCallStatus('connected');
          }
        };

        vapi.on('call-start', () => {
          callStarted = true;
          if (connectionTimeout) { clearTimeout(connectionTimeout); connectionTimeout = null; }
          setConnectionFailed(false);
          setQueuePosition(null);
          setCallStatus('connected');
          if ((vapi as any).call?.id) {
            vapiCallIdRef.current = (vapi as any).call.id;
          }
          if (!timerRef.current) {
            elapsedRef.current = 0;
            setElapsed(0);
            timerRef.current = setInterval(() => {
              if (completedRef.current) return;
              elapsedRef.current += 1;
              setElapsed(elapsedRef.current);
              const dur = totalDurationRef.current;
              if (dur && elapsedRef.current >= dur) {
                completeCall();
              }
            }, 1000);
          }
          setTimeout(() => {
            try { vapi.setMuted(true); } catch (_) {}
            setTimeout(() => {
              try { vapi.setMuted(false); } catch (_) {}
              setIsMuted(false);
            }, 400);
          }, 600);
        });

        vapi.on('call-end', () => {
          if (!callStarted) {
            handleConnectionFailure('call-end-without-start');
            return;
          }
          setCallStatus('ended');
          if (!completedRef.current) {
            completedRef.current = true;
            if (timerRef.current) {
              clearInterval(timerRef.current);
              timerRef.current = null;
            }
            onCompleteRef.current(transcriptRef.current, elapsedRef.current, vapiCallIdRef.current);
          }
        });

        vapi.on('speech-start', () => { setIsSpeaking(true); });
        vapi.on('speech-end', () => { setIsSpeaking(false); });
        vapi.on('volume-level', (level: number) => { setVolume(level); });

        vapi.on('message', (message: any) => {
          if (message.type === 'call-start' && message.call?.id) {
            vapiCallIdRef.current = message.call.id;
          }
          if (message.type === 'transcript' && message.transcriptType === 'partial') {
            if (message.role === 'user') {
              setCurrentUserText(message.transcript || '');
            } else if (message.role === 'assistant') {
              setCurrentAssistantText(message.transcript || '');
            }
          } else if (message.type === 'transcript' && message.transcriptType === 'final') {
            if (message.transcript) {
              const entry: TranscriptMessage = {
                role: message.role === 'user' ? 'user' : 'assistant',
                text: message.transcript,
                timestamp: new Date(),
                isFinal: true,
              };
              transcriptRef.current = [...transcriptRef.current, entry];
              setTranscript([...transcriptRef.current]);
              if (message.role === 'user') setCurrentUserText('');
              else setCurrentAssistantText('');
            }
          }
        });

        vapi.on('error', (err: any) => {
          const errMsg = typeof err === 'string' ? err : err?.message || err?.error?.message || JSON.stringify(err);
          console.error('VAPI Error:', errMsg);
          handleConnectionFailure('error-event', errMsg);
        });

        vapi.on('call-start-progress', (progress: any) => {
          console.log('VAPI progress:', progress?.stage, progress?.status);
        });

        connectionTimeout = setTimeout(() => {
          handleConnectionFailure('timeout');
        }, 30000);

        const callObj = await vapi.start(assistantId);
        if (callObj?.id && !vapiCallIdRef.current) {
          vapiCallIdRef.current = callObj.id;
        }

        const pollCallId = setInterval(() => {
          if (vapiCallIdRef.current) { clearInterval(pollCallId); return; }
          try {
            const cid = (vapi as any).call?.id || (vapi as any).callId;
            if (cid) { vapiCallIdRef.current = cid; clearInterval(pollCallId); }
          } catch { /* ignore */ }
        }, 1000);
        setTimeout(() => clearInterval(pollCallId), 30000);

      } catch (err: any) {
        const errMsg = err?.message || String(err);
        console.error(`VAPI connection attempt ${attempt + 1} failed:`, errMsg);
        stopVapi();
        vapiRef.current = null;

        const errLower = errMsg.toLowerCase();
        const isWs = errLower.includes('websocket') || errLower.includes('ws://');
        const isNet = errLower.includes('network') || errLower.includes('failed to fetch') || errLower.includes('err_connection');

        if (isWs || isNet) {
          setFailReason(isWs ? 'websocket' : 'network');
          setConnectionFailed(true);
          setCallStatus('connected');
          return;
        }

        setFailReason('generic');
        if (attempt < 3 && mountIdRef.current === myMount && !completedRef.current) {
          const backoffMs = Math.min(2000 * Math.pow(2, attempt), 10000);
          retryTimeout = setTimeout(() => attemptVapiConnect(attempt + 1), backoffMs);
        } else {
          setConnectionFailed(true);
          setCallStatus('connected');
        }
      }
    };

    const initWithQueueCheck = async () => {
      setQueueChecking(false);
      try {
        const activeCount = await checkSlotAvailability();
        setActivePlayersCount(activeCount);
        if (activeCount >= VAPI_MAX_CONCURRENT) {
          const pos = await getQueuePosition();
          setQueuePosition(pos);
          startQueueWaiting();
          return;
        }
      } catch (err) {
        console.error('Queue check failed, proceeding anyway:', err);
      }
      attemptVapiConnect(0);
    };

    initWithQueueCheck();

    return () => {
      if (connectionTimeout) clearTimeout(connectionTimeout);
      if (retryTimeout) clearTimeout(retryTimeout);
      if (queuePollInterval) clearInterval(queuePollInterval);
      if (queueChannel) supabase.removeChannel(queueChannel);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      releaseWarmMicStream();
      stopVapi();
    };
  }, [micReady, retryCount]);

  // Broadcast transcript to DB so LiveCoaching can see it in real-time
  const lastBroadcastLen = useRef(0);
  useEffect(() => {
    if (!sessionId || transcript.length === 0 || transcript.length === lastBroadcastLen.current) return;
    lastBroadcastLen.current = transcript.length;
    const transcriptForDb = transcript.map(t => ({
      role: t.role,
      text: t.text,
      timestamp: t.timestamp instanceof Date ? t.timestamp.toISOString() : t.timestamp,
    }));
    supabase.from('roleplay_sessions').update({ transcript: transcriptForDb }).eq('id', sessionId).then(() => {});
  }, [sessionId, transcript]);

  // Subscribe to coaching tips from coach
  useEffect(() => {
    if (!sessionId) return;
    supabase.from('roleplay_coaching_tips').select('*')
      .eq('session_id', sessionId).order('created_at', { ascending: true })
      .then(({ data }) => { if (data) setCoachingTips(data); });

    const channel = supabase
      .channel(`session-coaching-${sessionId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'roleplay_coaching_tips',
        filter: `session_id=eq.${sessionId}`,
      }, (payload) => {
        const tip = payload.new as CoachingTip;
        setCoachingTips(prev => [...prev, tip]);
        if (sideTabRef.current !== 'coaching') {
          setUnreadTips(prev => prev + 1);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [sessionId]);

  const handleEndCall = () => {
    completeCall();
  };

  const handleCloseWithoutSave = () => {
    if (completedRef.current) {
      onClose();
      return;
    }
    completedRef.current = true;
    stopVapi();
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    onClose();
  };

  const toggleMute = () => {
    if (vapiSingleton) {
      vapiSingleton.setMuted(!isMuted);
      setIsMuted(!isMuted);
      const newCount = micToggleCount + 1;
      setMicToggleCount(newCount);
      if (newCount >= 2) {
        setMicHintVisible(false);
      }
    }
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const agentName = tr ? (agent.name_tr || agent.name) : agent.name;

  if (!micReady) {
    return (
      <div className="fixed inset-0 z-50 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img
            src="/Gemini_Generated_Image_jcuhrpjcuhrpjcuh.png"
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-20"
            style={{ mixBlendMode: 'screen' }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900/80 via-slate-800/60 to-slate-900/80" />
        </div>

        <div className="relative z-10 flex flex-col items-center gap-6 max-w-md mx-auto px-6 text-center">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-sky-500/20 to-cyan-500/20 border-2 border-sky-400/30 flex items-center justify-center mb-2 animate-pulse">
            <Mic className="w-10 h-10 text-sky-400" />
          </div>

          <div>
            <h2 className="text-xl font-bold text-white mb-2">
              {tr ? 'Mikrofon Izni Gerekli' : 'Microphone Permission Required'}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              {tr
                ? 'Gorusmeye baslamadan once mikrofonunuzu etkinlestirmeniz gerekmektedir. Asagidaki butona tiklayarak mikrofon iznini onaylayin.'
                : 'You need to enable your microphone before starting the session. Click the button below to grant microphone permission.'}
            </p>
          </div>

          {micPromptError && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-300">
              {tr
                ? 'Mikrofon erisimi reddedildi. Lutfen tarayici ayarlarindan mikrofon iznini etkinlestirin ve tekrar deneyin.'
                : 'Microphone access was denied. Please enable microphone permission in your browser settings and try again.'}
            </div>
          )}

          <button
            onClick={handleMicActivate}
            className="flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white rounded-2xl text-base font-semibold transition-all shadow-lg shadow-sky-500/25 hover:shadow-sky-500/40 hover:scale-105 active:scale-95"
          >
            <Mic className="w-5 h-5" />
            {tr ? 'Mikrofonu Etkinlestir ve Basla' : 'Enable Microphone & Start'}
          </button>

          <button
            onClick={onClose}
            className="text-sm text-slate-500 hover:text-slate-300 transition-colors mt-2"
          >
            {tr ? 'Vazgec' : 'Cancel'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <img
          src="/Gemini_Generated_Image_jcuhrpjcuhrpjcuh.png"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-30"
          style={{ mixBlendMode: 'screen' }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/70 via-slate-800/50 to-slate-900/70" />
        <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-sky-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-cyan-500/5 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      <header className="relative z-10 border-b border-white/10 bg-white/5 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl flex items-center justify-center shadow-lg shadow-sky-500/20 overflow-hidden ${agent.avatar_url?.startsWith('animated:') ? agent.avatar_url.split(':')[1] : ''}`}>
              {agent.avatar_url ? (
                <img src={agent.avatar_url.startsWith('animated:') ? agent.avatar_url.split(':').slice(2).join(':') : agent.avatar_url} alt={agentName} className="w-full h-full object-cover" />
              ) : (
                <Bot className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">{title}</h1>
              <p className="text-white/60 text-sm">{agentName}</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/10 flex items-center gap-2">
              <Timer className="w-4 h-4 text-white/70" />
              <span className="text-white font-mono text-lg font-bold tracking-wider">{formatTime(elapsed)}</span>
              {totalDurationSeconds && (
                <span className="text-white/40 font-mono text-sm">/ {formatTime(totalDurationSeconds)}</span>
              )}
            </div>
            <div className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              callStatus === 'connected'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : callStatus === 'connecting' && queuePosition !== null
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                  : callStatus === 'connecting'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-red-500/20 text-red-300 border border-red-500/30'
            }`}>
              <div className={`w-2 h-2 rounded-full ${
                callStatus === 'connected' ? 'bg-emerald-400 animate-pulse' :
                callStatus === 'connecting' && queuePosition !== null ? 'bg-sky-400 animate-pulse' :
                callStatus === 'connecting' ? 'bg-amber-400 animate-pulse' : 'bg-red-400'
              }`} />
              {callStatus === 'connected' ? (tr ? 'Arama Aktif' : 'Call Active') :
               callStatus === 'connecting' && queuePosition !== null ? (tr ? `Kuyruk: ${queuePosition}. sira` : `Queue: #${queuePosition}`) :
               callStatus === 'connecting' ? (tr ? 'Bağlanılıyor' : 'Connecting') :
               (tr ? 'Bitti' : 'Ended')}
            </div>
            <button
              onClick={handleCloseWithoutSave}
              className="text-white/40 hover:text-white/80 p-2 hover:bg-white/10 rounded-lg transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 relative z-10 flex overflow-hidden">
        <div className="flex-1 flex flex-col items-center justify-center p-8">
          {agent.platform === 'elevenlabs' && agent.elevenlabs_agent_id ? (
            <div className="w-full max-w-lg flex flex-col items-center gap-6">
              <elevenlabs-convai agent-id={agent.elevenlabs_agent_id}></elevenlabs-convai>
              <p className="text-white/60 text-sm text-center">
                {tr ? 'Asistanla konuşma başlatmak için yukarıdaki butona tıklayın' : 'Click the button above to start talking'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-8">
              {callStatus === 'connecting' && (
                <>
                  {queuePosition !== null ? (
                    <>
                      <div className="relative">
                        <div className="w-40 h-40 rounded-full bg-gradient-to-br from-sky-500/20 to-cyan-500/20 flex items-center justify-center">
                          <div className="w-28 h-28 rounded-full bg-gradient-to-br from-sky-500/30 to-cyan-500/30 flex items-center justify-center shadow-2xl border-2 border-sky-400/30">
                            <div className="text-center">
                              <span className="text-3xl font-bold text-white">{queuePosition}</span>
                              <span className="text-xs text-white/60 block mt-0.5">{tr ? 'sira' : 'in line'}</span>
                            </div>
                          </div>
                        </div>
                        <div className="absolute -inset-4 border-2 border-sky-400/20 rounded-full animate-[spin_8s_linear_infinite]" />
                        <div className="absolute -inset-8 border border-sky-400/10 rounded-full animate-[spin_12s_linear_infinite_reverse]" />
                      </div>
                      <div className="text-center max-w-xs">
                        <p className="text-xl font-bold text-white mb-2">
                          {tr ? 'Kuyrukta Bekliyorsunuz' : 'Waiting in Queue'}
                        </p>
                        <p className="text-white/50 text-sm leading-relaxed">
                          {tr
                            ? `Tum hatlar dolu. Sira size geldiginde otomatik baglanacaksiniz.`
                            : `All lines are busy. You will be connected automatically when a slot opens.`}
                        </p>
                      </div>
                      <div className="flex flex-col items-center gap-3">
                        <div className="flex items-center gap-4 bg-white/5 backdrop-blur-md rounded-xl px-5 py-3 border border-white/10">
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-sky-400" />
                            <span className="text-white font-bold text-lg">{activePlayersCount}</span>
                            <span className="text-white/50 text-sm">/ {VAPI_MAX_CONCURRENT}</span>
                          </div>
                          <div className="w-px h-6 bg-white/10" />
                          <span className="text-white/70 text-sm font-medium">
                            {tr ? 'Aktif Oyuncu' : 'Active Players'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 bg-white/5 backdrop-blur-md rounded-xl px-5 py-3 border border-white/10">
                          <div className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                          <span className="text-white/70 text-sm font-medium">
                            {tr
                              ? `Tahmini bekleme: ~${Math.max(1, queuePosition * 2)} dk`
                              : `Est. wait: ~${Math.max(1, queuePosition * 2)} min`}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="relative">
                        <div className="w-40 h-40 rounded-full bg-gradient-to-br from-amber-400/30 to-orange-500/30 flex items-center justify-center animate-pulse">
                          <div className="w-28 h-28 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-2xl shadow-amber-500/30">
                            <Phone className="w-12 h-12 text-white" />
                          </div>
                        </div>
                        <div className="absolute -inset-4 border-2 border-amber-400/30 rounded-full animate-ping" />
                      </div>
                      <div className="text-center">
                        <p className="text-xl font-bold text-white mb-1">
                          {queueChecking ? (tr ? 'Kapasite kontrol ediliyor...' : 'Checking capacity...') : (tr ? 'Baglaniliyor...' : 'Connecting...')}
                        </p>
                        <p className="text-white/50 text-sm">{tr ? 'Lutfen bekleyin' : 'Please wait'}</p>
                      </div>
                      {activePlayersCount > 0 && (
                        <div className="flex items-center gap-3 bg-white/5 backdrop-blur-md rounded-xl px-5 py-3 border border-white/10">
                          <Users className="w-4 h-4 text-emerald-400" />
                          <span className="text-white/70 text-sm font-medium">
                            {tr
                              ? `${activePlayersCount}/${VAPI_MAX_CONCURRENT} aktif oyuncu`
                              : `${activePlayersCount}/${VAPI_MAX_CONCURRENT} active players`}
                          </span>
                        </div>
                      )}
                      <Loader2 className="w-6 h-6 text-white/40 animate-spin" />
                    </>
                  )}
                </>
              )}

              {callStatus === 'connected' && (
                <>
                  {connectionFailed && (
                    <div className="w-full max-w-sm bg-red-500/15 border border-red-500/30 rounded-2xl p-5 mb-4 backdrop-blur-md">
                      <div className="flex flex-col items-center gap-3 text-center">
                        <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center">
                          <AlertTriangle className="w-6 h-6 text-red-400" />
                        </div>
                        <div>
                          <p className="text-red-300 text-sm font-semibold">
                            {tr ? 'Bağlantı Kurulamadı' : 'Connection Failed'}
                          </p>
                          <p className="text-red-300/70 text-xs mt-1 leading-relaxed">
                            {failReason === 'websocket'
                              ? (tr
                                ? 'Ağ bağlantınız WebSocket trafiğini engelliyor. Lütfen şunları deneyin: 1) VPN kullanıyorsanız kapatın, 2) Farklı bir ağa bağlanın (örn. telefon hotspot), 3) Şirket ağındaysanız IT ekibinden wss:// bağlantılarının açılmasını isteyin.'
                                : 'Your network is blocking WebSocket traffic. Try: 1) Disable VPN if active, 2) Switch to a different network (e.g. phone hotspot), 3) If on a corporate network, ask IT to allow wss:// connections.')
                              : failReason === 'network'
                                ? (tr
                                  ? 'İnternet bağlantınızda bir sorun var. Lütfen bağlantınızı kontrol edin ve farklı bir ağ deneyin.'
                                  : 'There is an issue with your internet connection. Please check your connection and try a different network.')
                                : failReason === 'timeout'
                                  ? (tr
                                    ? 'Bağlantı zaman aşımına uğradı. Ağınız yavaş olabilir. Lütfen farklı bir ağ deneyin veya sayfayı yenileyip tekrar deneyin.'
                                    : 'Connection timed out. Your network may be slow. Please try a different network or refresh the page.')
                                  : (tr
                                    ? 'AI asistana bağlanırken bir sorun oluştu. Lütfen sayfayı yenileyip tekrar deneyin. Sorun devam ederse tarayıcınızın mikrofon iznini kontrol edin.'
                                    : 'Could not connect to the AI assistant. Please refresh the page and try again. If the issue persists, check your browser microphone permissions.')}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => {
                              setConnectionFailed(false);
                              setFailReason('generic');
                              setCallStatus('connecting');
                              setRetryCount(c => c + 1);
                            }}
                            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white rounded-xl text-sm font-semibold transition-all shadow-lg shadow-sky-500/25 hover:scale-105 active:scale-95"
                          >
                            <Phone className="w-4 h-4" />
                            {tr ? 'Tekrar Dene' : 'Retry'}
                          </button>
                          <button
                            onClick={() => window.location.reload()}
                            className="flex items-center gap-2 px-5 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-sm font-semibold transition-all hover:scale-105 active:scale-95"
                          >
                            {tr ? 'Sayfayı Yenile' : 'Reload Page'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {micError && (
                    <div className="w-full max-w-sm bg-red-500/15 border border-red-500/30 rounded-2xl p-4 mb-4 backdrop-blur-md">
                      <div className="flex items-start gap-3">
                        <MicOff className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-red-300 text-sm font-semibold">
                            {tr ? 'Mikrofon Erisilemedi' : 'Microphone Access Denied'}
                          </p>
                          <p className="text-red-300/70 text-xs mt-1 leading-relaxed">
                            {tr
                              ? 'Sesiniz karsi tarafa iletilemiyor. Tarayici ayarlarindan mikrofon iznini verin ve sayfayi yenileyin.'
                              : 'Your voice cannot be transmitted. Please allow microphone access in browser settings and reload the page.'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {!connectionFailed && (
                    <>
                      <div className="relative w-full max-w-sm h-40 flex items-center justify-center">
                        <div className="absolute inset-0 bg-gradient-to-br from-sky-500/10 via-emerald-500/10 to-cyan-500/10 rounded-3xl blur-xl" />
                        <SoundBars isSpeaking={isSpeaking} volume={volume} />
                      </div>

                      <div className="flex items-center gap-10">
                        <div className={`flex flex-col items-center transition-all duration-300 ${isSpeaking ? 'scale-110' : 'scale-100'}`}>
                          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl transition-all duration-300 ${
                            isSpeaking
                              ? 'bg-gradient-to-br from-sky-500 to-cyan-500 shadow-sky-500/30 scale-110'
                              : 'bg-white/10 border border-white/20'
                          }`}>
                            <Volume2 className={`w-6 h-6 ${isSpeaking ? 'text-white' : 'text-white/50'}`} />
                          </div>
                          <span className={`text-xs font-semibold mt-2 ${isSpeaking ? 'text-sky-300' : 'text-white/40'}`}>
                            {tr ? 'Asistan' : 'Assistant'}
                          </span>
                          {isSpeaking && (
                            <span className="text-[10px] text-sky-400 mt-0.5 animate-pulse">
                              {tr ? 'Konuşuyor' : 'Speaking'}
                            </span>
                          )}
                        </div>

                        <div className="w-px h-12 bg-gradient-to-b from-transparent via-white/20 to-transparent" />

                        <div className="flex flex-col items-center">
                          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl relative ${
                            micError
                              ? 'bg-gradient-to-br from-red-500 to-red-600 shadow-red-500/30'
                              : 'bg-gradient-to-br from-emerald-500 to-green-500 shadow-emerald-500/30'
                          }`}>
                            {micError ? <MicOff className="w-6 h-6 text-white" /> : <Mic className="w-6 h-6 text-white" />}
                            {!micError && <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full animate-pulse border-2 border-slate-900" />}
                          </div>
                          <span className={`text-xs font-semibold mt-2 ${micError ? 'text-red-300' : 'text-emerald-300'}`}>
                            {tr ? 'Siz' : 'You'}
                          </span>
                          <span className={`text-[10px] mt-0.5 ${micError ? 'text-red-400' : 'text-emerald-400'}`}>
                            {micError ? (tr ? 'Mikrofon Kapali' : 'Mic Blocked') : (tr ? 'Dinleniyor' : 'Listening')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-5 mt-4">
                        <div className="relative">
                          {micHintVisible && callStatus === 'connected' && (
                            <div className="absolute -top-[72px] left-0 w-56 animate-bounce z-20">
                              <div className="bg-amber-500/90 backdrop-blur-md text-white text-xs font-bold px-4 py-2.5 rounded-xl text-center shadow-lg shadow-amber-500/30 border border-amber-400/50">
                                {tr
                                  ? 'Bu mikrofon butonunu bir kez kapatin ve tekrar acin!'
                                  : 'Toggle this mic button off & on once!'}
                                <div className="absolute -bottom-2 left-8 w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px] border-t-amber-500/90" />
                              </div>
                            </div>
                          )}
                          <button
                            onClick={toggleMute}
                            className={`w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-xl ${
                              micHintVisible ? 'ring-4 ring-amber-400/60 ring-offset-2 ring-offset-slate-900 animate-pulse' : ''
                            } ${
                              isMuted
                                ? 'bg-red-500/20 text-red-300 border-2 border-red-500/40 hover:bg-red-500/30'
                                : 'bg-white/10 text-white/70 border-2 border-white/20 hover:bg-white/20'
                            }`}
                          >
                            {isMuted ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
                          </button>
                        </div>

                        <button
                          onClick={handleEndCall}
                          className="w-20 h-20 rounded-full flex items-center justify-center shadow-2xl transition-all transform bg-gradient-to-br from-red-500 to-red-600 text-white shadow-red-500/30 hover:from-red-600 hover:to-red-700 hover:scale-105 active:scale-95"
                        >
                          <PhoneOff className="w-9 h-9" />
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="w-[440px] border-l border-white/10 bg-white/5 backdrop-blur-xl flex flex-col">
          <div className="flex border-b border-white/10">
            {[
              { id: 'transcript' as const, label: tr ? 'Konuşma' : 'Transcript', icon: Mic, count: transcript.length },
              { id: 'coaching' as const, label: tr ? 'Koç' : 'Coach', icon: Bell, count: coachingTips.length, badge: unreadTips },
              { id: 'analytics' as const, label: tr ? 'Analiz' : 'Analytics', icon: Activity },
              { id: 'persona' as const, label: 'Persona', icon: User },
              { id: 'taskProperties' as const, label: tr ? 'Görev' : 'Task', icon: ClipboardList },
            ].map(tab => {
              const TabIcon = tab.icon;
              const isActive = sideTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setSideTab(tab.id);
                    if (tab.id === 'coaching') setUnreadTips(0);
                  }}
                  className={`relative flex-1 flex items-center justify-center gap-1.5 px-2 py-3 text-xs font-semibold transition-all border-b-2 ${
                    isActive
                      ? 'text-white border-sky-400 bg-white/5'
                      : 'text-white/40 border-transparent hover:text-white/70 hover:bg-white/5'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5" />
                  {tab.label}
                  {tab.count !== undefined && tab.count > 0 && !(tab as any).badge && (
                    <span className="text-[9px] bg-white/15 px-1.5 py-0.5 rounded-full">{tab.count}</span>
                  )}
                  {(tab as any).badge > 0 && (
                    <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center px-1 animate-pulse">
                      {(tab as any).badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto">
            {sideTab === 'transcript' && (
              <div className="p-4 space-y-3 h-full">
                {callStatus === 'connecting' ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <div className="w-8 h-8 border-2 border-white/20 border-t-white/60 rounded-full animate-spin mx-auto mb-3" />
                      <p className="text-white/50 text-sm">{tr ? 'Bağlanılıyor...' : 'Connecting...'}</p>
                    </div>
                  </div>
                ) : transcript.length === 0 && !currentUserText && !currentAssistantText ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center space-y-3">
                      <Mic className="w-10 h-10 text-white/30 mx-auto animate-pulse" />
                      <p className="text-white/40 text-sm">{tr ? 'Konuşmaya başlayın...' : 'Start speaking...'}</p>
                    </div>
                  </div>
                ) : (
                  <>
                    {transcript.map((msg, idx) => (
                      <div key={idx} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-sm ${
                          msg.role === 'user'
                            ? 'bg-gradient-to-br from-sky-500/80 to-sky-600/80 text-white rounded-br-md'
                            : 'bg-white/10 backdrop-blur-md text-white/90 rounded-bl-md border border-white/10'
                        }`}>
                          <div className="flex items-center gap-1.5 mb-1">
                            {msg.role === 'user' ? <Mic className="w-3 h-3 opacity-60" /> : <Volume2 className="w-3 h-3 opacity-60" />}
                            <span className="text-[10px] font-semibold opacity-60 uppercase tracking-wider">
                              {msg.role === 'user' ? (tr ? 'Siz' : 'You') : (tr ? 'Asistan' : 'AI')}
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed">{msg.text}</p>
                          <span className="text-[9px] opacity-40 mt-1 block">
                            {msg.timestamp.toLocaleTimeString(tr ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ))}

                    {currentUserText && (
                      <div className="flex gap-2 justify-end animate-pulse">
                        <div className="max-w-[88%] rounded-2xl px-4 py-3 bg-sky-500/40 text-white/80 rounded-br-md">
                          <div className="flex items-center gap-1.5 mb-1">
                            <Mic className="w-3 h-3 opacity-60" />
                            <span className="text-[10px] font-semibold opacity-60">{tr ? 'Siz...' : 'You...'}</span>
                          </div>
                          <p className="text-sm leading-relaxed">{currentUserText}</p>
                        </div>
                      </div>
                    )}

                    {currentAssistantText && (
                      <div className="flex gap-2 justify-start animate-pulse">
                        <div className="max-w-[88%] rounded-2xl px-4 py-3 bg-white/5 text-white/70 rounded-bl-md border border-white/5">
                          <div className="flex items-center gap-1.5 mb-1">
                            <Volume2 className="w-3 h-3 opacity-60" />
                            <span className="text-[10px] font-semibold opacity-60">{tr ? 'Asistan...' : 'AI...'}</span>
                          </div>
                          <p className="text-sm leading-relaxed">{currentAssistantText}</p>
                        </div>
                      </div>
                    )}

                    <div ref={transcriptEndRef} />
                  </>
                )}
              </div>
            )}

            {sideTab === 'coaching' && (
              <div className="p-4 space-y-3 h-full">
                {coachingTips.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full">
                    <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center mb-4">
                      <Bell className="w-7 h-7 text-white/20" />
                    </div>
                    <p className="text-white/40 text-sm text-center">
                      {tr ? 'Kocunuzdan henuz bildirim yok' : 'No coaching tips yet'}
                    </p>
                    <p className="text-white/25 text-xs text-center mt-1">
                      {tr ? 'Kocunuz canli olarak size yonlendirme gonderebilir' : 'Your coach can send you real-time guidance'}
                    </p>
                  </div>
                ) : (
                  <>
                    {coachingTips.map((tip) => {
                      const style = COACH_TIP_STYLES[tip.tip_type] || COACH_TIP_STYLES.suggestion;
                      const TipIcon = style.icon;
                      return (
                        <div key={tip.id} className={`p-3.5 rounded-xl border ${style.bg} ${style.border} transition-all`}>
                          <div className="flex items-center gap-2 mb-1.5">
                            <TipIcon className={`w-4 h-4 ${style.color}`} />
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${style.color}`}>
                              {tr ? style.label_tr : style.label_en}
                            </span>
                            {tip.sent_by_name && (
                              <span className="text-[10px] font-semibold text-white/50">
                                {tip.sent_by_name}
                              </span>
                            )}
                            <span className="text-[10px] text-white/30 ml-auto">
                              {new Date(tip.created_at).toLocaleTimeString(tr ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </span>
                          </div>
                          {tip.media_type !== 'audio' && tip.media_type !== 'image' && (
                            <p className="text-sm text-white/90 leading-relaxed">{tip.tip_text}</p>
                          )}
                          {tip.media_type === 'audio' && tip.media_url && (
                            <div className="mt-1">
                              {tip.tip_text && !['Sesli mesaj', 'Voice message'].includes(tip.tip_text) && (
                                <p className="text-sm text-white/90 leading-relaxed mb-1.5">{tip.tip_text}</p>
                              )}
                              <DarkAudioPlayer src={tip.media_url} />
                            </div>
                          )}
                          {tip.media_type === 'image' && tip.media_url && (
                            <div className="mt-1">
                              {tip.tip_text && !['Gorsel', 'Image'].includes(tip.tip_text) && (
                                <p className="text-sm text-white/90 leading-relaxed mb-1.5">{tip.tip_text}</p>
                              )}
                              <img src={tip.media_url} alt="" className="max-w-full max-h-40 rounded-lg object-cover cursor-pointer hover:opacity-90 transition-opacity" onClick={() => window.open(tip.media_url!, '_blank')} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div ref={coachTipsEndRef} />
                  </>
                )}
              </div>
            )}

            {sideTab === 'analytics' && (
              <div className="p-4 h-full">
                <LiveVoiceAnalytics
                  volume={volume}
                  isSpeaking={isSpeaking}
                  isConnected={callStatus === 'connected'}
                  transcript={transcript.map(t => ({ role: t.role, text: t.text }))}
                />
                {callStatus !== 'connected' && (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center space-y-3">
                      <Activity className="w-10 h-10 text-white/20 mx-auto" />
                      <p className="text-white/40 text-sm">
                        {tr ? 'Arama başladığında analiz görünecek' : 'Analytics will appear when call starts'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {sideTab === 'persona' && (
              <div className="p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 bg-sky-500/20 rounded-xl flex items-center justify-center">
                    <User className="w-5 h-5 text-sky-400" />
                  </div>
                  <h3 className="font-bold text-white text-sm">Persona</h3>
                </div>
                {persona ? (
                  <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">{persona}</p>
                ) : (
                  <div className="text-center py-10">
                    <User className="w-10 h-10 text-white/15 mx-auto mb-3" />
                    <p className="text-white/30 text-sm">{tr ? 'Persona bilgisi tanımlanmamış' : 'No persona defined'}</p>
                  </div>
                )}
              </div>
            )}

            {sideTab === 'taskProperties' && (
              <div className="p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 bg-emerald-500/20 rounded-xl flex items-center justify-center">
                    <ClipboardList className="w-5 h-5 text-emerald-400" />
                  </div>
                  <h3 className="font-bold text-white text-sm">{tr ? 'Görev Özellikleri' : 'Task Properties'}</h3>
                </div>
                {taskProperties ? (
                  <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">{taskProperties}</p>
                ) : (
                  <div className="text-center py-10">
                    <ClipboardList className="w-10 h-10 text-white/15 mx-auto mb-3" />
                    <p className="text-white/30 text-sm">{tr ? 'Görev özellikleri tanımlanmamış' : 'No task properties defined'}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {sideTab === 'transcript' && callStatus === 'connected' && (
            <div className="px-4 py-3 border-t border-white/10 bg-white/5">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${isSpeaking ? 'bg-sky-400 animate-pulse' : 'bg-emerald-400 animate-pulse'}`} />
                  <span className="text-white/60 font-medium">
                    {isSpeaking ? (tr ? 'AI konuşuyor' : 'AI speaking') : (tr ? 'Dinleniyor' : 'Listening')}
                  </span>
                </div>
                <span className="text-white/40">{transcript.length} {tr ? 'mesaj' : 'msg'}</span>
              </div>
            </div>
          )}

          <div className="p-4 border-t border-white/10">
            <button
              onClick={handleEndCall}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl transition-all font-semibold shadow-lg bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 shadow-emerald-500/20"
            >
              <CheckCircle2 className="w-5 h-5" />
              {tr ? 'G\u00f6r\u00fc\u015fmeyi Bitir ve Kaydet' : 'End Call & Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DarkAudioPlayer({ src }: { src: string }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setProgress(a.currentTime);
    const onMeta = () => setDuration(a.duration);
    const onEnd = () => { setPlaying(false); setProgress(0); };
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('ended', onEnd);
    return () => { a.removeEventListener('timeupdate', onTime); a.removeEventListener('loadedmetadata', onMeta); a.removeEventListener('ended', onEnd); };
  }, []);

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) audioRef.current.pause(); else audioRef.current.play();
    setPlaying(!playing);
  };

  const fmtSec = (s: number) => {
    if (!isFinite(s)) return '0:00';
    return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
  };

  const pct = duration > 0 ? (progress / duration) * 100 : 0;

  return (
    <div className="flex items-center gap-2 bg-white/10 rounded-lg p-2">
      <audio ref={audioRef} src={src} preload="metadata" />
      <button onClick={toggle} className="w-7 h-7 rounded-full bg-white/20 text-white flex items-center justify-center shrink-0 hover:bg-white/30 transition-colors">
        {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-0.5" />}
      </button>
      <div className="flex-1 min-w-0">
        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden cursor-pointer"
          onClick={(e) => {
            if (!audioRef.current || !duration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            audioRef.current.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
          }}>
          <div className="h-full bg-white/60 rounded-full transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <span className="text-[10px] font-mono text-white/40 shrink-0">{fmtSec(progress)}/{fmtSec(duration)}</span>
    </div>
  );
}
