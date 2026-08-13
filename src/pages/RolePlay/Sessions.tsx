import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { runSessionAnalysis } from '../../utils/sessionAnalysis';
import RolePlayCallScreen from './RolePlayCallScreen';
import {
  Play, Clock, CheckCircle2, AlertTriangle, X, Loader2, Bot,
  Calendar, User, Filter, BarChart3, MessageSquare,
  Circle, Timer, Award, Phone, ClipboardList, ArrowRight, Users
} from 'lucide-react';
import SessionSocial from '../../components/SessionSocial';
import { Confetti } from '../../components/Confetti';
import Pagination from '../../components/Pagination';

interface Assignment {
  id: string;
  agent_id: string;
  assigned_to: string;
  assigned_by: string;
  title: string;
  description: string;
  due_date: string | null;
  duration_minutes: number | null;
  status: string;
  created_at: string;
}

interface Session {
  id: string;
  assignment_id: string;
  user_id: string;
  agent_id: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number;
  score: number | null;
  notes: string;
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
  persona: string | null;
  task_properties: string | null;
}

export default function RolePlaySessions() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const canStart = hasPermission('roleplay.sessions.start');

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<{ id: string; email: string; full_name: string | null }[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [vapiPublicKey, setVapiPublicKey] = useState('');

  const [activeCallAssignment, setActiveCallAssignment] = useState<Assignment | null>(null);
  const [activeCallAgent, setActiveCallAgent] = useState<Agent | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [showBriefing, setShowBriefing] = useState(false);
  const [showCallScreen, setShowCallScreen] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [autoScoringStatus, setAutoScoringStatus] = useState<'idle' | 'scoring' | 'done' | 'error'>('idle');
  const [startingSessionId, setStartingSessionId] = useState<string | null>(null);
  const [briefingActivePlayers, setBriefingActivePlayers] = useState<number>(0);
  const VAPI_MAX_CONCURRENT = 10;
  const [myPage, setMyPage] = useState(1);
  const [myPerPage, setMyPerPage] = useState(10);
  const [othersPage, setOthersPage] = useState(1);
  const [othersPerPage, setOthersPerPage] = useState(10);

  useEffect(() => {
    if (user?.id && userProfile?.tenant_id) {
      fetchData(true);
      loadApiKeys();
      supabase.rpc('cleanup_stuck_sessions').then(() => {});
    }
  }, [user?.id, userProfile?.tenant_id]);

  const isInCallRef = useRef(false);
  const fetchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isInCallRef.current = showCallScreen || showBriefing;
  }, [showCallScreen, showBriefing]);

  useEffect(() => {
    if (!user?.id || !userProfile?.tenant_id) return;

    const debouncedFetch = () => {
      if (isInCallRef.current) return;
      if (fetchDebounceRef.current) clearTimeout(fetchDebounceRef.current);
      fetchDebounceRef.current = setTimeout(() => fetchData(), 2000);
    };

    const channel = supabase
      .channel(`roleplay-sessions-${userProfile.tenant_id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'roleplay_sessions', filter: `tenant_id=eq.${userProfile.tenant_id}` },
        debouncedFetch
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'roleplay_assignments' },
        debouncedFetch
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      if (fetchDebounceRef.current) clearTimeout(fetchDebounceRef.current);
    };
  }, [user?.id, userProfile?.tenant_id]);

  const loadApiKeys = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      const { data } = await supabase
        .from('tenants')
        .select('vapi_public_key')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();
      if (data?.vapi_public_key) setVapiPublicKey(data.vapi_public_key);
    } catch (err) {
      console.error('Error loading API keys:', err);
    }
  };

  const fetchData = async (isInitial = false) => {
    if (!user?.id || !userProfile?.tenant_id) return;
    try {
      if (isInitial) setInitialLoading(true);

      const promises: Promise<any>[] = [
        supabase.from('roleplay_assignments').select('*').order('created_at', { ascending: false }),
        supabase.from('roleplay_sessions').select('*').order('created_at', { ascending: false }),
        supabase.from('ai_agents').select('id, name, name_tr, description, platform, model, elevenlabs_agent_id, vapi_assistant_id, persona, task_properties, avatar_url').eq('tenant_id', userProfile.tenant_id),
      ];

      if (isAdmin) {
        promises.push(supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id));
      }

      const results = await Promise.all(promises);
      if (results[0].error) throw results[0].error;
      if (results[1].error) throw results[1].error;
      if (results[2].error) throw results[2].error;

      setAssignments(results[0].data || []);
      setSessions(results[1].data || []);
      setAgents(results[2].data || []);

      if (isAdmin && results[3]) {
        if (results[3].error) throw results[3].error;
        setAllUsers(results[3].data || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Veri yüklenirken hata oluştu');
    } finally {
      if (isInitial) setInitialLoading(false);
    }
  };

  const handleStartSession = async (assignment: Assignment) => {
    if (!user?.id || !userProfile?.tenant_id) return;

    const agent = agents.find(a => a.id === assignment.agent_id);
    if (!agent) {
      setError(tr ? 'Agent bulunamadı' : 'Agent not found');
      return;
    }
    if (agent.platform === 'vapi' && !agent.vapi_assistant_id) {
      setError(tr ? 'Bu agent için asistan ID bulunamadı' : 'Assistant ID not found');
      return;
    }
    if (agent.platform === 'elevenlabs' && !agent.elevenlabs_agent_id) {
      setError(tr ? 'Bu agent için asistan ID bulunamadı' : 'Assistant ID not found');
      return;
    }

    // Concurrent session check - prevent same user from having multiple active sessions
    const { count: activeCount } = await supabase
      .from('roleplay_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .in('status', ['in_progress', 'active']);

    if (activeCount && activeCount > 0) {
      setError(tr
        ? 'Zaten aktif bir oturumunuz var. Yeni bir oturum başlatmak için mevcut oturumu tamamlayın.'
        : 'You already have an active session. Please complete your current session before starting a new one.');
      return;
    }

    setStartingSessionId(assignment.id);

    try {
      const [{ data: sessionData, error: insertError }] = await Promise.all([
        supabase
          .from('roleplay_sessions')
          .insert({
            tenant_id: userProfile.tenant_id,
            assignment_id: assignment.id,
            user_id: user.id,
            agent_id: assignment.agent_id,
            status: 'in_progress',
          })
          .select()
          .single(),
        supabase
          .from('roleplay_assignments')
          .update({ status: 'in_progress', updated_at: new Date().toISOString() })
          .eq('id', assignment.id),
      ]);

      if (insertError) throw insertError;

      setActiveCallAssignment(assignment);
      setActiveCallAgent(agent);
      setActiveSessionId(sessionData.id);
      setShowBriefing(true);
      setShowCallScreen(false);

      // Fetch active player count for briefing display
      supabase.rpc('get_active_vapi_session_count', { p_tenant_id: userProfile.tenant_id })
        .then(({ data }) => { if (data !== null) setBriefingActivePlayers(data); });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oturum başlatılırken hata oluştu');
    } finally {
      setStartingSessionId(null);
    }
  };

  const handleResumeSession = (assignment: Assignment, session: Session) => {
    const agent = agents.find(a => a.id === assignment.agent_id);
    if (!agent) return;
    setActiveCallAssignment(assignment);
    setActiveCallAgent(agent);
    setActiveSessionId(session.id);
    setShowBriefing(true);
    setShowCallScreen(false);
  };

  const handleStartCall = () => {
    setShowBriefing(false);
    setShowCallScreen(true);
    setAutoScoringStatus('idle');
  };

  const handleCloseBriefing = () => {
    setShowBriefing(false);
    setActiveCallAssignment(null);
    setActiveCallAgent(null);
    setActiveSessionId(null);
  };

  const handleCallComplete = async (transcript: any[], durationSeconds: number, vapiCallId?: string) => {
    const sessionId = activeSessionId;
    const agentId = activeCallAgent?.id;

    if (sessionId) {
      try {
        const transcriptForDb = transcript.map(t => ({
          role: t.role,
          text: t.text,
          timestamp: t.timestamp instanceof Date ? t.timestamp.toISOString() : t.timestamp,
        }));

        const updatePayload: any = {
          status: 'completed',
          completed_at: new Date().toISOString(),
          duration_seconds: durationSeconds,
          transcript: transcriptForDb,
        };
        if (vapiCallId) {
          updatePayload.vapi_call_id = vapiCallId;
        }

        await supabase
          .from('roleplay_sessions')
          .update(updatePayload)
          .eq('id', sessionId);

        if (activeCallAssignment) {
          await supabase
            .from('roleplay_assignments')
            .update({ status: 'completed', updated_at: new Date().toISOString() })
            .eq('id', activeCallAssignment.id);
        }

        if (agentId && user?.id && userProfile?.tenant_id && transcriptForDb.length > 0) {
          setAutoScoringStatus('scoring');
          runSessionAnalysis({
            sessionId,
            tenantId: userProfile.tenant_id,
            agentId,
            userId: user.id,
            transcript: transcriptForDb,
            language,
          }).then(() => {
            setAutoScoringStatus('done');
            fetchData();
          }).catch(() => {
            setAutoScoringStatus('error');
          });
        }

        // Fetch recording URL from VAPI after a short delay (recording needs time to process)
        if (vapiCallId && userProfile?.tenant_id) {
          setTimeout(async () => {
            try {
              const { data: tenant } = await supabase
                .from('tenants')
                .select('vapi_api_key')
                .eq('id', userProfile.tenant_id)
                .maybeSingle();

              if (tenant?.vapi_api_key) {
                const res = await fetch(`https://api.vapi.ai/call/${vapiCallId}`, {
                  headers: { 'Authorization': `Bearer ${tenant.vapi_api_key}` },
                });
                if (res.ok) {
                  const callData = await res.json();
                  const recordingUrl = callData.recordingUrl || callData.artifact?.recordingUrl;
                  if (recordingUrl) {
                    await supabase
                      .from('roleplay_sessions')
                      .update({ audio_url: recordingUrl })
                      .eq('id', sessionId);
                  }
                }
              }
            } catch (e) {
              console.error('Failed to fetch VAPI recording URL:', e);
            }
          }, 10000);
        }
      } catch (err) {
        console.error('Error completing session:', err);
      }
    }

    setActiveCallAssignment(null);
    setActiveCallAgent(null);
    setActiveSessionId(null);
    setShowBriefing(false);
    setShowCallScreen(false);
    setShowCelebration(true);
    fetchData();
  };

  const handleCallClose = () => {
    setActiveCallAssignment(null);
    setActiveCallAgent(null);
    setActiveSessionId(null);
    setShowBriefing(false);
    setShowCallScreen(false);
  };

  const getAgentName = (agentId: string) => {
    const a = agents.find(ag => ag.id === agentId);
    return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-');
  };

  const getAgent = (agentId: string) => agents.find(a => a.id === agentId);

  const getUserName = (userId: string) => {
    const u = allUsers.find(usr => usr.id === userId);
    return u?.full_name || u?.email || userId;
  };

  const getSessionForAssignment = (assignmentId: string) =>
    sessions.find(s => s.assignment_id === assignmentId);

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const filteredAssignments = assignments.filter(a => statusFilter === 'all' || a.status === statusFilter);
  const myAssignments = filteredAssignments.filter(a => a.assigned_to === user?.id);
  const otherAssignments = filteredAssignments.filter(a => a.assigned_to !== user?.id);

  const myTotalPages = Math.ceil(myAssignments.length / myPerPage);
  const paginatedMyAssignments = myAssignments.slice((myPage - 1) * myPerPage, myPage * myPerPage);

  const othersTotalPages = Math.ceil(otherAssignments.length / othersPerPage);
  const paginatedOtherAssignments = otherAssignments.slice((othersPage - 1) * othersPerPage, othersPage * othersPerPage);

  useEffect(() => { setMyPage(1); setOthersPage(1); }, [statusFilter]);

  const stats = {
    total: assignments.length,
    pending: assignments.filter(a => a.status === 'pending').length,
    inProgress: assignments.filter(a => a.status === 'in_progress').length,
    completed: assignments.filter(a => a.status === 'completed').length,
  };

  const getStatusColor = (status: string) => {
    const map: Record<string, { bg: string; text: string; border: string; icon: typeof Circle }> = {
      pending: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200', icon: Clock },
      in_progress: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200', icon: Play },
      completed: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200', icon: CheckCircle2 },
      expired: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', icon: AlertTriangle },
    };
    return map[status] || map.pending;
  };

  const statusLabels: Record<string, string> = {
    pending: tr ? 'Bekliyor' : 'Pending',
    in_progress: tr ? 'Devam Ediyor' : 'In Progress',
    completed: tr ? 'Tamamlandı' : 'Completed',
    expired: tr ? 'Süresi Doldu' : 'Expired',
  };

  if (activeCallAssignment && activeCallAgent && showCallScreen) {
    return (
      <RolePlayCallScreen
        agent={activeCallAgent}
        title={activeCallAssignment.title}
        vapiPublicKey={vapiPublicKey}
        sessionId={activeSessionId || undefined}
        persona={activeCallAgent.persona || ''}
        taskProperties={activeCallAgent.task_properties || ''}
        durationMinutes={activeCallAssignment.duration_minutes || undefined}
        onComplete={handleCallComplete}
        onClose={handleCallClose}
      />
    );
  }

  if (activeCallAssignment && activeCallAgent && showBriefing) {
    const agentName = tr ? (activeCallAgent.name_tr || activeCallAgent.name) : activeCallAgent.name;
    return (
      <div className="fixed inset-0 z-50 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-sky-500/8 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-emerald-500/8 rounded-full blur-3xl" />
        </div>

        <header className="relative z-10 border-b border-white/10 bg-white/5 backdrop-blur-xl">
          <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl flex items-center justify-center shadow-lg shadow-sky-500/20 overflow-hidden ${activeCallAgent?.avatar_url?.startsWith('animated:') ? activeCallAgent.avatar_url.split(':')[1] : ''}`}>
                {activeCallAgent?.avatar_url ? (
                  <img src={activeCallAgent.avatar_url.startsWith('animated:') ? activeCallAgent.avatar_url.split(':').slice(2).join(':') : activeCallAgent.avatar_url} alt={agentName} className="w-full h-full object-cover" />
                ) : (
                  <Bot className="w-5 h-5 text-white" />
                )}
              </div>
              <div>
                <h1 className="text-white font-bold text-lg">{activeCallAssignment.title}</h1>
                <p className="text-white/60 text-sm">{agentName}</p>
              </div>
            </div>
            <button
              onClick={handleCloseBriefing}
              className="text-white/40 hover:text-white/80 p-2 hover:bg-white/10 rounded-lg transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 relative z-10 overflow-y-auto">
          <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-white mb-2">
                {tr ? 'Görev Bilgilendirmesi' : 'Task Briefing'}
              </h2>
              <p className="text-white/50 text-sm">
                {tr ? 'Göreve başlamadan önce aşağıdaki bilgileri inceleyin' : 'Review the information below before starting the task'}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10 flex items-center gap-3">
                  <div className="w-9 h-9 bg-sky-500/20 rounded-xl flex items-center justify-center">
                    <User className="w-5 h-5 text-sky-400" />
                  </div>
                  <h3 className="font-bold text-white text-base">Persona</h3>
                </div>
                <div className="p-6">
                  {activeCallAgent.persona ? (
                    <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">{activeCallAgent.persona}</p>
                  ) : (
                    <div className="text-center py-6">
                      <User className="w-8 h-8 text-white/20 mx-auto mb-2" />
                      <p className="text-white/30 text-sm">{tr ? 'Persona bilgisi tanımlanmamış' : 'No persona defined'}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10 flex items-center gap-3">
                  <div className="w-9 h-9 bg-emerald-500/20 rounded-xl flex items-center justify-center">
                    <ClipboardList className="w-5 h-5 text-emerald-400" />
                  </div>
                  <h3 className="font-bold text-white text-base">{tr ? 'Görev Özellikleri' : 'Task Properties'}</h3>
                </div>
                <div className="p-6">
                  {activeCallAgent.task_properties ? (
                    <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">{activeCallAgent.task_properties}</p>
                  ) : (
                    <div className="text-center py-6">
                      <ClipboardList className="w-8 h-8 text-white/20 mx-auto mb-2" />
                      <p className="text-white/30 text-sm">{tr ? 'Görev özellikleri tanımlanmamış' : 'No task properties defined'}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {activeCallAssignment.description && (
              <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 bg-amber-500/20 rounded-xl flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 text-amber-400" />
                  </div>
                  <h3 className="font-bold text-white text-base">{tr ? 'Görev Açıklaması' : 'Task Description'}</h3>
                </div>
                <p className="text-white/80 text-sm leading-relaxed">{activeCallAssignment.description}</p>
              </div>
            )}

            {activeCallAssignment.duration_minutes && (
              <div className="flex items-center justify-center">
                <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-xl px-5 py-3 flex items-center gap-3">
                  <Timer className="w-5 h-5 text-amber-400" />
                  <span className="text-white/80 text-sm font-medium">
                    {tr ? 'Süre Limiti:' : 'Time Limit:'}{' '}
                    <span className="text-white font-bold">{activeCallAssignment.duration_minutes} {tr ? 'dakika' : 'minutes'}</span>
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-center">
              <div className={`backdrop-blur-md border rounded-xl px-5 py-3 flex items-center gap-3 ${
                briefingActivePlayers >= VAPI_MAX_CONCURRENT
                  ? 'bg-red-500/10 border-red-500/20'
                  : 'bg-white/5 border-white/10'
              }`}>
                <Users className={`w-5 h-5 ${briefingActivePlayers >= VAPI_MAX_CONCURRENT ? 'text-red-400' : 'text-sky-400'}`} />
                <span className="text-white/80 text-sm font-medium">
                  {tr ? 'Aktif Oyuncu:' : 'Active Players:'}{' '}
                  <span className={`font-bold ${briefingActivePlayers >= VAPI_MAX_CONCURRENT ? 'text-red-300' : 'text-white'}`}>
                    {briefingActivePlayers}/{VAPI_MAX_CONCURRENT}
                  </span>
                </span>
                {briefingActivePlayers >= VAPI_MAX_CONCURRENT && (
                  <span className="text-red-300/70 text-xs ml-1">
                    ({tr ? 'Kuyrukta bekleyeceksiniz' : 'You will be queued'})
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-center pt-6 pb-4">
              <button
                onClick={handleStartCall}
                className="group flex items-center gap-3 bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-8 py-4 rounded-2xl hover:from-sky-700 hover:to-cyan-600 transition-all text-base font-bold shadow-2xl shadow-sky-500/20 hover:shadow-sky-500/30 transform hover:scale-105 active:scale-95"
              >
                <Phone className="w-6 h-6" />
                {tr ? 'Göreve Başla' : 'Start Task'}
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (initialLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {showCelebration && (
        <>
          <Confetti playSound intensity="high" onComplete={() => setShowCelebration(false)} duration={5000} />
          <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
            <div className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl px-10 py-8 text-center animate-bounce-in border-2 border-sky-200">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-sky-400 to-cyan-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-sky-500/30">
                <Award className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-1">
                {tr ? 'Tebrikler!' : 'Congratulations!'}
              </h3>
              <p className="text-slate-600 text-sm">
                {tr ? 'Senaryoyu basariyla tamamladiniz!' : 'Scenario completed successfully!'}
              </p>
              {autoScoringStatus === 'scoring' && (
                <div className="mt-4 flex items-center justify-center gap-2 text-sky-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-xs font-medium">{tr ? 'AI skorlama yapiliyor...' : 'AI scoring in progress...'}</span>
                </div>
              )}
              {autoScoringStatus === 'done' && (
                <div className="mt-4 flex items-center justify-center gap-2 text-emerald-600">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-xs font-medium">{tr ? 'Skorlama tamamlandi!' : 'Scoring complete!'}</span>
                </div>
              )}
              {autoScoringStatus === 'error' && (
                <div className="mt-4 flex items-center justify-center gap-2 text-amber-600">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-xs font-medium">{tr ? 'Skorlama yapilamadi, sonra tekrar deneyin' : 'Scoring failed, try again later'}</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Oturumlar' : 'Sessions'}</h1>
          <p className="text-slate-500 mt-1">
            {tr ? 'Size atanan görevleri görüntüleyebilir ve oturum başlayabilirsiniz' : 'View your assigned tasks and start sessions'}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span className="text-red-700 text-sm">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: tr ? 'Toplam' : 'Total', value: stats.total, icon: BarChart3, bg: 'bg-slate-50', iconColor: 'text-slate-600' },
          { label: tr ? 'Bekleyen' : 'Pending', value: stats.pending, icon: Clock, bg: 'bg-amber-50', iconColor: 'text-amber-600' },
          { label: tr ? 'Devam Eden' : 'In Progress', value: stats.inProgress, icon: Play, bg: 'bg-sky-50', iconColor: 'text-sky-600' },
          { label: tr ? 'Tamamlanan' : 'Completed', value: stats.completed, icon: CheckCircle2, bg: 'bg-emerald-50', iconColor: 'text-emerald-600' },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-2">
                <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center`}>
                  <Icon className={`w-4 h-4 ${stat.iconColor}`} />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{stat.label}</div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-slate-400" />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
        >
          <option value="all">{tr ? 'Tüm Durumlar' : 'All Statuses'}</option>
          <option value="pending">{tr ? 'Bekliyor' : 'Pending'}</option>
          <option value="in_progress">{tr ? 'Devam Ediyor' : 'In Progress'}</option>
          <option value="completed">{tr ? 'Tamamlandı' : 'Completed'}</option>
        </select>
      </div>

      {myAssignments.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <User className="w-5 h-5 text-sky-600" />
              {tr ? 'Bana Atanan Görevler' : 'My Assigned Tasks'}
              <span className="text-sm font-normal text-slate-400 ml-1">({myAssignments.length})</span>
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {paginatedMyAssignments.map(assignment => {
              const session = getSessionForAssignment(assignment.id);
              const statusStyle = getStatusColor(assignment.status);
              const StatusIcon = statusStyle.icon;
              const agent = getAgent(assignment.agent_id);

              return (
                <div key={assignment.id} className="p-5 hover:bg-slate-50 transition-all">
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${statusStyle.bg}`}>
                      <StatusIcon className={`w-5 h-5 ${statusStyle.text}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-bold text-slate-900 text-sm">{assignment.title}</h3>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}>
                          {statusLabels[assignment.status]}
                        </span>
                      </div>
                      {assignment.description && (
                        <p className="text-xs text-slate-500 mb-2">{assignment.description}</p>
                      )}
                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span className="flex items-center gap-1"><Bot className="w-3 h-3" />{getAgentName(assignment.agent_id)}</span>
                        {assignment.due_date && (
                          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(assignment.due_date).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}</span>
                        )}
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(assignment.created_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}</span>
                      </div>
                      {session && session.status === 'completed' && (
                        <>
                          <div className="mt-3 flex items-center gap-4 bg-emerald-50 rounded-lg px-3 py-2">
                            <div className="flex items-center gap-1.5 text-xs text-emerald-700">
                              <Timer className="w-3.5 h-3.5" />{formatDuration(session.duration_seconds)}
                            </div>
                            {session.score !== null && (
                              <div className="flex items-center gap-1.5 text-xs text-emerald-700">
                                <Award className="w-3.5 h-3.5" />{session.score}/100
                              </div>
                            )}
                            <span className="text-xs text-emerald-600 font-medium">{tr ? 'Tamamlandi' : 'Completed'}</span>
                          </div>
                          {user?.id && userProfile?.tenant_id && (
                            <SessionSocial
                              sessionId={session.id}
                              agentId={assignment.agent_id}
                              userId={user.id}
                              tenantId={userProfile.tenant_id}
                              tr={tr}
                            />
                          )}
                        </>
                      )}
                    </div>
                    <div className="flex-shrink-0">
                      {assignment.status === 'pending' && canStart && (
                        <button
                          onClick={() => handleStartSession(assignment)}
                          disabled={startingSessionId === assignment.id}
                          className="flex items-center gap-2 bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-4 py-2.5 rounded-xl hover:from-sky-700 hover:to-cyan-600 transition-all text-sm font-semibold shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-wait"
                        >
                          {startingSessionId === assignment.id ? (
                            <><Loader2 className="w-4 h-4 animate-spin" />{tr ? 'Başlatılıyor...' : 'Starting...'}</>
                          ) : (
                            <><Play className="w-4 h-4" />{tr ? 'Başlat' : 'Start'}</>
                          )}
                        </button>
                      )}
                      {assignment.status === 'in_progress' && session && (
                        <button
                          onClick={() => handleResumeSession(assignment, session)}
                          className="flex items-center gap-2 bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-4 py-2.5 rounded-xl hover:from-sky-700 hover:to-cyan-600 transition-all text-sm font-semibold shadow-md hover:shadow-lg"
                        >
                          <Phone className="w-4 h-4" />{tr ? 'Devam Et' : 'Resume'}
                        </button>
                      )}
                      {assignment.status === 'completed' && (
                        <div className="flex items-center gap-1.5 text-emerald-600"><CheckCircle2 className="w-5 h-5" /></div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {myAssignments.length > 0 && (
            <div className="px-5 pb-3">
              <Pagination
                currentPage={myPage}
                totalPages={myTotalPages}
                totalItems={myAssignments.length}
                itemsPerPage={myPerPage}
                onPageChange={setMyPage}
                onItemsPerPageChange={(n) => { setMyPerPage(n); setMyPage(1); }}
                itemsPerPageOptions={[10, 20, 50]}
                labelTotal={tr ? 'görev' : 'tasks'}
                labelPerPage={tr ? 'Sayfa başına:' : 'Per page:'}
              />
            </div>
          )}
        </div>
      )}

      {isAdmin && otherAssignments.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-amber-600" />
              {tr ? 'Diğer Kullanıcıların Görevleri' : 'Other Users Tasks'}
              <span className="text-sm font-normal text-slate-400 ml-1">({otherAssignments.length})</span>
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {paginatedOtherAssignments.map(assignment => {
              const session = getSessionForAssignment(assignment.id);
              const statusStyle = getStatusColor(assignment.status);
              const StatusIcon = statusStyle.icon;
              return (
                <div key={assignment.id} className="px-5 py-4 hover:bg-slate-50 transition-all flex items-center gap-4">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${statusStyle.bg}`}>
                    <StatusIcon className={`w-4 h-4 ${statusStyle.text}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-bold text-slate-900 truncate">{assignment.title}</span>
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}>
                        {statusLabels[assignment.status]}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><User className="w-3 h-3" />{getUserName(assignment.assigned_to)}</span>
                      <span className="flex items-center gap-1"><Bot className="w-3 h-3" />{getAgentName(assignment.agent_id)}</span>
                      {session && session.status === 'completed' && (
                        <span className="flex items-center gap-1 text-emerald-600"><Timer className="w-3 h-3" />{formatDuration(session.duration_seconds)}</span>
                      )}
                      {session?.score !== null && session?.score !== undefined && (
                        <span className="flex items-center gap-1 text-emerald-600"><Award className="w-3 h-3" />{session.score}/100</span>
                      )}
                      {session && session.status === 'completed' && user?.id && userProfile?.tenant_id && (
                        <SessionSocial
                          sessionId={session.id}
                          agentId={assignment.agent_id}
                          userId={user.id}
                          tenantId={userProfile.tenant_id}
                          tr={tr}
                          compact
                        />
                      )}
                    </div>
                  </div>
                  {assignment.due_date && (
                    <span className="text-xs text-slate-400 flex items-center gap-1 flex-shrink-0">
                      <Calendar className="w-3 h-3" />{new Date(assignment.due_date).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {otherAssignments.length > 0 && (
            <div className="px-5 pb-3">
              <Pagination
                currentPage={othersPage}
                totalPages={othersTotalPages}
                totalItems={otherAssignments.length}
                itemsPerPage={othersPerPage}
                onPageChange={setOthersPage}
                onItemsPerPageChange={(n) => { setOthersPerPage(n); setOthersPage(1); }}
                itemsPerPageOptions={[10, 20, 50]}
                labelTotal={tr ? 'görev' : 'tasks'}
                labelPerPage={tr ? 'Sayfa başına:' : 'Per page:'}
              />
            </div>
          )}
        </div>
      )}

      {myAssignments.length === 0 && (!isAdmin || otherAssignments.length === 0) && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-700 mb-2">{tr ? 'Henüz görev atanmamış' : 'No tasks assigned yet'}</h3>
          <p className="text-slate-400 text-sm">{tr ? 'Size atanan görevler burada görünecektir' : 'Tasks assigned to you will appear here'}</p>
        </div>
      )}
    </div>
  );
}
