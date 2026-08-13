import { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX, Play, Pause } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Props {
  sessionId: string;
  language?: string;
  compact?: boolean;
}

export default function RolePlayAudioPlayer({ sessionId, language = 'en', compact = false }: Props) {
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'none'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tr = language === 'tr';

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;

    (async () => {
      try {
        setState('loading');
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('No session');

        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-vapi-recording?session_id=${encodeURIComponent(sessionId)}`,
          {
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
              'Apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            },
          }
        );

        if (response.status === 404) {
          if (!cancelled) setState('none');
          return;
        }

        const contentType = response.headers.get('Content-Type') || '';
        if (!response.ok || contentType.includes('application/json')) {
          const errPayload = await response.json().catch(() => null);
          throw new Error(errPayload?.error || `HTTP ${response.status}`);
        }

        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setAudioUrl(objectUrl);
          setState('ready');
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
          setState('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [sessionId]);

  useEffect(() => {
    if (state === 'ready' && audioUrl && !audioRef.current) {
      const audio = new Audio(audioUrl);
      audio.addEventListener('loadedmetadata', () => setDuration(audio.duration));
      audio.addEventListener('timeupdate', () => setCurrentTime(audio.currentTime));
      audio.addEventListener('ended', () => setPlaying(false));
      audioRef.current = audio;
    }
  }, [state, audioUrl]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setPlaying(!playing);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = Number(e.target.value);
    if (audioRef.current) audioRef.current.currentTime = t;
    setCurrentTime(t);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  if (state === 'none') return null;

  if (state === 'loading') {
    return (
      <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
        <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-slate-500">
          {tr ? 'Ses kaydi getiriliyor...' : 'Loading audio...'}
        </span>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl">
        <VolumeX className="w-4 h-4 text-rose-400" />
        <span className="text-xs text-rose-600">
          {tr ? 'Ses kaydi yuklenemedi' : 'Failed to load recording'}
          {errorMsg && !compact && (
            <span className="block text-[10px] text-rose-400 mt-0.5">{errorMsg}</span>
          )}
        </span>
      </div>
    );
  }

  if (compact) {
    return (
      <audio controls preload="metadata" className="w-full h-10 rounded-lg" src={audioUrl!} />
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
      <div className="flex items-center gap-3">
        <button
          onClick={togglePlay}
          className="w-10 h-10 bg-emerald-500 hover:bg-emerald-600 rounded-full flex items-center justify-center transition-colors shadow-sm flex-shrink-0"
        >
          {playing ? <Pause className="w-4 h-4 text-white" /> : <Play className="w-4 h-4 text-white ml-0.5" />}
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Volume2 className="w-4 h-4 text-emerald-600" />
            <span className="text-xs font-medium text-slate-700">
              {tr ? 'Ses Kaydi' : 'Audio Recording'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-400 w-10 text-right">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 0}
              value={currentTime}
              onChange={handleSeek}
              className="flex-1 h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer accent-emerald-500"
            />
            <span className="text-[10px] text-slate-400 w-10">{formatTime(duration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
