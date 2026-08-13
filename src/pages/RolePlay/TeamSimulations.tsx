import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { runSessionAnalysis } from '../../utils/sessionAnalysis';
import RolePlayCallScreen from './RolePlayCallScreen';
import {
  Users, Plus, Loader2, Calendar, Clock, Bot, X, Search,
  Play, CheckCircle2, XCircle, AlertCircle, Trash2,
  User, Shield, BookOpen, Mic, ArrowRight, Timer, ThumbsUp,
  Filter, ChevronRight, Sparkles
} from 'lucide-react';

interface TeamSession {
  id: string;
  title: string;
  description: string;
  agent_id: string | null;
  created_by: string;
  status: string;
  scheduled_at: string;
  completed_at: string | null;
  max_participants: number;
  created_at: string;
}

interface Participant {
  id: string;
  team_session_id: string;
  user_id: string;
  role_name: string;
  joined_at: string;
  score: number | null;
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

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

export default function TeamSimulations() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const canCreate = hasPermission('roleplay.team.create');

  const [activeTab, setActiveTab] = useState<'scenarios' | 'sessions'>('scenarios');
  const [teamSessions, setTeamSessions] = useState<TeamSession[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showParticipantsModal, setShowParticipantsModal] = useState<string | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    title: '', description: '', agent_id: '', scheduled_at: '', max_participants: 5
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [scenarioSearch, setScenarioSearch] = useState('');
  const [agentLikeCounts, setAgentLikeCounts] = useState<Record<string, number>>({});

  const [vapiPublicKey, setVapiPublicKey] = useState('');
  const [activeCallAgent, setActiveCallAgent] = useState<Agent | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  const [showBriefing, setShowBriefing] = useState(false);
  const [showCallScreen, setShowCallScreen] = useState(false);
  const [startingAgentId, setStartingAgentId] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile?.tenant_id) {
      fetchData();
      loadApiKeys();
    }
  }, [userProfile?.tenant_id]);

  const loadApiKeys = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      const { data } = await supabase
        .from('tenants')
        .select('vapi_public_key')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();
      if (data?.vapi_public_key) setVapiPublicKey(data.vapi_public_key);
    } catch { /* silent */ }
  };

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [sessionsRes, participantsRes, agentsRes, usersRes] = await Promise.all([
        supabase.from('roleplay_team_sessions').select('*').eq('tenant_id', userProfile.tenant_id).order('scheduled_at', { ascending: false }),
        supabase.from('roleplay_team_participants').select('*'),
        supabase.from('ai_agents').select('id, name, name_tr, description, platform, model, elevenlabs_agent_id, vapi_assistant_id, persona, task_properties').eq('tenant_id', userProfile.tenant_id),
        supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id),
      ]);
      setTeamSessions(sessionsRes.data || []);
      setParticipants(participantsRes.data || []);
      setAgents(agentsRes.data || []);
      setAllUsers(usersRes.data || []);

      const { data: likesData } = await supabase
        .from('session_likes')
        .select('agent_id')
        .eq('tenant_id', userProfile.tenant_id);

      if (likesData) {
        const counts: Record<string, number> = {};
        for (const l of likesData) {
          counts[l.agent_id] = (counts[l.agent_id] || 0) + 1;
        }
        setAgentLikeCounts(counts);
      }
    } catch { /* silent */ } finally {
      setLoading(false);
    }
  };

  const getAgentName = (agentId: string | null) => {
    if (!agentId) return '-';
    const a = agents.find(ag => ag.id === agentId);
    return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-');
  };

  const getUserName = (userId: string) => {
    const u = allUsers.find(usr => usr.id === userId);
    return u?.full_name || u?.email || '-';
  };

  const getSessionParticipants = (sessionId: string) =>
    participants.filter(p => p.team_session_id === sessionId);

  const statusConfig: Record<string, { label: string; bg: string; text: string; icon: typeof Play }> = {
    scheduled: { label: tr ? 'Planlanmis' : 'Scheduled', bg: 'bg-sky-100', text: 'text-sky-700', icon: Calendar },
    in_progress: { label: tr ? 'Devam Ediyor' : 'In Progress', bg: 'bg-amber-100', text: 'text-amber-700', icon: Play },
    completed: { label: tr ? 'Tamamlandi' : 'Completed', bg: 'bg-emerald-100', text: 'text-emerald-700', icon: CheckCircle2 },
    cancelled: { label: tr ? 'Iptal' : 'Cancelled', bg: 'bg-red-100', text: 'text-red-700', icon: XCircle },
  };

  const handleCreate = async () => {
    if (!userProfile?.tenant_id || !formData.title.trim()) return;
    setErrorMsg(null);
    try {
      setSaving(true);
      const { data, error } = await supabase.from('roleplay_team_sessions').insert({
        tenant_id: userProfile.tenant_id,
        title: formData.title,
        description: formData.description,
        agent_id: formData.agent_id || null,
        created_by: user?.id,
        scheduled_at: formData.scheduled_at || new Date().toISOString(),
        max_participants: formData.max_participants,
      }).select().maybeSingle();

      if (error) throw error;

      if (data && selectedUsers.length > 0) {
        const participantRows = selectedUsers.map(userId => ({
          team_session_id: data.id,
          user_id: userId,
          role_name: 'participant',
        }));
        const { error: pError } = await supabase.from('roleplay_team_participants').insert(participantRows);
        if (pError) throw pError;
      }

      setShowCreateModal(false);
      setFormData({ title: '', description: '', agent_id: '', scheduled_at: '', max_participants: 5 });
      setSelectedUsers([]);
      setSuccessMsg(tr ? 'Simulasyon basariyla olusturuldu!' : 'Simulation created successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMsg(tr ? `Hata: ${message}` : `Error: ${message}`);
      setTimeout(() => setErrorMsg(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (sessionId: string, newStatus: string) => {
    const updates: Record<string, unknown> = { status: newStatus };
    if (newStatus === 'completed') updates.completed_at = new Date().toISOString();
    await supabase.from('roleplay_team_sessions').update(updates).eq('id', sessionId);
    fetchData();
  };

  const handleDelete = async (sessionId: string) => {
    if (!confirm(tr ? 'Bu simulasyonu silmek istediginize emin misiniz?' : 'Are you sure you want to delete this simulation?')) return;
    await supabase.from('roleplay_team_sessions').delete().eq('id', sessionId);
    fetchData();
  };

  const handleStartScenario = async (agent: Agent) => {
    if (!user?.id || !userProfile?.tenant_id) return;

    if (agent.platform === 'vapi' && !agent.vapi_assistant_id) {
      setErrorMsg(tr ? 'Bu senaryo icin asistan ID bulunamadi' : 'Assistant ID not found for this scenario');
      setTimeout(() => setErrorMsg(null), 4000);
      return;
    }
    if (agent.platform === 'elevenlabs' && !agent.elevenlabs_agent_id) {
      setErrorMsg(tr ? 'Bu senaryo icin asistan ID bulunamadi' : 'Assistant ID not found for this scenario');
      setTimeout(() => setErrorMsg(null), 4000);
      return;
    }

    setStartingAgentId(agent.id);
    try {
      const title = tr
        ? `${agent.name_tr || agent.name} - Serbest Oturum`
        : `${agent.name} - Free Session`;

      const { data: assignmentData, error: aErr } = await supabase
        .from('roleplay_assignments')
        .insert({
          tenant_id: userProfile.tenant_id,
          agent_id: agent.id,
          assigned_to: user.id,
          assigned_by: user.id,
          title,
          description: agent.description || '',
          status: 'in_progress',
        })
        .select()
        .single();

      if (aErr) throw aErr;

      const { data: sessionData, error: sErr } = await supabase
        .from('roleplay_sessions')
        .insert({
          tenant_id: userProfile.tenant_id,
          assignment_id: assignmentData.id,
          user_id: user.id,
          agent_id: agent.id,
          status: 'in_progress',
        })
        .select()
        .single();

      if (sErr) throw sErr;

      setActiveCallAgent(agent);
      setActiveSessionId(sessionData.id);
      setActiveAssignmentId(assignmentData.id);
      setShowBriefing(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMsg(tr ? `Baslatilamadi: ${message}` : `Could not start: ${message}`);
      setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setStartingAgentId(null);
    }
  };

  const handleStartCall = () => {
    setShowBriefing(false);
    setShowCallScreen(true);
  };

  const handleCallComplete = async (transcript: any[], durationSeconds: number) => {
    if (activeSessionId) {
      try {
        const transcriptForDb = transcript.map(t => ({
          role: t.role,
          text: t.text,
          timestamp: t.timestamp instanceof Date ? t.timestamp.toISOString() : t.timestamp,
        }));

        await supabase.from('roleplay_sessions').update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          duration_seconds: durationSeconds,
          transcript: transcriptForDb,
        }).eq('id', activeSessionId);

        if (activeAssignmentId) {
          await supabase.from('roleplay_assignments').update({
            status: 'completed',
            updated_at: new Date().toISOString(),
          }).eq('id', activeAssignmentId);
        }

        if (activeCallAgent?.id && user?.id && userProfile?.tenant_id && transcriptForDb.length > 0) {
          runSessionAnalysis({
            sessionId: activeSessionId,
            agentId: activeCallAgent.id,
            userId: user.id,
            tenantId: userProfile.tenant_id,
            transcript: transcriptForDb,
            language,
          }).catch(() => {});
        }
      } catch { /* silent */ }
    }

    setShowCallScreen(false);
    setActiveCallAgent(null);
    setActiveSessionId(null);
    setActiveAssignmentId(null);
    setSuccessMsg(tr ? 'Oturum tamamlandi!' : 'Session completed!');
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleCallClose = () => {
    setShowCallScreen(false);
    setShowBriefing(false);
    setActiveCallAgent(null);
    setActiveSessionId(null);
    setActiveAssignmentId(null);
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(tr ? 'tr-TR' : 'en-US', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

  const stats = {
    total: teamSessions.length,
    scheduled: teamSessions.filter(s => s.status === 'scheduled').length,
    inProgress: teamSessions.filter(s => s.status === 'in_progress').length,
    completed: teamSessions.filter(s => s.status === 'completed').length,
  };

  const filteredAgents = agents.filter(a => {
    if (!scenarioSearch) return true;
    const term = scenarioSearch.toLowerCase();
    const name = (tr ? (a.name_tr || a.name) : a.name).toLowerCase();
    return name.includes(term) || (a.description || '').toLowerCase().includes(term);
  });

  if (showCallScreen && activeCallAgent) {
    return (
      <RolePlayCallScreen
        agent={activeCallAgent}
        title={tr ? `${activeCallAgent.name_tr || activeCallAgent.name} - Serbest Oturum` : `${activeCallAgent.name} - Free Session`}
        vapiPublicKey={vapiPublicKey}
        sessionId={activeSessionId || undefined}
        persona={activeCallAgent.persona || ''}
        taskProperties={activeCallAgent.task_properties || ''}
        onComplete={handleCallComplete}
        onClose={handleCallClose}
      />
    );
  }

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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Takim Simulasyonlari' : 'Team Simulations'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr ? 'Senaryolari inceleyin, dogrudan baslatin veya takim oturumlari olusturun' : 'Browse scenarios, start directly, or create team sessions'}
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-sky-500 to-cyan-500 rounded-xl hover:from-sky-600 hover:to-cyan-600 transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            {tr ? 'Yeni Simulasyon' : 'New Simulation'}
          </button>
        )}
      </div>

      <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
        <button
          onClick={() => setActiveTab('scenarios')}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'scenarios' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          {tr ? 'Senaryolar' : 'Scenarios'}
          <span className="ml-1 px-1.5 py-0.5 bg-sky-100 text-sky-700 rounded text-[10px] font-bold">{agents.length}</span>
        </button>
        <button
          onClick={() => setActiveTab('sessions')}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'sessions' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users className="w-4 h-4" />
          {tr ? 'Takim Oturumlari' : 'Team Sessions'}
          <span className="ml-1 px-1.5 py-0.5 bg-slate-200 text-slate-600 rounded text-[10px] font-bold">{teamSessions.length}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {errorMsg}
          <button onClick={() => setErrorMsg(null)} className="ml-auto text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-700">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          {successMsg}
        </div>
      )}

      {activeTab === 'scenarios' && (
        <ScenariosTab
          agents={filteredAgents}
          searchTerm={scenarioSearch}
          setSearchTerm={setScenarioSearch}
          tr={tr}
          startingAgentId={startingAgentId}
          onStart={handleStartScenario}
          agentLikeCounts={agentLikeCounts}
        />
      )}

      {activeTab === 'sessions' && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: tr ? 'Toplam' : 'Total', value: stats.total, icon: Users, bg: 'bg-sky-100', color: 'text-sky-600' },
              { label: tr ? 'Planlanmis' : 'Scheduled', value: stats.scheduled, icon: Calendar, bg: 'bg-amber-100', color: 'text-amber-600' },
              { label: tr ? 'Devam Eden' : 'In Progress', value: stats.inProgress, icon: Play, bg: 'bg-emerald-100', color: 'text-emerald-600' },
              { label: tr ? 'Tamamlanan' : 'Completed', value: stats.completed, icon: CheckCircle2, bg: 'bg-teal-100', color: 'text-teal-600' },
            ].map((stat, i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{stat.label}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">{stat.value}</p>
                  </div>
                  <div className={`w-10 h-10 ${stat.bg} rounded-xl flex items-center justify-center`}>
                    <stat.icon className={`w-5 h-5 ${stat.color}`} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            {teamSessions.length === 0 ? (
              <div className="p-16 text-center">
                <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Users className="w-8 h-8 text-slate-400" />
                </div>
                <h3 className="text-lg font-bold text-slate-700 mb-1">
                  {tr ? 'Henuz takim simulasyonu yok' : 'No team simulations yet'}
                </h3>
                <p className="text-sm text-slate-400">
                  {tr ? 'Yeni bir takim simulasyonu olusturun' : 'Create a new team simulation'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {teamSessions.map(session => {
                  const sessionParticipants = getSessionParticipants(session.id);
                  const config = statusConfig[session.status] || statusConfig.scheduled;
                  const StatusIcon = config.icon;

                  return (
                    <div key={session.id} className="p-5 hover:bg-slate-50 transition-colors">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 flex-1 min-w-0">
                          <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-teal-500 rounded-xl flex items-center justify-center flex-shrink-0">
                            <Users className="w-6 h-6 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-sm font-bold text-slate-900 truncate">{session.title}</h3>
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${config.bg} ${config.text}`}>
                                <StatusIcon className="w-3 h-3" />
                                {config.label}
                              </span>
                            </div>
                            {session.description && (
                              <p className="text-xs text-slate-500 mb-2 line-clamp-2">{session.description}</p>
                            )}
                            <div className="flex items-center gap-4 text-xs text-slate-500">
                              <span className="flex items-center gap-1"><Bot className="w-3 h-3" />{getAgentName(session.agent_id)}</span>
                              <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{formatDate(session.scheduled_at)}</span>
                              <span className="flex items-center gap-1"><Users className="w-3 h-3" />{sessionParticipants.length}/{session.max_participants}</span>
                              <span className="flex items-center gap-1"><Shield className="w-3 h-3" />{getUserName(session.created_by)}</span>
                            </div>

                            {sessionParticipants.length > 0 && (
                              <div className="flex items-center gap-1 mt-3">
                                {sessionParticipants.slice(0, 5).map(p => (
                                  <div key={p.id} className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-600 border-2 border-white -ml-1 first:ml-0" title={getUserName(p.user_id)}>
                                    {getUserName(p.user_id).charAt(0).toUpperCase()}
                                  </div>
                                ))}
                                {sessionParticipants.length > 5 && (
                                  <div className="w-7 h-7 rounded-full bg-slate-300 flex items-center justify-center text-[10px] font-bold text-slate-600 border-2 border-white -ml-1">
                                    +{sessionParticipants.length - 5}
                                  </div>
                                )}
                                <button onClick={() => setShowParticipantsModal(session.id)} className="text-[10px] text-sky-600 hover:text-sky-700 ml-2 font-medium">
                                  {tr ? 'Detay' : 'Details'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {session.status === 'scheduled' && (
                              <button onClick={() => handleUpdateStatus(session.id, 'in_progress')} className="p-2 hover:bg-emerald-50 rounded-lg transition-colors" title={tr ? 'Baslat' : 'Start'}>
                                <Play className="w-4 h-4 text-emerald-600" />
                              </button>
                            )}
                            {session.status === 'in_progress' && (
                              <button onClick={() => handleUpdateStatus(session.id, 'completed')} className="p-2 hover:bg-sky-50 rounded-lg transition-colors" title={tr ? 'Tamamla' : 'Complete'}>
                                <CheckCircle2 className="w-4 h-4 text-sky-600" />
                              </button>
                            )}
                            <button onClick={() => handleDelete(session.id)} className="p-2 hover:bg-red-50 rounded-lg transition-colors" title={tr ? 'Sil' : 'Delete'}>
                              <Trash2 className="w-4 h-4 text-red-400" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {showBriefing && activeCallAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Oturuma Hazirlanin' : 'Get Ready'}</h3>
              <button onClick={handleCallClose} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg ${
                  activeCallAgent.platform === 'vapi' ? 'bg-gradient-to-br from-emerald-500 to-teal-500' : 'bg-gradient-to-br from-sky-500 to-cyan-500'
                }`}>
                  <Mic className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">{tr ? (activeCallAgent.name_tr || activeCallAgent.name) : activeCallAgent.name}</h4>
                  <p className="text-xs text-slate-500">{activeCallAgent.description ? activeCallAgent.description.substring(0, 50) : ''}</p>
                </div>
              </div>
              {activeCallAgent.description && (
                <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-4">{activeCallAgent.description}</p>
              )}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">
                {tr
                  ? 'Mikrofon erisimine izin vermeniz gerekebilir. Hazir oldugunuzda baslat butonuna basin.'
                  : 'You may need to allow microphone access. Press start when ready.'}
              </div>
              <button
                onClick={handleStartCall}
                className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl text-sm font-bold hover:from-emerald-600 hover:to-teal-600 transition-all shadow-md"
              >
                <Play className="w-4 h-4" />
                {tr ? 'Oturumu Baslat' : 'Start Session'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Yeni Takim Simulasyonu' : 'New Team Simulation'}</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Baslik' : 'Title'} *</label>
                <input type="text" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  placeholder={tr ? 'Simulasyon basligini girin...' : 'Enter simulation title...'} />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Aciklama' : 'Description'}</label>
                <textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none"
                  rows={3} placeholder={tr ? 'Simulasyon aciklamasi...' : 'Simulation description...'} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Asistan' : 'Agent'}</label>
                  <select value={formData.agent_id} onChange={e => setFormData({ ...formData, agent_id: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none">
                    <option value="">{tr ? 'Secin...' : 'Select...'}</option>
                    {agents.map(a => <option key={a.id} value={a.id}>{tr ? (a.name_tr || a.name) : a.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Maks. Katilimci' : 'Max Participants'}</label>
                  <input type="number" min={2} max={20} value={formData.max_participants}
                    onChange={e => setFormData({ ...formData, max_participants: parseInt(e.target.value) || 5 })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Planlanan Tarih' : 'Scheduled Date'}</label>
                <input type="datetime-local" value={formData.scheduled_at}
                  onChange={e => setFormData({ ...formData, scheduled_at: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none" />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Katilimcilari Sec' : 'Select Participants'}</label>
                <div className="border border-slate-200 rounded-xl max-h-40 overflow-y-auto">
                  {allUsers.map(u => (
                    <label key={u.id} className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50 cursor-pointer">
                      <input type="checkbox" checked={selectedUsers.includes(u.id)}
                        onChange={e => setSelectedUsers(e.target.checked ? [...selectedUsers, u.id] : selectedUsers.filter(id => id !== u.id))}
                        className="rounded border-slate-300 text-sky-500 focus:ring-sky-500" />
                      <span className="text-sm text-slate-700">{u.full_name || u.email}</span>
                    </label>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">{selectedUsers.length} {tr ? 'secildi' : 'selected'}</p>
              </div>
              <button onClick={handleCreate} disabled={!formData.title.trim() || saving}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-medium disabled:opacity-50 hover:from-sky-600 hover:to-cyan-600 transition-all">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {tr ? 'Olustur' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showParticipantsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Katilimcilar' : 'Participants'}</h3>
              <button onClick={() => setShowParticipantsModal(null)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2">
              {getSessionParticipants(showParticipantsModal).map(p => (
                <div key={p.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                  <div className="w-8 h-8 bg-sky-100 rounded-lg flex items-center justify-center">
                    <User className="w-4 h-4 text-sky-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-700">{getUserName(p.user_id)}</p>
                    <p className="text-[10px] text-slate-400">{p.role_name}</p>
                  </div>
                  {p.score !== null && (
                    <span className="text-sm font-bold text-emerald-600">{p.score}/100</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ScenariosTab({
  agents, searchTerm, setSearchTerm, tr, startingAgentId, onStart, agentLikeCounts,
}: {
  agents: Agent[];
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  tr: boolean;
  startingAgentId: string | null;
  onStart: (agent: Agent) => void;
  agentLikeCounts: Record<string, number>;
}) {
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);

  const selectedAgent = useMemo(
    () => agents.find(a => a.id === selectedAgentId) || null,
    [agents, selectedAgentId]
  );

  const sortedAgents = useMemo(() => {
    return [...agents].sort((a, b) => {
      const an = (tr ? (a.name_tr || a.name) : a.name).toLocaleLowerCase(tr ? 'tr' : 'en');
      const bn = (tr ? (b.name_tr || b.name) : b.name).toLocaleLowerCase(tr ? 'tr' : 'en');
      return an.localeCompare(bn, tr ? 'tr' : 'en');
    });
  }, [agents, tr]);

  const isStarting = selectedAgent ? startingAgentId === selectedAgent.id : false;
  const selectedName = selectedAgent
    ? (tr ? (selectedAgent.name_tr || selectedAgent.name) : selectedAgent.name)
    : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-start">
      <div className="min-h-[520px]">
        {!selectedAgent ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center shadow-sm h-full flex flex-col items-center justify-center">
            <div className="w-20 h-20 bg-gradient-to-br from-sky-100 to-cyan-100 rounded-3xl flex items-center justify-center mb-5 shadow-inner">
              <Filter className="w-9 h-9 text-sky-500" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">
              {tr ? 'Simulasyona baslamak icin bir asistan secin' : 'Select an assistant to begin'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md leading-relaxed">
              {tr
                ? 'Sag taraftaki filtre panelinden bir asistan seciminizi yapin. Sadece secilen asistan burada gozukecek ve simulasyonu hemen baslatabileceksiniz.'
                : 'Pick an assistant from the filter panel on the right. Only the selected assistant will appear here so you can start the simulation right away.'}
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-6">
              <ArrowRight className="w-4 h-4 hidden lg:block" />
              <span>{tr ? 'Asistanlar sag panelde listelenir' : 'Assistants are listed in the right panel'}</span>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="relative p-6 bg-gradient-to-br from-slate-50 via-white to-sky-50/40 border-b border-slate-100">
              <div className="flex items-start gap-5">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg ${
                  selectedAgent.platform === 'vapi'
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-500'
                    : 'bg-gradient-to-br from-sky-500 to-cyan-500'
                }`}>
                  <Bot className="w-8 h-8 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-bold text-slate-900">{selectedName}</h3>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                      selectedAgent.platform === 'vapi'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-sky-100 text-sky-700'
                    }`}>
                      {selectedAgent.platform}
                    </span>
                    {(agentLikeCounts[selectedAgent.id] || 0) > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700">
                        <ThumbsUp className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {agentLikeCounts[selectedAgent.id]}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {tr ? 'Serbest oturum modu' : 'Free session mode'}
                    {selectedAgent.model ? ` · ${selectedAgent.model}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedAgentId(null)}
                  className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100 transition-colors flex-shrink-0"
                  title={tr ? 'Secimi temizle' : 'Clear selection'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {selectedAgent.description && (
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    {tr ? 'Aciklama' : 'Description'}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">{selectedAgent.description}</p>
                </div>
              )}

              {selectedAgent.persona && (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-sky-500" />
                    {tr ? 'Persona' : 'Persona'}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{selectedAgent.persona}</p>
                </div>
              )}

              {selectedAgent.task_properties && (
                <div className="bg-sky-50/60 rounded-xl p-4 border border-sky-100">
                  <p className="text-[10px] font-bold text-sky-700 uppercase tracking-wider mb-1.5">
                    {tr ? 'Gorev Ozellikleri' : 'Task Properties'}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{selectedAgent.task_properties}</p>
                </div>
              )}

              <div className="pt-2">
                <button
                  onClick={() => onStart(selectedAgent)}
                  disabled={isStarting}
                  className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white rounded-xl text-sm font-bold transition-all shadow-md disabled:opacity-50"
                >
                  {isStarting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  {isStarting
                    ? (tr ? 'Baslatiliyor...' : 'Starting...')
                    : (tr ? 'Simulasyonu Baslat' : 'Start Simulation')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <aside className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden lg:sticky lg:top-4">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-sky-100 rounded-lg flex items-center justify-center">
              <Filter className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-slate-900 leading-none">
                {tr ? 'Asistan Filtrele' : 'Filter Assistants'}
              </h3>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {sortedAgents.length} {tr ? 'asistan' : 'assistants'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-3 border-b border-slate-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder={tr ? 'Isim veya aciklama...' : 'Name or description...'}
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:bg-white outline-none transition"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-slate-200 text-slate-400"
                title={tr ? 'Temizle' : 'Clear'}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="max-h-[520px] overflow-y-auto">
          {sortedAgents.length === 0 ? (
            <div className="p-8 text-center">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-500 font-medium">
                {tr ? 'Sonuc bulunamadi' : 'No results'}
              </p>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-[11px] text-sky-600 hover:text-sky-700 mt-2 font-semibold"
                >
                  {tr ? 'Aramayi temizle' : 'Clear search'}
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sortedAgents.map(agent => {
                const isSelected = selectedAgentId === agent.id;
                const name = tr ? (agent.name_tr || agent.name) : agent.name;
                const likes = agentLikeCounts[agent.id] || 0;
                return (
                  <li key={agent.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedAgentId(agent.id)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors group ${
                        isSelected ? 'bg-sky-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'border-sky-500 bg-sky-500'
                            : 'border-slate-300 group-hover:border-slate-400'
                        }`}
                      >
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className={`text-xs font-semibold truncate ${
                          isSelected ? 'text-sky-900' : 'text-slate-800'
                        }`}>
                          {name}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={`text-[9px] uppercase font-bold tracking-wider ${
                            agent.platform === 'vapi' ? 'text-emerald-600' : 'text-sky-600'
                          }`}>
                            {agent.platform}
                          </span>
                          {likes > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] text-amber-600 font-semibold">
                              <ThumbsUp className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                              {likes}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${
                          isSelected ? 'text-sky-500 translate-x-0.5' : 'text-slate-300 group-hover:text-slate-400'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {selectedAgentId && (
          <div className="p-3 border-t border-slate-100 bg-slate-50/70">
            <button
              onClick={() => setSelectedAgentId(null)}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition"
            >
              <X className="w-3 h-3" />
              {tr ? 'Secimi Temizle' : 'Clear Selection'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
