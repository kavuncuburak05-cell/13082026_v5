import { useState, useEffect, useRef, memo, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Loader2, Eye, Mic, Bot, AlertTriangle,
  Lightbulb, ThumbsUp, MessageSquare, Activity, Radio,
  ChevronRight, RefreshCw, Smile, Image, Square, Play, Pause, X
} from 'lucide-react';

interface ActiveSession {
  id: string;
  user_id: string;
  agent_id: string;
  assignment_id: string;
  started_at: string;
  duration_seconds: number;
  transcript: { role: string; text: string }[] | null;
}

interface CoachingTip {
  id: string;
  session_id: string;
  tip_text: string;
  tip_type: string;
  trigger_keyword: string | null;
  timestamp_seconds: number | null;
  sent_by_id: string | null;
  sent_by_name: string | null;
  media_url: string | null;
  media_type: 'audio' | 'image' | null;
  created_at: string;
}

interface Assignment {
  id: string;
  title: string;
  duration_minutes: number | null;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

const TIP_TYPES = {
  suggestion: { icon: Lightbulb, color: 'text-sky-600', bg: 'bg-sky-50', border: 'border-sky-200', label_tr: 'Oneri', label_en: 'Suggestion' },
  warning: { icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', label_tr: 'Uyari', label_en: 'Warning' },
  praise: { icon: ThumbsUp, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', label_tr: 'Tebrik', label_en: 'Praise' },
};

export default function LiveCoaching() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const initialLoadDone = useRef(false);

  const [observingSession, setObservingSession] = useState<ActiveSession | null>(null);

  useEffect(() => {
    if (userProfile?.tenant_id) {
      fetchData();
      cleanupStaleSessions();
    }
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    if (!userProfile?.tenant_id) return;
    const channel = supabase
      .channel(`live-coaching-${userProfile.tenant_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roleplay_sessions', filter: `tenant_id=eq.${userProfile.tenant_id}` }, () => fetchSessions())
      .subscribe();
    const interval = setInterval(fetchSessions, 15000);
    return () => { supabase.removeChannel(channel); clearInterval(interval); };
  }, [userProfile?.tenant_id]);

  const fetchSessions = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const { data } = await supabase.from('roleplay_sessions')
        .select('id, user_id, agent_id, assignment_id, started_at, duration_seconds')
        .eq('tenant_id', userProfile.tenant_id).eq('status', 'in_progress').gte('started_at', thirtyMinAgo);

      if (data && data.length > 0) {
        const assignmentIds = [...new Set(data.map(s => s.assignment_id).filter(Boolean))];
        let durMap: Record<string, number> = {};
        if (assignmentIds.length > 0) {
          const { data: asgData } = await supabase.from('roleplay_assignments')
            .select('id, duration_minutes')
            .in('id', assignmentIds);
          if (asgData) {
            asgData.forEach(a => { if (a.duration_minutes) durMap[a.id] = a.duration_minutes; });
          }
        }
        const now = Date.now();
        const filtered = data.filter(s => {
          const elapsedSec = Math.floor((now - new Date(s.started_at).getTime()) / 1000);
          const maxDur = durMap[s.assignment_id];
          if (maxDur && elapsedSec > (maxDur * 60) + 60) return false;
          return true;
        });
        setActiveSessions(filtered);
      } else {
        setActiveSessions([]);
      }
    } catch { /* silent */ }
  };

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      if (!initialLoadDone.current) setLoading(true);
      const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const [sessRes, agRes, asgRes, usrRes] = await Promise.all([
        supabase.from('roleplay_sessions').select('id, user_id, agent_id, assignment_id, started_at, duration_seconds')
          .eq('tenant_id', userProfile.tenant_id).eq('status', 'in_progress').gte('started_at', thirtyMinAgo),
        supabase.from('ai_agents').select('id, name, name_tr').eq('tenant_id', userProfile.tenant_id),
        supabase.from('roleplay_assignments').select('id, title, duration_minutes').eq('tenant_id', userProfile.tenant_id),
        supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id),
      ]);

      setAgents(agRes.data || []);
      setAssignments(asgRes.data || []);
      setAllUsers(usrRes.data || []);

      const sessions = sessRes.data || [];
      if (sessions.length > 0 && asgRes.data) {
        const durMap: Record<string, number> = {};
        asgRes.data.forEach((a: any) => { if (a.duration_minutes) durMap[a.id] = a.duration_minutes; });
        const now = Date.now();
        const filtered = sessions.filter(s => {
          const elapsedSec = Math.floor((now - new Date(s.started_at).getTime()) / 1000);
          const maxDur = durMap[s.assignment_id];
          if (maxDur && elapsedSec > (maxDur * 60) + 60) return false;
          return true;
        });
        setActiveSessions(filtered);
      } else {
        setActiveSessions(sessions);
      }

      initialLoadDone.current = true;
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const cleanupStaleSessions = async () => {
    if (!userProfile?.tenant_id || !isAdmin) return;
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { data: staleSessions } = await supabase.from('roleplay_sessions')
        .select('id')
        .eq('tenant_id', userProfile.tenant_id)
        .eq('status', 'in_progress')
        .lt('started_at', oneHourAgo);
      if (staleSessions && staleSessions.length > 0) {
        const ids = staleSessions.map(s => s.id);
        await supabase.from('roleplay_sessions')
          .update({ status: 'completed', completed_at: new Date().toISOString() })
          .in('id', ids);
      }
    } catch { /* silent */ }
  };

  const getUserName = (id: string) => { const u = allUsers.find(x => x.id === id); return u?.full_name || u?.email || '-'; };
  const getAgentName = (id: string) => { const a = agents.find(x => x.id === id); return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-'); };
  const getAssignmentTitle = (id: string) => assignments.find(a => a.id === id)?.title || '-';

  const getElapsedTime = (startedAt: string) => {
    const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
    const m = Math.floor(elapsed / 60);
    const s = elapsed % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  if (observingSession) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setObservingSession(null)} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center">
              <ChevronRight className="w-4 h-4 text-slate-500 rotate-180" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Radio className="w-5 h-5 text-red-500 animate-pulse" />
                {tr ? 'Canli Kocluk' : 'Live Coaching'}
              </h1>
              <p className="text-slate-500 text-sm">{getUserName(observingSession.user_id)} - {getAgentName(observingSession.agent_id)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 border border-red-200 rounded-xl">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-xs font-bold text-red-600">{tr ? 'CANLI' : 'LIVE'}</span>
            <span className="text-xs text-red-500">{getElapsedTime(observingSession.started_at)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LiveTranscriptPanel
            sessionId={observingSession.id}
            userName={getUserName(observingSession.user_id)}
            agentName={getAgentName(observingSession.agent_id)}
            tr={tr}
          />
          <CoachingTipsPanel
            sessionId={observingSession.id}
            tenantId={userProfile?.tenant_id || ''}
            userId={user?.id || ''}
            coachName={userProfile?.full_name || userProfile?.email || ''}
            isAdmin={isAdmin}
            tr={tr}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Canli Kocluk' : 'Live Coaching'}</h1>
          <p className="text-slate-500 mt-1">{tr ? 'Aktif gorusmeleri gozlemleyin ve aninda geri bildirim verin' : 'Observe active sessions and provide real-time feedback'}</p>
        </div>
        <button onClick={fetchData} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
          <RefreshCw className="w-4 h-4" /> {tr ? 'Yenile' : 'Refresh'}
        </button>
      </div>

      <div className="bg-gradient-to-r from-slate-800 to-slate-900 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white/10 backdrop-blur-sm rounded-2xl flex items-center justify-center">
            <Radio className="w-7 h-7 text-red-400" />
          </div>
          <div>
            <p className="text-white/60 text-sm">{tr ? 'Aktif Oturumlar' : 'Active Sessions'}</p>
            <p className="text-3xl font-bold">{activeSessions.length}</p>
          </div>
          {activeSessions.length > 0 && (
            <div className="ml-auto flex items-center gap-2 px-3 py-1.5 bg-red-500/20 border border-red-500/30 rounded-xl">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              <span className="text-xs font-bold text-red-300">{tr ? 'CANLI' : 'LIVE'}</span>
            </div>
          )}
        </div>
      </div>

      {activeSessions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
          <Activity className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700 mb-1">{tr ? 'Su an aktif oturum yok' : 'No active sessions right now'}</h3>
          <p className="text-sm text-slate-400">{tr ? 'Calisanlar oturum baslattiginda burada gorunecek' : 'Sessions will appear here when employees start them'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeSessions.map(session => {
            const assignment = assignments.find(a => a.id === session.assignment_id);
            return (
              <div key={session.id} className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md transition-all">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl flex items-center justify-center">
                        <Mic className="w-6 h-6 text-white" />
                      </div>
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white animate-pulse" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{assignment?.title || (tr ? 'Oturum' : 'Session')}</p>
                      <p className="text-xs text-slate-500">{getUserName(session.user_id)}</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-1 rounded">{getElapsedTime(session.started_at)}</span>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-slate-400 mb-4">
                  <span className="flex items-center gap-1"><Bot className="w-3 h-3" />{getAgentName(session.agent_id)}</span>
                </div>
                {isAdmin && (
                  <button onClick={() => setObservingSession(session)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-semibold hover:shadow-md transition-all">
                    <Eye className="w-4 h-4" /> {tr ? 'Gozlemle & Kocluk Yap' : 'Observe & Coach'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// --- Isolated sub-components with their own state & subscriptions ---

const LiveTranscriptPanel = memo(function LiveTranscriptPanel({ sessionId, userName, agentName, tr }: {
  sessionId: string;
  userName: string;
  agentName: string;
  tr: boolean;
}) {
  const [transcript, setTranscript] = useState<{ role: string; text: string }[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initial fetch
    supabase.from('roleplay_sessions').select('transcript').eq('id', sessionId).maybeSingle()
      .then(({ data }) => { if (data?.transcript) setTranscript(data.transcript); });

    // Realtime subscription for transcript updates only
    const channel = supabase
      .channel(`live-transcript-${sessionId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'roleplay_sessions',
        filter: `id=eq.${sessionId}`,
      }, (payload) => {
        const updated = payload.new as any;
        if (updated.transcript) setTranscript(updated.transcript);
      })
      .subscribe();

    // Backup poll - only transcript column
    const poll = setInterval(async () => {
      const { data } = await supabase.from('roleplay_sessions')
        .select('transcript').eq('id', sessionId).maybeSingle();
      if (data?.transcript) setTranscript(data.transcript);
    }, 10000);

    return () => { supabase.removeChannel(channel); clearInterval(poll); };
  }, [sessionId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript.length]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-sky-100 rounded-lg flex items-center justify-center"><MessageSquare className="w-4 h-4 text-sky-600" /></div>
          <h3 className="text-sm font-bold text-slate-900">{tr ? 'Canli Transkript' : 'Live Transcript'}</h3>
        </div>
        {transcript.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
            <span className="text-[10px] font-semibold text-slate-500">{transcript.length} {tr ? 'mesaj' : 'msgs'}</span>
          </div>
        )}
      </div>
      <div className="p-5 h-[500px] overflow-y-auto space-y-3">
        {transcript.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
            <Mic className="w-10 h-10 mb-3 opacity-30 animate-pulse" />
            <p className="text-sm">{tr ? 'Gorusme basladiginda metinler burada gorunecek...' : 'Transcript will appear here when the call starts...'}</p>
          </div>
        ) : (
          <>
            {transcript.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-sky-500 text-white rounded-br-md' : 'bg-slate-100 text-slate-700 rounded-bl-md'}`}>
                  <p className="text-[10px] font-bold mb-0.5 opacity-60">{msg.role === 'user' ? userName : agentName}</p>
                  {msg.text}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </>
        )}
      </div>
    </div>
  );
});

const CoachingTipsPanel = memo(function CoachingTipsPanel({ sessionId, tenantId, userId, coachName, isAdmin, tr }: {
  sessionId: string;
  tenantId: string;
  userId: string;
  coachName: string;
  isAdmin: boolean;
  tr: boolean;
}) {
  const [tips, setTips] = useState<CoachingTip[]>([]);
  const [newTip, setNewTip] = useState('');
  const [tipType, setTipType] = useState<'suggestion' | 'warning' | 'praise'>('suggestion');
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const tipsEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.from('roleplay_coaching_tips').select('*')
      .eq('session_id', sessionId).order('created_at', { ascending: true })
      .then(({ data }) => { if (data) setTips(data); });

    const channel = supabase
      .channel(`coaching-tips-${sessionId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'roleplay_coaching_tips',
        filter: `session_id=eq.${sessionId}`,
      }, (payload) => {
        setTips(prev => [...prev, payload.new as CoachingTip]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [sessionId]);

  useEffect(() => {
    tipsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [tips.length]);

  useEffect(() => {
    if (!showEmoji) return;
    const handler = (e: MouseEvent) => {
      if (emojiRef.current && !emojiRef.current.contains(e.target as Node)) setShowEmoji(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showEmoji]);

  const insertEmoji = useCallback((emoji: string) => {
    setNewTip(prev => prev + emoji);
    inputRef.current?.focus();
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4' });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        setAudioBlob(blob);
        setAudioPreviewUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => setRecordingTime(prev => prev + 1), 1000);
    } catch { /* mic denied */ }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  const clearAudio = () => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioBlob(null);
    setAudioPreviewUrl(null);
    setRecordingTime(0);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const clearImage = () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImageFile(null);
    setImagePreviewUrl(null);
  };

  const uploadMedia = async (blob: Blob, ext: string): Promise<string | null> => {
    const path = `${tenantId}/${sessionId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('coaching-media').upload(path, blob);
    if (error) return null;
    const { data } = supabase.storage.from('coaching-media').getPublicUrl(path);
    return data.publicUrl;
  };

  const sendTip = async () => {
    const hasText = newTip.trim().length > 0;
    const hasAudio = !!audioBlob;
    const hasImage = !!imageFile;
    if ((!hasText && !hasAudio && !hasImage) || !tenantId || sending) return;
    setSending(true);
    setShowEmoji(false);

    let mediaUrl: string | null = null;
    let mediaType: 'audio' | 'image' | null = null;

    if (hasAudio) {
      const ext = audioBlob!.type.includes('webm') ? 'webm' : 'mp4';
      mediaUrl = await uploadMedia(audioBlob!, ext);
      mediaType = 'audio';
    } else if (hasImage) {
      const ext = imageFile!.name.split('.').pop() || 'jpg';
      mediaUrl = await uploadMedia(imageFile!, ext);
      mediaType = 'image';
    }

    await supabase.from('roleplay_coaching_tips').insert({
      tenant_id: tenantId,
      session_id: sessionId,
      tip_text: hasText ? newTip.trim() : (mediaType === 'audio' ? (tr ? 'Sesli mesaj' : 'Voice message') : (tr ? 'Gorsel' : 'Image')),
      tip_type: tipType,
      sent_by_id: userId,
      sent_by_name: coachName,
      media_url: mediaUrl,
      media_type: mediaType,
    });

    setNewTip('');
    clearAudio();
    clearImage();
    setSending(false);
    inputRef.current?.focus();
  };

  const fmtTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
        <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center"><Lightbulb className="w-4 h-4 text-amber-600" /></div>
        <h3 className="text-sm font-bold text-slate-900">{tr ? 'Kocluk Ipuclari' : 'Coaching Tips'}</h3>
        {tips.length > 0 && (
          <span className="ml-auto text-[10px] font-semibold text-slate-400">{tips.length}</span>
        )}
      </div>
      <div className="flex-1 p-5 overflow-y-auto space-y-3 h-[400px]">
        {tips.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-slate-400">
            <Lightbulb className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-xs">{tr ? 'Henuz ipucu gonderilmedi' : 'No tips sent yet'}</p>
          </div>
        ) : (
          <>
            {tips.map(tip => {
              const config = TIP_TYPES[tip.tip_type as keyof typeof TIP_TYPES] || TIP_TYPES.suggestion;
              const TipIcon = config.icon;
              return (
                <div key={tip.id} className={`p-3 rounded-xl border ${config.bg} ${config.border}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <TipIcon className={`w-4 h-4 ${config.color}`} />
                    <span className={`text-[10px] font-bold uppercase ${config.color}`}>{tr ? config.label_tr : config.label_en}</span>
                    {tip.sent_by_name && (
                      <span className="text-[10px] font-semibold text-slate-500">{tip.sent_by_name}</span>
                    )}
                    <span className="text-[10px] text-slate-400 ml-auto">{new Date(tip.created_at).toLocaleTimeString(tr ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  {tip.media_type !== 'audio' && tip.media_type !== 'image' && (
                    <p className="text-sm text-slate-700">{tip.tip_text}</p>
                  )}
                  {tip.media_type === 'audio' && tip.media_url && (
                    <div className="mt-1.5">
                      {tip.tip_text && tip.tip_text !== (tr ? 'Sesli mesaj' : 'Voice message') && tip.tip_text !== 'Sesli mesaj' && tip.tip_text !== 'Voice message' && (
                        <p className="text-sm text-slate-700 mb-1.5">{tip.tip_text}</p>
                      )}
                      <AudioPlayer src={tip.media_url} />
                    </div>
                  )}
                  {tip.media_type === 'image' && tip.media_url && (
                    <div className="mt-1.5">
                      {tip.tip_text && tip.tip_text !== (tr ? 'Gorsel' : 'Image') && tip.tip_text !== 'Gorsel' && tip.tip_text !== 'Image' && (
                        <p className="text-sm text-slate-700 mb-1.5">{tip.tip_text}</p>
                      )}
                      <img src={tip.media_url} alt="" className="max-w-full max-h-48 rounded-lg object-cover cursor-pointer hover:opacity-90 transition-opacity" onClick={() => window.open(tip.media_url!, '_blank')} />
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={tipsEndRef} />
          </>
        )}
      </div>

      {isAdmin && (
        <div className="p-4 border-t border-slate-100">
          <div className="flex items-center gap-2 mb-3">
            {(Object.keys(TIP_TYPES) as Array<keyof typeof TIP_TYPES>).map(type => {
              const config = TIP_TYPES[type];
              const Icon = config.icon;
              return (
                <button key={type} onClick={() => setTipType(type)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    tipType === type ? `${config.bg} ${config.color} border ${config.border}` : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}>
                  <Icon className="w-3 h-3" /> {tr ? config.label_tr : config.label_en}
                </button>
              );
            })}
          </div>

          {/* Audio preview */}
          {audioPreviewUrl && (
            <div className="flex items-center gap-2 mb-3 p-2.5 bg-sky-50 border border-sky-200 rounded-xl">
              <Mic className="w-4 h-4 text-sky-600 shrink-0" />
              <audio src={audioPreviewUrl} controls className="h-8 flex-1 [&::-webkit-media-controls-panel]:bg-sky-50" />
              <button onClick={clearAudio} className="p-1 hover:bg-sky-100 rounded-lg transition-colors">
                <X className="w-4 h-4 text-sky-600" />
              </button>
            </div>
          )}

          {/* Image preview */}
          {imagePreviewUrl && (
            <div className="relative mb-3 inline-block">
              <img src={imagePreviewUrl} alt="" className="max-h-32 rounded-xl border border-slate-200" />
              <button onClick={clearImage} className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-md hover:bg-red-600 transition-colors">
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="relative">
            {showEmoji && (
              <div ref={emojiRef} className="absolute bottom-full mb-2 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-20">
                <EmojiGrid onSelect={insertEmoji} tr={tr} />
              </div>
            )}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 flex items-center">
                <input
                  ref={inputRef}
                  value={newTip}
                  onChange={e => setNewTip(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !recording && sendTip()}
                  disabled={recording}
                  className="w-full border border-slate-200 rounded-xl pl-3 pr-24 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 outline-none disabled:bg-slate-50"
                  placeholder={recording ? (tr ? 'Kayit yapiliyor...' : 'Recording...') : (tr ? 'Kocluk ipucu yazin...' : 'Type coaching tip...')}
                />
                <div className="absolute right-2 flex items-center gap-0.5">
                  <button type="button" onClick={() => setShowEmoji(prev => !prev)}
                    className={`p-1 rounded-lg transition-colors ${showEmoji ? 'bg-sky-100 text-sky-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}>
                    <Smile className="w-4.5 h-4.5" />
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
                  <button type="button" onClick={() => fileInputRef.current?.click()} disabled={recording}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-40">
                    <Image className="w-4.5 h-4.5" />
                  </button>
                  {recording ? (
                    <button type="button" onClick={stopRecording}
                      className="p-1 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 transition-colors animate-pulse">
                      <Square className="w-4 h-4" />
                    </button>
                  ) : (
                    <button type="button" onClick={startRecording} disabled={!!audioBlob}
                      className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-40">
                      <Mic className="w-4.5 h-4.5" />
                    </button>
                  )}
                </div>
              </div>
              {recording ? (
                <div className="px-3 py-2.5 bg-red-50 border border-red-200 rounded-xl text-sm font-mono text-red-600 whitespace-nowrap">
                  {fmtTime(recordingTime)}
                </div>
              ) : (
                <button onClick={sendTip} disabled={(!newTip.trim() && !audioBlob && !imageFile) || sending}
                  className="px-4 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-medium disabled:opacity-50 transition-colors whitespace-nowrap">
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : (tr ? 'Gonder' : 'Send')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

function AudioPlayer({ src }: { src: string }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => { setProgress(a.currentTime); };
    const onMeta = () => { setDuration(a.duration); };
    const onEnd = () => { setPlaying(false); setProgress(0); };
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('ended', onEnd);
    return () => { a.removeEventListener('timeupdate', onTime); a.removeEventListener('loadedmetadata', onMeta); a.removeEventListener('ended', onEnd); };
  }, []);

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) { audioRef.current.pause(); } else { audioRef.current.play(); }
    setPlaying(!playing);
  };

  const fmtSec = (s: number) => {
    if (!isFinite(s)) return '0:00';
    return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
  };

  const pct = duration > 0 ? (progress / duration) * 100 : 0;

  return (
    <div className="flex items-center gap-2 bg-white/60 rounded-lg p-2 border border-slate-200/50">
      <audio ref={audioRef} src={src} preload="metadata" />
      <button onClick={toggle} className="w-8 h-8 rounded-full bg-sky-500 text-white flex items-center justify-center shrink-0 hover:bg-sky-600 transition-colors">
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>
      <div className="flex-1 min-w-0">
        <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden cursor-pointer"
          onClick={(e) => {
            if (!audioRef.current || !duration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            audioRef.current.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
          }}>
          <div className="h-full bg-sky-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <span className="text-[10px] font-mono text-slate-500 shrink-0">{fmtSec(progress)}/{fmtSec(duration)}</span>
    </div>
  );
}

const EMOJI_CATEGORIES = [
  { label_tr: 'Sik', label_en: 'Frequent', emojis: ['👍', '👏', '💪', '🎯', '✅', '⭐', '🔥', '💡', '❤️', '🙌', '👀', '🤝'] },
  { label_tr: 'Yuzler', label_en: 'Faces', emojis: ['😊', '😄', '🤩', '😎', '🤔', '😮', '😅', '🫡', '🥳', '😤', '🧐', '😬'] },
  { label_tr: 'El', label_en: 'Hands', emojis: ['👆', '👇', '👈', '👉', '✋', '🤚', '🖐️', '✌️', '🤞', '🫰', '☝️', '💅'] },
  { label_tr: 'Semboller', label_en: 'Symbols', emojis: ['✨', '💫', '🏆', '🎖️', '📌', '📍', '🚀', '💬', '📢', '🔔', '⚡', '🎉'] },
  { label_tr: 'Isaretler', label_en: 'Signs', emojis: ['⚠️', '🚫', '❌', '⛔', '🔴', '🟢', '🟡', '🔵', '🏁', '🛑', '♻️', '💯'] },
];

function EmojiGrid({ onSelect, tr }: { onSelect: (emoji: string) => void; tr: boolean }) {
  const [activeTab, setActiveTab] = useState(0);
  const cat = EMOJI_CATEGORIES[activeTab];

  return (
    <div>
      <div className="flex gap-1 mb-2 overflow-x-auto pb-1">
        {EMOJI_CATEGORIES.map((c, i) => (
          <button key={i} onClick={() => setActiveTab(i)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
              activeTab === i ? 'bg-sky-100 text-sky-700' : 'text-slate-500 hover:bg-slate-100'
            }`}>
            {tr ? c.label_tr : c.label_en}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-6 gap-1">
        {cat.emojis.map((emoji, i) => (
          <button key={i} onClick={() => onSelect(emoji)}
            className="w-9 h-9 flex items-center justify-center text-xl rounded-lg hover:bg-slate-100 transition-colors">
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
