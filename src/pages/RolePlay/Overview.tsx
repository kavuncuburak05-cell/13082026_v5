import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  LayoutDashboard, Users, Target, Award, Play, Clock, TrendingUp,
  BookOpen, Bot, Loader2, Calendar, Timer, Mic, ArrowRight,
  BarChart3, Activity, CheckCircle2, AlertCircle, UserCheck,
  MessageSquare, Zap, ChevronRight, RefreshCw
} from 'lucide-react';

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
  transcript: { role: string; text: string }[] | null;
  created_at: string;
}

interface Assignment {
  id: string;
  agent_id: string;
  assigned_to: string;
  title: string;
  status: string;
  created_at: string;
  due_date: string | null;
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

export default function RolePlayOverview() {
  const navigate = useNavigate();
  const location = useLocation();
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const playMatch = location.pathname.match(/^\/play\/([^/]+)/);
  const basePath = playMatch ? `/play/${playMatch[1]}` : '/roleplay';

  const [sessions, setSessions] = useState<Session[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData(true);
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    if (!userProfile?.tenant_id) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const debouncedFetch = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => fetchData(), 2000);
    };

    const channel = supabase
      .channel(`roleplay-overview-${userProfile.tenant_id}`)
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
      if (debounceTimer) clearTimeout(debounceTimer);
    };
  }, [userProfile?.tenant_id]);

  const fetchData = async (isInitial = false) => {
    if (!userProfile?.tenant_id) return;
    try {
      if (isInitial) setLoading(true);
      const [sessionsRes, assignmentsRes, agentsRes, usersRes] = await Promise.all([
        supabase
          .from('roleplay_sessions')
          .select('id, assignment_id, user_id, agent_id, status, started_at, completed_at, duration_seconds, score, transcript, created_at')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false }),
        supabase
          .from('roleplay_assignments')
          .select('id, agent_id, assigned_to, title, status, created_at, due_date')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('ai_agents')
          .select('id, name, name_tr')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('user_profiles')
          .select('id, email, full_name')
          .eq('tenant_id', userProfile.tenant_id),
      ]);

      const allSessions = sessionsRes.data || [];
      const visibleSessions = isAdmin ? allSessions : allSessions.filter(s => s.user_id === user?.id);
      setSessions(visibleSessions);
      setAssignments(assignmentsRes.data || []);
      setAgents(agentsRes.data || []);
      setAllUsers(usersRes.data || []);
    } catch {
      // silent
    } finally {
      if (isInitial) setLoading(false);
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

  const completedSessions = useMemo(() => sessions.filter(s => s.status === 'completed'), [sessions]);
  const inProgressSessions = useMemo(() => sessions.filter(s => s.status === 'in_progress'), [sessions]);

  const stats = useMemo(() => {
    const totalDuration = completedSessions.reduce((s, ses) => s + ses.duration_seconds, 0);
    const avgDuration = completedSessions.length > 0 ? Math.round(totalDuration / completedSessions.length) : 0;
    const uniqueUsers = new Set(sessions.map(s => s.user_id)).size;
    const uniqueAgents = new Set(sessions.map(s => s.agent_id)).size;
    const totalMessages = completedSessions.reduce((s, ses) => s + (ses.transcript?.length || 0), 0);
    const avgMessages = completedSessions.length > 0 ? Math.round(totalMessages / completedSessions.length) : 0;

    return {
      totalSessions: sessions.length,
      completedSessions: completedSessions.length,
      inProgress: inProgressSessions.length,
      totalDuration,
      avgDuration,
      uniqueUsers,
      uniqueAgents,
      totalAssignments: assignments.length,
      pendingAssignments: assignments.filter(a => a.status === 'pending').length,
      completedAssignments: assignments.filter(a => a.status === 'completed').length,
      totalMessages,
      avgMessages,
    };
  }, [sessions, completedSessions, inProgressSessions, assignments]);

  const dailySessionsData = useMemo(() => {
    const last14Days: { date: string; label: string; completed: number; total: number }[] = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(tr ? 'tr-TR' : 'en-US', { month: 'short', day: 'numeric' });
      last14Days.push({ date: dateStr, label, completed: 0, total: 0 });
    }
    sessions.forEach(s => {
      const dateStr = new Date(s.created_at).toISOString().slice(0, 10);
      const day = last14Days.find(d => d.date === dateStr);
      if (day) {
        day.total++;
        if (s.status === 'completed') day.completed++;
      }
    });
    return last14Days;
  }, [sessions, tr]);

  const agentDistribution = useMemo(() => {
    const map = new Map<string, number>();
    completedSessions.forEach(s => {
      map.set(s.agent_id, (map.get(s.agent_id) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([agentId, count]) => ({ agentId, name: getAgentName(agentId), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [completedSessions, agents]);

  const userLeaderboard = useMemo(() => {
    const map = new Map<string, { sessions: number; totalDuration: number; messages: number }>();
    completedSessions.forEach(s => {
      const existing = map.get(s.user_id) || { sessions: 0, totalDuration: 0, messages: 0 };
      existing.sessions++;
      existing.totalDuration += s.duration_seconds;
      existing.messages += s.transcript?.length || 0;
      map.set(s.user_id, existing);
    });
    return Array.from(map.entries())
      .map(([userId, data]) => ({ userId, name: getUserName(userId), ...data }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 6);
  }, [completedSessions, allUsers]);

  const durationDistribution = useMemo(() => {
    const buckets = [
      { label: '0-1m', min: 0, max: 60, count: 0 },
      { label: '1-3m', min: 60, max: 180, count: 0 },
      { label: '3-5m', min: 180, max: 300, count: 0 },
      { label: '5-10m', min: 300, max: 600, count: 0 },
      { label: '10m+', min: 600, max: Infinity, count: 0 },
    ];
    completedSessions.forEach(s => {
      const bucket = buckets.find(b => s.duration_seconds >= b.min && s.duration_seconds < b.max);
      if (bucket) bucket.count++;
    });
    return buckets;
  }, [completedSessions]);

  const assignmentStatusData = useMemo(() => {
    const statusMap: Record<string, number> = { pending: 0, in_progress: 0, completed: 0, expired: 0 };
    assignments.forEach(a => {
      if (statusMap[a.status] !== undefined) statusMap[a.status]++;
    });
    return [
      { label: tr ? 'Bekliyor' : 'Pending', count: statusMap.pending, color: 'bg-amber-400' },
      { label: tr ? 'Devam Ediyor' : 'In Progress', count: statusMap.in_progress, color: 'bg-sky-400' },
      { label: tr ? 'Tamamlandı' : 'Completed', count: statusMap.completed, color: 'bg-emerald-400' },
      { label: tr ? 'Süresi Doldu' : 'Expired', count: statusMap.expired, color: 'bg-red-400' },
    ];
  }, [assignments, tr]);

  const recentSessions = useMemo(() => completedSessions.slice(0, 5), [completedSessions]);

  const formatDuration = (seconds: number) => {
    if (seconds >= 3600) {
      const h = Math.floor(seconds / 3600);
      const m = Math.floor((seconds % 3600) / 60);
      return `${h}h ${m}m`;
    }
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(tr ? 'tr-TR' : 'en-US', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Veriler yükleniyor...' : 'Loading data...'}</p>
      </div>
    );
  }

  const maxDaily = Math.max(...dailySessionsData.map(d => d.total), 1);
  const maxAgentCount = agentDistribution.length > 0 ? agentDistribution[0].count : 1;
  const maxDuration = Math.max(...durationDistribution.map(d => d.count), 1);
  const totalAssignmentCount = assignments.length || 1;

  const agentColors = ['bg-sky-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-teal-500', 'bg-cyan-500', 'bg-orange-500', 'bg-slate-500'];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Genel Görünüm' : 'Overview'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr
              ? 'Simülasyon ve eğitim oturumlarınızın istatistiksel özeti'
              : 'Statistical summary of your simulation and training sessions'}
          </p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          {tr ? 'Yenile' : 'Refresh'}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard
          label={tr ? 'Toplam Oturum' : 'Total Sessions'}
          value={String(stats.totalSessions)}
          icon={<Play className="w-5 h-5" />}
          iconBg="bg-sky-100"
          iconColor="text-sky-600"
        />
        <KpiCard
          label={tr ? 'Tamamlanan' : 'Completed'}
          value={String(stats.completedSessions)}
          icon={<CheckCircle2 className="w-5 h-5" />}
          iconBg="bg-emerald-100"
          iconColor="text-emerald-600"
        />
        <KpiCard
          label={tr ? 'Aktif Kullanıcılar' : 'Active Users'}
          value={String(stats.uniqueUsers)}
          icon={<Users className="w-5 h-5" />}
          iconBg="bg-teal-100"
          iconColor="text-teal-600"
        />
        <KpiCard
          label={tr ? 'Asistan Sayısı' : 'Agents Used'}
          value={String(stats.uniqueAgents)}
          icon={<Bot className="w-5 h-5" />}
          iconBg="bg-amber-100"
          iconColor="text-amber-600"
        />
        <KpiCard
          label={tr ? 'Ort. Süre' : 'Avg Duration'}
          value={formatDuration(stats.avgDuration)}
          icon={<Timer className="w-5 h-5" />}
          iconBg="bg-rose-100"
          iconColor="text-rose-600"
        />
        <KpiCard
          label={tr ? 'Toplam Süre' : 'Total Duration'}
          value={formatDuration(stats.totalDuration)}
          icon={<Clock className="w-5 h-5" />}
          iconBg="bg-slate-100"
          iconColor="text-slate-600"
        />
      </div>

      {/* Secondary Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-sky-500 to-cyan-500 rounded-2xl p-5 text-white">
          <div className="flex items-center justify-between mb-3">
            <MessageSquare className="w-6 h-6 text-white/80" />
            <span className="text-2xl font-bold">{stats.totalMessages}</span>
          </div>
          <p className="text-sm font-medium text-white/90">{tr ? 'Toplam Mesaj' : 'Total Messages'}</p>
          <p className="text-xs text-white/60 mt-0.5">{tr ? `Ort. ${stats.avgMessages} mesaj/oturum` : `Avg ${stats.avgMessages} msg/session`}</p>
        </div>
        <div className="bg-gradient-to-br from-emerald-500 to-teal-500 rounded-2xl p-5 text-white">
          <div className="flex items-center justify-between mb-3">
            <Target className="w-6 h-6 text-white/80" />
            <span className="text-2xl font-bold">{stats.totalAssignments}</span>
          </div>
          <p className="text-sm font-medium text-white/90">{tr ? 'Toplam Görev' : 'Total Assignments'}</p>
          <p className="text-xs text-white/60 mt-0.5">{tr ? `${stats.pendingAssignments} bekliyor` : `${stats.pendingAssignments} pending`}</p>
        </div>
        <div className="bg-gradient-to-br from-amber-500 to-orange-500 rounded-2xl p-5 text-white">
          <div className="flex items-center justify-between mb-3">
            <Activity className="w-6 h-6 text-white/80" />
            <span className="text-2xl font-bold">{stats.inProgress}</span>
          </div>
          <p className="text-sm font-medium text-white/90">{tr ? 'Devam Eden' : 'In Progress'}</p>
          <p className="text-xs text-white/60 mt-0.5">{tr ? 'Aktif oturumlar' : 'Active sessions'}</p>
        </div>
        <div className="bg-gradient-to-br from-rose-500 to-pink-500 rounded-2xl p-5 text-white">
          <div className="flex items-center justify-between mb-3">
            <Award className="w-6 h-6 text-white/80" />
            <span className="text-2xl font-bold">
              {stats.completedSessions > 0 ? Math.round((stats.completedAssignments / (stats.totalAssignments || 1)) * 100) : 0}%
            </span>
          </div>
          <p className="text-sm font-medium text-white/90">{tr ? 'Tamamlanma Oranı' : 'Completion Rate'}</p>
          <p className="text-xs text-white/60 mt-0.5">{tr ? 'Görev bazlı' : 'Assignment based'}</p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Sessions Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-sky-100 rounded-xl flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-sky-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{tr ? 'Günlük Oturumlar' : 'Daily Sessions'}</h3>
                <p className="text-[11px] text-slate-400">{tr ? 'Son 14 gün' : 'Last 14 days'}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-sm bg-sky-500" />
                <span className="text-slate-500">{tr ? 'Tamamlanan' : 'Completed'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-sm bg-sky-200" />
                <span className="text-slate-500">{tr ? 'Toplam' : 'Total'}</span>
              </div>
            </div>
          </div>
          <div className="flex items-end gap-1.5 h-44">
            {dailySessionsData.map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                <div className="relative w-full flex flex-col items-center justify-end" style={{ height: '140px' }}>
                  {d.total > 0 && (
                    <div className="absolute -top-5 text-[10px] font-bold text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                      {d.completed}/{d.total}
                    </div>
                  )}
                  <div
                    className="w-full bg-sky-100 rounded-t-md relative overflow-hidden transition-all duration-500"
                    style={{ height: `${(d.total / maxDaily) * 140}px`, minHeight: d.total > 0 ? '4px' : '0' }}
                  >
                    <div
                      className="absolute bottom-0 left-0 right-0 bg-sky-500 rounded-t-md transition-all duration-500"
                      style={{ height: d.total > 0 ? `${(d.completed / d.total) * 100}%` : '0' }}
                    />
                  </div>
                </div>
                <span className="text-[9px] text-slate-400 leading-tight text-center truncate w-full">{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Assignment Status Donut */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 bg-emerald-100 rounded-xl flex items-center justify-center">
              <Target className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'Görev Durumları' : 'Assignment Status'}</h3>
              <p className="text-[11px] text-slate-400">{tr ? `${assignments.length} görev` : `${assignments.length} assignments`}</p>
            </div>
          </div>
          {assignments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-slate-400">
              <Target className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-xs">{tr ? 'Henüz görev yok' : 'No assignments yet'}</p>
            </div>
          ) : (
            <>
              <div className="flex justify-center mb-5">
                <DonutChart data={assignmentStatusData} total={assignments.length} tr={tr} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {assignmentStatusData.map((s, i) => (
                  <div key={i} className="flex items-center gap-2 px-2 py-1.5">
                    <div className={`w-2.5 h-2.5 rounded-full ${s.color}`} />
                    <span className="text-xs text-slate-600">{s.label}</span>
                    <span className="text-xs font-bold text-slate-900 ml-auto">{s.count}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Agent Distribution */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 bg-amber-100 rounded-xl flex items-center justify-center">
              <Bot className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'Asistanlara Göre Oturumlar' : 'Sessions by Agent'}</h3>
              <p className="text-[11px] text-slate-400">{tr ? 'Tamamlanan oturumlar' : 'Completed sessions'}</p>
            </div>
          </div>
          {agentDistribution.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400">
              <Bot className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-xs">{tr ? 'Henüz oturum verisi yok' : 'No session data yet'}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {agentDistribution.map((item, i) => (
                <div key={item.agentId}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${agentColors[i % agentColors.length]}`} />
                      <span className="text-sm font-medium text-slate-700 truncate max-w-[200px]">{item.name}</span>
                    </div>
                    <span className="text-sm font-bold text-slate-900">{item.count}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div
                      className={`${agentColors[i % agentColors.length]} h-2 rounded-full transition-all duration-700`}
                      style={{ width: `${(item.count / maxAgentCount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Duration Distribution */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 bg-rose-100 rounded-xl flex items-center justify-center">
              <Timer className="w-5 h-5 text-rose-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'Süre Dağılımı' : 'Duration Distribution'}</h3>
              <p className="text-[11px] text-slate-400">{tr ? 'Oturum süreleri aralığı' : 'Session duration ranges'}</p>
            </div>
          </div>
          {completedSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400">
              <Timer className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-xs">{tr ? 'Henüz veri yok' : 'No data yet'}</p>
            </div>
          ) : (
            <div className="flex items-end gap-3 h-40 mt-4">
              {durationDistribution.map((bucket, i) => {
                const height = (bucket.count / maxDuration) * 130;
                const colors = ['bg-sky-400', 'bg-teal-400', 'bg-emerald-400', 'bg-amber-400', 'bg-rose-400'];
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                    <span className="text-[10px] font-bold text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                      {bucket.count}
                    </span>
                    <div
                      className={`w-full ${colors[i]} rounded-t-lg transition-all duration-500 hover:opacity-80`}
                      style={{ height: `${height}px`, minHeight: bucket.count > 0 ? '6px' : '2px' }}
                    />
                    <span className="text-[10px] font-medium text-slate-500">{bucket.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Leaderboard */}
        {isAdmin && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-teal-100 rounded-xl flex items-center justify-center">
                  <Award className="w-5 h-5 text-teal-600" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{tr ? 'Kullanıcı Sıralaması' : 'User Leaderboard'}</h3>
                  <p className="text-[11px] text-slate-400">{tr ? 'En aktif katılımcılar' : 'Most active participants'}</p>
                </div>
              </div>
            </div>
            {userLeaderboard.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                <Users className="w-8 h-8 mb-2 opacity-40" />
                <p className="text-xs">{tr ? 'Henüz katılımcı yok' : 'No participants yet'}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {userLeaderboard.map((u, i) => (
                  <div key={u.userId} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white ${
                      i === 0 ? 'bg-amber-500' : i === 1 ? 'bg-slate-400' : i === 2 ? 'bg-orange-400' : 'bg-slate-300'
                    }`}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{u.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {u.sessions} {tr ? 'oturum' : 'sessions'} / {formatDuration(u.totalDuration)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900">{u.messages}</p>
                      <p className="text-[10px] text-slate-400">{tr ? 'mesaj' : 'msgs'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Recent Sessions */}
        <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 p-6 ${!isAdmin ? 'lg:col-span-2' : ''}`}>
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-sky-100 rounded-xl flex items-center justify-center">
                <Mic className="w-5 h-5 text-sky-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{tr ? 'Son Oturumlar' : 'Recent Sessions'}</h3>
                <p className="text-[11px] text-slate-400">{tr ? 'En son tamamlanan oturumlar' : 'Latest completed sessions'}</p>
              </div>
            </div>
            <button
              onClick={() => navigate(`${basePath}/results`)}
              className="flex items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700 transition-colors"
            >
              {tr ? 'Tümünü Gör' : 'View All'}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {recentSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400">
              <Mic className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-xs">{tr ? 'Henüz oturum tamamlanmadı' : 'No completed sessions yet'}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentSessions.map(s => {
                const assignment = assignments.find(a => a.id === s.assignment_id);
                return (
                  <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className="w-9 h-9 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Mic className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {assignment?.title || (tr ? 'Oturum' : 'Session')}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="flex items-center gap-0.5">
                          <Bot className="w-3 h-3" />
                          {getAgentName(s.agent_id)}
                        </span>
                        {isAdmin && (
                          <span className="flex items-center gap-0.5">
                            <UserCheck className="w-3 h-3" />
                            {getUserName(s.user_id)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-slate-700 font-mono">{formatDuration(s.duration_seconds)}</p>
                      <p className="text-[10px] text-slate-400">{s.completed_at ? formatDate(s.completed_at) : '-'}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => navigate(`${basePath}/scenarios`)}
          className="bg-white rounded-xl border border-slate-200 p-5 text-left hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 group"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'Senaryo Oluştur' : 'Create Scenario'}</h3>
              <p className="text-xs text-slate-500">{tr ? 'Eğitim senaryosu tasarlayın' : 'Design a training scenario'}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 ml-auto group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
        <button
          onClick={() => navigate(`${basePath}/sessions`)}
          className="bg-white rounded-xl border border-slate-200 p-5 text-left hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 group"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Play className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'Oturum Başlat' : 'Start Session'}</h3>
              <p className="text-xs text-slate-500">{tr ? 'Canlı rol yapma oturumu' : 'Live role-play session'}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 ml-auto group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
        <button
          onClick={() => navigate(`${basePath}/analytics`)}
          className="bg-white rounded-xl border border-slate-200 p-5 text-left hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 group"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-sky-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'AI Analitik' : 'AI Analytics'}</h3>
              <p className="text-xs text-slate-500">{tr ? 'AI destekli performans analizi' : 'AI-powered performance analysis'}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 ml-auto group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
      </div>
    </div>
  );
}

function KpiCard({ label, value, icon, iconBg, iconColor }: {
  label: string;
  value: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-all">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 ${iconBg} rounded-xl flex items-center justify-center flex-shrink-0 ${iconColor}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-lg font-bold text-slate-900 truncate">{value}</p>
          <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider truncate">{label}</p>
        </div>
      </div>
    </div>
  );
}

function DonutChart({ data, total, tr }: {
  data: { label: string; count: number; color: string }[];
  total: number;
  tr: boolean;
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments = data
    .filter(d => d.count > 0)
    .map(d => {
      const percentage = d.count / total;
      const dashLength = circumference * percentage;
      const segment = { ...d, dashLength, offset, percentage };
      offset += dashLength;
      return segment;
    });

  const colorMap: Record<string, string> = {
    'bg-amber-400': '#fbbf24',
    'bg-sky-400': '#38bdf8',
    'bg-emerald-400': '#34d399',
    'bg-red-400': '#f87171',
  };

  return (
    <div className="relative w-32 h-32">
      <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="12" />
        {segments.map((seg, i) => (
          <circle
            key={i}
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={colorMap[seg.color] || '#94a3b8'}
            strokeWidth="12"
            strokeDasharray={`${seg.dashLength} ${circumference - seg.dashLength}`}
            strokeDashoffset={-seg.offset}
            strokeLinecap="butt"
            className="transition-all duration-700"
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center">
          <div className="text-xl font-bold text-slate-900">{total}</div>
          <div className="text-[9px] text-slate-500 font-medium">{tr ? 'Görev' : 'Tasks'}</div>
        </div>
      </div>
    </div>
  );
}
