import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Play, Pause, SkipForward, SkipBack, Loader2, Bot,
  User, Clock, MessageSquare, AlertCircle, CheckCircle2,
  Lightbulb, ChevronDown, Search, Mic, Calendar,
  FastForward, RotateCcw, Volume2, VolumeX
} from 'lucide-react';
import Pagination from '../../components/Pagination';

interface TranscriptEntry {
  role: string;
  text: string;
  timestamp?: string;
}

interface FeedbackNote {
  id: string;
  session_id: string;
  message_index: number;
  note_text: string;
  note_type: 'improvement' | 'positive' | 'warning';
}

interface Session {
  id: string;
  assignment_id: string;
  user_id: string;
  agent_id: string;
  status: string;
  completed_at: string | null;
  duration_seconds: number;
  score: number | null;
  transcript: TranscriptEntry[] | null;
  ai_feedback: FeedbackNote[] | null;
  audio_url: string | null;
  vapi_call_id: string | null;
}

interface Assignment {
  id: string;
  title: string;
  description: string;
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

export default function Playback() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [sessions, setSessions] = useState<Session[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [feedbackNotes, setFeedbackNotes] = useState<FeedbackNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarPage, setSidebarPage] = useState(1);
  const sidebarPerPage = 10;
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (isPlaying && selectedSession?.transcript) {
      if (currentIndex < selectedSession.transcript.length - 1) {
        timerRef.current = setTimeout(() => {
          setCurrentIndex(prev => prev + 1);
        }, 2000 / playbackSpeed);
      } else {
        setIsPlaying(false);
      }
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [isPlaying, currentIndex, playbackSpeed, selectedSession]);

  useEffect(() => {
    if (scrollRef.current) {
      const children = scrollRef.current.children;
      if (children[currentIndex]) {
        children[currentIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [currentIndex]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [sessionsRes, assignmentsRes, agentsRes, usersRes, feedbackRes] = await Promise.all([
        supabase
          .from('roleplay_sessions')
          .select('id, assignment_id, user_id, agent_id, status, completed_at, duration_seconds, score, transcript, ai_feedback, audio_url, vapi_call_id')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('status', 'completed')
          .order('completed_at', { ascending: false }),
        supabase
          .from('roleplay_assignments')
          .select('id, title, description')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('ai_agents')
          .select('id, name, name_tr')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('user_profiles')
          .select('id, email, full_name')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('roleplay_feedback_notes')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id),
      ]);

      const allSessions = sessionsRes.data || [];
      const visible = isAdmin ? allSessions : allSessions.filter(s => s.user_id === user?.id);
      setSessions(visible);
      setAssignments(assignmentsRes.data || []);
      setAgents(agentsRes.data || []);
      setAllUsers(usersRes.data || []);
      setFeedbackNotes(feedbackRes.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const getAgentName = (agentId: string) => {
    const a = agents.find(ag => ag.id === agentId);
    return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-');
  };
  const getUserName = (userId: string) => {
    const u = allUsers.find(usr => usr.id === userId);
    return u?.full_name || u?.email || '-';
  };
  const getAssignment = (id: string) => assignments.find(a => a.id === id);

  const getFeedbackForMessage = (sessionId: string, index: number) => {
    return feedbackNotes.filter(n => n.session_id === sessionId && n.message_index === index);
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleSelectSession = (session: Session) => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setAudioPlaying(false);
    setAudioCurrentTime(0);
    setAudioDuration(0);
    setSelectedSession(session);
    setCurrentIndex(0);
    setIsPlaying(false);

    if (session.audio_url || session.vapi_call_id) {
      loadSessionAudio(session.id);
    }
  };

  const handlePlayPause = () => setIsPlaying(!isPlaying);

  const loadSessionAudio = async (sessionId: string) => {
    setAudioLoading(true);
    setAudioError(null);
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession) throw new Error('No session');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-vapi-recording?session_id=${encodeURIComponent(sessionId)}`,
        {
          headers: {
            'Authorization': `Bearer ${authSession.access_token}`,
            'Apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
        }
      );

      if (response.status === 404) {
        setAudioLoading(false);
        return;
      }

      const contentType = response.headers.get('Content-Type') || '';
      if (!response.ok || contentType.includes('application/json')) {
        const errPayload = await response.json().catch(() => null);
        throw new Error(errPayload?.error || `HTTP ${response.status}`);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(objectUrl);
      audio.addEventListener('loadedmetadata', () => setAudioDuration(audio.duration));
      audio.addEventListener('timeupdate', () => setAudioCurrentTime(audio.currentTime));
      audio.addEventListener('ended', () => setAudioPlaying(false));
      audioRef.current = audio;
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Audio failed');
    } finally {
      setAudioLoading(false);
    }
  };
  const handlePrev = () => { setCurrentIndex(Math.max(0, currentIndex - 1)); setIsPlaying(false); };
  const handleNext = () => {
    if (selectedSession?.transcript) {
      setCurrentIndex(Math.min(selectedSession.transcript.length - 1, currentIndex + 1));
      setIsPlaying(false);
    }
  };
  const handleRestart = () => { setCurrentIndex(0); setIsPlaying(false); };

  const handleAudioPlayPause = () => {
    if (!audioRef.current) return;
    if (audioPlaying) {
      audioRef.current.pause();
      setAudioPlaying(false);
    } else {
      audioRef.current.play();
      setAudioPlaying(true);
    }
  };

  const handleAudioSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!audioRef.current) return;
    const time = parseFloat(e.target.value);
    audioRef.current.currentTime = time;
    setAudioCurrentTime(time);
  };

  const formatAudioTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const filteredSessions = sessions.filter(s => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const assignment = getAssignment(s.assignment_id);
    return (
      getAgentName(s.agent_id).toLowerCase().includes(term) ||
      getUserName(s.user_id).toLowerCase().includes(term) ||
      (assignment?.title || '').toLowerCase().includes(term)
    );
  });

  const noteTypeConfig = {
    improvement: { icon: Lightbulb, bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', iconColor: 'text-amber-500' },
    positive: { icon: CheckCircle2, bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', iconColor: 'text-emerald-500' },
    warning: { icon: AlertCircle, bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', iconColor: 'text-red-500' },
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Veriler yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {tr ? 'Oturum Tekrar Izleme' : 'Session Playback'}
        </h1>
        <p className="text-slate-500 mt-1">
          {tr ? 'Tamamlanan oturumlari adim adim tekrar izleyin' : 'Replay completed sessions step by step'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={tr ? 'Oturum ara...' : 'Search sessions...'}
                value={searchTerm}
                onChange={e => { setSearchTerm(e.target.value); setSidebarPage(1); }}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              />
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredSessions.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <Mic className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-xs">{tr ? 'Oturum bulunamadi' : 'No sessions found'}</p>
              </div>
            ) : (
              (() => {
                const totalSidebarPages = Math.ceil(filteredSessions.length / sidebarPerPage);
                const safeSidebarPage = Math.min(sidebarPage, totalSidebarPages || 1);
                const pagedSessions = filteredSessions.slice((safeSidebarPage - 1) * sidebarPerPage, safeSidebarPage * sidebarPerPage);
                return (
                  <>
                    <div className="max-h-[500px] overflow-y-auto divide-y divide-slate-100">
                      {pagedSessions.map(s => {
                        const assignment = getAssignment(s.assignment_id);
                        const isSelected = selectedSession?.id === s.id;
                        return (
                          <button
                            key={s.id}
                            onClick={() => handleSelectSession(s)}
                            className={`w-full p-4 text-left transition-all ${isSelected ? 'bg-sky-50 border-l-4 border-l-sky-500' : 'hover:bg-slate-50'}`}
                          >
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-semibold text-slate-900 truncate">{assignment?.title || s.id.slice(0, 8)}</p>
                              {(s.audio_url || s.vapi_call_id) && <Volume2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />}
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                              <span className="flex items-center gap-1"><Bot className="w-3 h-3" />{getAgentName(s.agent_id)}</span>
                              <span>{formatDuration(s.duration_seconds)}</span>
                            </div>
                            {isAdmin && (
                              <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                                <User className="w-3 h-3" />{getUserName(s.user_id)}
                              </p>
                            )}
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {s.completed_at ? formatDate(s.completed_at) : '-'}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                    {totalSidebarPages > 1 && (
                      <div className="px-3 border-t border-slate-100">
                        <Pagination
                          currentPage={safeSidebarPage}
                          totalPages={totalSidebarPages}
                          totalItems={filteredSessions.length}
                          itemsPerPage={sidebarPerPage}
                          onPageChange={(p) => { setSidebarPage(p); }}
                          labelTotal={tr ? 'oturum' : 'sessions'}
                          labelOf={tr ? '/' : 'of'}
                        />
                      </div>
                    )}
                  </>
                );
              })()
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          {!selectedSession ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-16 text-center">
              <div className="w-20 h-20 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Play className="w-10 h-10 text-slate-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-700 mb-1">
                {tr ? 'Bir oturum secin' : 'Select a session'}
              </h3>
              <p className="text-sm text-slate-400">
                {tr ? 'Soldaki listeden tekrar izlemek istediginiz oturumu secin' : 'Choose a session from the list to replay'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      {getAssignment(selectedSession.assignment_id)?.title || (tr ? 'Oturum' : 'Session')}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {selectedSession.transcript?.length || 0} {tr ? 'mesaj' : 'messages'}
                      {' '}/{' '}{formatDuration(selectedSession.duration_seconds)}
                    </p>
                  </div>
                  {selectedSession.score !== null && (
                    <div className={`px-3 py-1.5 rounded-lg text-sm font-bold ${
                      selectedSession.score >= 80 ? 'bg-emerald-100 text-emerald-700'
                        : selectedSession.score >= 60 ? 'bg-amber-100 text-amber-700'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {tr ? 'Puan' : 'Score'}: {selectedSession.score}
                    </div>
                  )}
                </div>

                <div className="w-full bg-slate-100 rounded-full h-2 mb-3">
                  <div
                    className="bg-sky-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${selectedSession.transcript ? ((currentIndex + 1) / selectedSession.transcript.length) * 100 : 0}%` }}
                  />
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button onClick={handleRestart} className="p-2 hover:bg-slate-100 rounded-lg transition-colors" title="Restart">
                    <RotateCcw className="w-4 h-4 text-slate-500" />
                  </button>
                  <button onClick={handlePrev} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                    <SkipBack className="w-4 h-4 text-slate-600" />
                  </button>
                  <button
                    onClick={handlePlayPause}
                    className="w-12 h-12 bg-sky-500 hover:bg-sky-600 rounded-full flex items-center justify-center transition-colors shadow-md"
                  >
                    {isPlaying ? <Pause className="w-5 h-5 text-white" /> : <Play className="w-5 h-5 text-white ml-0.5" />}
                  </button>
                  <button onClick={handleNext} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                    <SkipForward className="w-4 h-4 text-slate-600" />
                  </button>
                  <button
                    onClick={() => setPlaybackSpeed(playbackSpeed === 1 ? 2 : playbackSpeed === 2 ? 3 : 1)}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-600 transition-colors"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    {playbackSpeed}x
                  </button>
                  <span className="text-xs text-slate-400 ml-2">
                    {currentIndex + 1} / {selectedSession.transcript?.length || 0}
                  </span>
                </div>
              </div>

              {(selectedSession.audio_url || selectedSession.vapi_call_id) && !audioLoading && !audioError && audioRef.current && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleAudioPlayPause}
                      className="w-10 h-10 bg-emerald-500 hover:bg-emerald-600 rounded-full flex items-center justify-center transition-colors shadow-sm flex-shrink-0"
                    >
                      {audioPlaying ? <Pause className="w-4 h-4 text-white" /> : <Play className="w-4 h-4 text-white ml-0.5" />}
                    </button>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Volume2 className="w-4 h-4 text-emerald-600" />
                        <span className="text-xs font-medium text-slate-700">
                          {tr ? 'Ses Kaydi' : 'Audio Recording'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400 w-10 text-right">{formatAudioTime(audioCurrentTime)}</span>
                        <input
                          type="range"
                          min={0}
                          max={audioDuration || 0}
                          value={audioCurrentTime}
                          onChange={handleAudioSeek}
                          className="flex-1 h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer accent-emerald-500"
                        />
                        <span className="text-[10px] text-slate-400 w-10">{formatAudioTime(audioDuration)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {audioLoading && (
                <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs text-slate-500">
                    {tr ? 'Ses kaydi getiriliyor...' : 'Loading audio...'}
                  </span>
                </div>
              )}

              {audioError && (
                <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl">
                  <VolumeX className="w-4 h-4 text-rose-400" />
                  <span className="text-xs text-rose-600">
                    {tr ? 'Ses kaydi yuklenemedi' : 'Failed to load recording'}
                  </span>
                </div>
              )}

              {!selectedSession.audio_url && !selectedSession.vapi_call_id && (
                <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <VolumeX className="w-4 h-4 text-slate-400" />
                  <span className="text-xs text-slate-500">
                    {tr ? 'Bu oturum icin ses kaydi mevcut degil' : 'No audio recording available for this session'}
                  </span>
                </div>
              )}

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                <div ref={scrollRef} className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                  {selectedSession.transcript?.map((entry, i) => {
                    const notes = getFeedbackForMessage(selectedSession.id, i);
                    const isVisible = i <= currentIndex;
                    const isCurrent = i === currentIndex;

                    return (
                      <div
                        key={i}
                        className={`transition-all duration-300 ${isVisible ? 'opacity-100' : 'opacity-20'} ${isCurrent ? 'scale-[1.01]' : ''}`}
                      >
                        <div className={`flex gap-3 ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          {entry.role !== 'user' && (
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                              <Bot className="w-4 h-4 text-white" />
                            </div>
                          )}
                          <div className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                            entry.role === 'user'
                              ? `bg-sky-600 text-white rounded-br-md ${isCurrent ? 'ring-2 ring-sky-300' : ''}`
                              : `bg-slate-100 text-slate-800 rounded-bl-md ${isCurrent ? 'ring-2 ring-slate-300' : ''}`
                          }`}>
                            <p className="text-sm leading-relaxed">{entry.text}</p>
                            <p className="text-[10px] mt-1 opacity-60">#{i + 1}</p>
                          </div>
                          {entry.role === 'user' && (
                            <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center flex-shrink-0">
                              <User className="w-4 h-4 text-white" />
                            </div>
                          )}
                        </div>

                        {isVisible && notes.length > 0 && (
                          <div className="mt-2 ml-11 space-y-2">
                            {notes.map(note => {
                              const config = noteTypeConfig[note.note_type];
                              const Icon = config.icon;
                              return (
                                <div key={note.id} className={`flex items-start gap-2 p-3 rounded-xl border ${config.bg} ${config.border}`}>
                                  <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${config.iconColor}`} />
                                  <p className={`text-xs leading-relaxed ${config.text}`}>{note.note_text}</p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
