import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  BarChart3, Loader2, Users, Target, ChevronDown, User, Award,
  Clock, MessageSquare, ArrowUp, ArrowDown, Minus, Calendar,
  Brain, FileText, Star, TrendingUp, Eye, ChevronUp, Sparkles
} from 'lucide-react';
import Pagination from '../../components/Pagination';

interface SessionQualityScore {
  qualityScore?: number;
  summary?: string;
  responseQuality?: {
    clarity?: number;
    professionalism?: number;
    helpfulness?: number;
    efficiency?: number;
  };
  criteriaEvaluation?: {
    overallCompliance?: number;
    totalScore?: number;
    totalMaxScore?: number;
    criteria?: CriterionItem[];
    strengths?: string[];
    gaps?: string[];
  };
}

interface Session {
  id: string;
  user_id: string;
  agent_id: string;
  status: string;
  completed_at: string | null;
  duration_seconds: number;
  score: number | null;
  transcript: { role: string; text: string }[] | null;
  quality_score: SessionQualityScore | null;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
  scenario_category: string | null;
}

interface UserProfileItem {
  id: string;
  email: string;
  full_name: string | null;
}

interface UserStats {
  userId: string;
  name: string;
  sessions: number;
  avgScore: number;
  avgDuration: number;
  totalMessages: number;
  avgMessages: number;
}

interface CriterionItem {
  name: string;
  score: number;
  maxScore?: number;
  feedback: string;
  observations?: string[];
  evaluation?: string;
  transcriptEvidence?: string[];
}


export default function Benchmark() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [sessions, setSessions] = useState<Session[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfileItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [userA, setUserA] = useState<string>('');
  const [userB, setUserB] = useState<string>('');
  const [agentFilter, setAgentFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedAnalysis, setExpandedAnalysis] = useState<string | null>(null);
  const [expandedCriterion, setExpandedCriterion] = useState<string | null>(null);
  const [analysisPageA, setAnalysisPageA] = useState(1);
  const [analysisPageB, setAnalysisPageB] = useState(1);
  const [overviewPage, setOverviewPage] = useState(1);
  const [overviewPerPage, setOverviewPerPage] = useState(10);

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    if (user?.id && !userA) setUserA(user.id);
  }, [user?.id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [sessionsRes, agentsRes, usersRes] = await Promise.all([
        supabase.rpc('get_tenant_benchmark_sessions', { p_tenant_id: userProfile.tenant_id }),
        supabase.from('ai_agents').select('id, name, name_tr, scenario_category').eq('tenant_id', userProfile.tenant_id),
        supabase.rpc('get_tenant_users', { p_tenant_id: userProfile.tenant_id }),
      ]);
      setSessions(sessionsRes.data || []);
      setAgents(agentsRes.data || []);
      setAllUsers(usersRes.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (userId: string) => {
    const u = allUsers.find(x => x.id === userId);
    return u?.full_name || u?.email || '-';
  };

  const getAgentName = (agentId: string) => {
    const a = agents.find(ag => ag.id === agentId);
    return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-');
  };

  const filteredSessions = useMemo(() => {
    let result = sessions;
    if (agentFilter !== 'all') result = result.filter(s => s.agent_id === agentFilter);
    if (dateFrom) result = result.filter(s => s.completed_at && s.completed_at >= dateFrom);
    if (dateTo) result = result.filter(s => s.completed_at && s.completed_at <= dateTo + 'T23:59:59');
    return result;
  }, [sessions, agentFilter, dateFrom, dateTo]);

  const calculateUserStats = (userId: string): UserStats | null => {
    const userSessions = filteredSessions.filter(s => s.user_id === userId);
    if (userSessions.length === 0) return null;
    const scores = userSessions.filter(s => s.score !== null).map(s => s.score as number);
    const totalMessages = userSessions.reduce((s, ses) => s + (ses.transcript?.length || 0), 0);
    return {
      userId,
      name: getUserName(userId),
      sessions: userSessions.length,
      avgScore: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      avgDuration: Math.round(userSessions.reduce((s, ses) => s + ses.duration_seconds, 0) / userSessions.length),
      totalMessages,
      avgMessages: Math.round(totalMessages / userSessions.length),
    };
  };

  const companyAverage = useMemo((): UserStats => {
    if (filteredSessions.length === 0) return {
      userId: 'company', name: tr ? 'Firma Ortalamasi' : 'Company Average',
      sessions: 0, avgScore: 0, avgDuration: 0, totalMessages: 0, avgMessages: 0
    };
    const scores = filteredSessions.filter(s => s.score !== null).map(s => s.score as number);
    const totalMessages = filteredSessions.reduce((s, ses) => s + (ses.transcript?.length || 0), 0);
    const uniqueUsers = new Set(filteredSessions.map(s => s.user_id)).size;
    return {
      userId: 'company',
      name: tr ? 'Firma Ortalamasi' : 'Company Average',
      sessions: Math.round(filteredSessions.length / (uniqueUsers || 1)),
      avgScore: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      avgDuration: Math.round(filteredSessions.reduce((s, ses) => s + ses.duration_seconds, 0) / filteredSessions.length),
      totalMessages,
      avgMessages: Math.round(totalMessages / filteredSessions.length),
    };
  }, [filteredSessions, tr]);

  const statsA = useMemo(() => userA ? calculateUserStats(userA) : null, [filteredSessions, userA, allUsers]);
  const statsB = useMemo(() => userB ? calculateUserStats(userB) : null, [filteredSessions, userB, allUsers]);

  const allUserStats = useMemo(() => {
    const userIds = new Set(filteredSessions.map(s => s.user_id));
    return Array.from(userIds)
      .map(id => calculateUserStats(id))
      .filter(Boolean)
      .sort((a, b) => (b?.avgScore || 0) - (a?.avgScore || 0)) as UserStats[];
  }, [filteredSessions, allUsers]);

  const getSessionsWithQuality = (userId: string): Session[] => {
    if (!userId) return [];
    return filteredSessions.filter(s => s.user_id === userId && s.quality_score?.qualityScore != null);
  };

  const userAQualitySessions = useMemo(() => getSessionsWithQuality(userA), [filteredSessions, userA]);
  const userBQualitySessions = useMemo(() => getSessionsWithQuality(userB), [filteredSessions, userB]);

  const formatDuration = (seconds: number) => {
    const m = Math.floor(Math.abs(seconds) / 60);
    const s = Math.abs(seconds) % 60;
    return `${seconds < 0 ? '-' : ''}${m}:${s.toString().padStart(2, '0')}`;
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { day: '2-digit', month: 'short', year: 'numeric' });

  const getComparisonIcon = (val: number, ref: number) => {
    if (val > ref) return <ArrowUp className="w-3.5 h-3.5 text-emerald-500" />;
    if (val < ref) return <ArrowDown className="w-3.5 h-3.5 text-red-500" />;
    return <Minus className="w-3.5 h-3.5 text-slate-400" />;
  };

  const getScoreColor = (score: number) => {
    if (score >= 91) return 'text-emerald-600';
    if (score >= 76) return 'text-green-600';
    if (score >= 51) return 'text-amber-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score >= 91) return 'bg-emerald-500';
    if (score >= 76) return 'bg-green-500';
    if (score >= 51) return 'bg-amber-500';
    return 'bg-red-500';
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Veriler yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  const metrics = [
    { key: 'sessions' as const, label: tr ? 'Oturum' : 'Sessions', icon: Target, format: (v: number) => String(v) },
    { key: 'avgScore' as const, label: tr ? 'Ort. Puan' : 'Avg Score', icon: Award, format: (v: number) => String(v) },
    { key: 'avgDuration' as const, label: tr ? 'Ort. Sure' : 'Avg Duration', icon: Clock, format: (v: number) => formatDuration(v) },
    { key: 'avgMessages' as const, label: tr ? 'Ort. Mesaj' : 'Avg Msgs', icon: MessageSquare, format: (v: number) => String(v) },
  ];

  const getCriterionScoreColor = (score: number, maxScore: number) => {
    const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
    if (pct >= 91) return { text: 'text-emerald-600', bg: 'bg-emerald-500', light: 'bg-emerald-50 border-emerald-200', badge: 'bg-emerald-100 text-emerald-700' };
    if (pct >= 76) return { text: 'text-green-600', bg: 'bg-green-500', light: 'bg-green-50 border-green-200', badge: 'bg-green-100 text-green-700' };
    if (pct >= 51) return { text: 'text-amber-600', bg: 'bg-amber-500', light: 'bg-amber-50 border-amber-200', badge: 'bg-amber-100 text-amber-700' };
    return { text: 'text-red-600', bg: 'bg-red-500', light: 'bg-red-50 border-red-200', badge: 'bg-red-100 text-red-700' };
  };

  const renderSessionQualityCard = (session: Session, color: string) => {
    const qs = session.quality_score;
    if (!qs) return null;
    const isExpanded = expandedAnalysis === session.id;
    const criteria = qs.criteriaEvaluation?.criteria || [];
    const totalScore = qs.criteriaEvaluation?.totalScore ?? criteria.reduce((s, c) => s + c.score, 0);
    const totalMaxScore = qs.criteriaEvaluation?.totalMaxScore ?? criteria.reduce((s, c) => s + (c.maxScore || 100), 0);
    const totalPct = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;

    return (
      <div key={session.id} className="border border-slate-200 rounded-xl overflow-hidden">
        <button
          onClick={() => setExpandedAnalysis(isExpanded ? null : session.id)}
          className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color === 'sky' ? 'bg-gradient-to-br from-sky-500 to-cyan-500' : 'bg-gradient-to-br from-amber-400 to-orange-400'}`}>
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold text-slate-800 truncate">{getAgentName(session.agent_id)}</p>
              </div>
              <p className="text-[10px] text-slate-400">{session.completed_at ? formatDate(session.completed_at) : '-'}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
            {criteria.length > 0 && totalMaxScore > 0 && (
              <div className="hidden sm:flex items-center gap-2">
                <div className="w-12 h-12 relative">
                  <svg className="w-12 h-12 transform -rotate-90">
                    <circle cx="24" cy="24" r="20" stroke="#e2e8f0" strokeWidth="3" fill="none" />
                    <circle
                      cx="24" cy="24" r="20"
                      stroke={totalPct >= 91 ? '#059669' : totalPct >= 76 ? '#10b981' : totalPct >= 51 ? '#f59e0b' : '#ef4444'}
                      strokeWidth="3" fill="none"
                      strokeDasharray={`${2 * Math.PI * 20}`}
                      strokeDashoffset={`${2 * Math.PI * 20 * (1 - totalPct / 100)}`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-[10px] font-bold text-slate-700">{totalPct}%</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-slate-800">{totalScore}/{totalMaxScore}</span>
                  <span className="text-[9px] text-slate-400 block">{tr ? 'Toplam' : 'Total'}</span>
                </div>
              </div>
            )}
            <div className="text-right">
              <span className={`text-lg font-bold ${getScoreColor(qs.qualityScore || 0)}`}>{qs.qualityScore || 0}</span>
              <span className="text-[10px] text-slate-400 block">{tr ? 'Kalite' : 'Quality'}</span>
            </div>
            {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </div>
        </button>
        {isExpanded && (
          <div className="px-4 py-4 space-y-5 bg-white border-t border-slate-100">
            {qs.summary && <p className="text-sm text-slate-600 leading-relaxed">{qs.summary}</p>}

            {qs.responseQuality && Object.keys(qs.responseQuality).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(qs.responseQuality).map(([key, val]) => {
                  const v = typeof val === 'number' ? val : 0;
                  return (
                    <div key={key} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[10px] font-medium text-slate-500 capitalize">{
                          key === 'clarity' ? (tr ? 'Netlik' : 'Clarity') :
                          key === 'professionalism' ? (tr ? 'Profesyonellik' : 'Professionalism') :
                          key === 'helpfulness' ? (tr ? 'Yardimcilik' : 'Helpfulness') :
                          key === 'efficiency' ? (tr ? 'Verimlilik' : 'Efficiency') : key
                        }</p>
                        <span className={`text-sm font-bold ${getScoreColor(v)}`}>{v}</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-1.5">
                        <div className={`h-1.5 rounded-full ${getScoreBg(v)} transition-all duration-500`} style={{ width: `${v}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {criteria.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <Target className="w-3.5 h-3.5 text-sky-500" />
                    {tr ? 'Kriter Puanlari' : 'Criteria Scores'}
                  </h5>
                  {totalMaxScore > 0 && (
                    <span className="text-xs font-bold text-slate-500">
                      {totalScore}/{totalMaxScore} ({totalPct}%)
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {criteria.map((c, i) => {
                    const max = c.maxScore || 100;
                    const pct = max > 0 ? Math.round((c.score / max) * 100) : 0;
                    const colors = getCriterionScoreColor(c.score, max);
                    const criterionKey = `${session.id}-${i}`;
                    const isCriterionExpanded = expandedCriterion === criterionKey;

                    return (
                      <div key={i} className={`rounded-xl border transition-all ${isCriterionExpanded ? colors.light : 'border-slate-100 bg-white'}`}>
                        <button
                          onClick={() => setExpandedCriterion(isCriterionExpanded ? null : criterionKey)}
                          className="w-full px-3 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50/50 transition-colors rounded-xl"
                        >
                          <span className="text-[10px] font-bold text-slate-400 w-5 flex-shrink-0">{i + 1}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-xs font-semibold text-slate-700 truncate pr-2">{c.name}</span>
                              <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${colors.badge}`}>
                                {c.score}/{max}
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-2 rounded-full ${colors.bg} transition-all duration-700`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between mt-1">
                              <span className="text-[9px] text-slate-400">{pct}%</span>
                              <span className="text-[9px] text-slate-400">{tr ? `Maks: ${max}` : `Max: ${max}`}</span>
                            </div>
                          </div>
                          <div className="flex-shrink-0">
                            {isCriterionExpanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                          </div>
                        </button>
                        {isCriterionExpanded && (
                          <div className="px-4 pb-3 space-y-3 border-t border-slate-100 pt-3 ml-8">
                            {c.feedback && (
                              <p className="text-xs text-slate-600 italic">{c.feedback}</p>
                            )}
                            {c.observations && c.observations.length > 0 && (
                              <div>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                  <Eye className="w-3 h-3" />
                                  {tr ? 'Gozlemler' : 'Observations'}
                                </p>
                                <div className="space-y-2">
                                  {c.observations.map((obs, j) => {
                                    const evidence = c.transcriptEvidence?.[j];
                                    return (
                                      <div key={j}>
                                        <div className="flex items-start gap-2 text-xs text-slate-600">
                                          <div className="w-4 h-4 rounded-full bg-sky-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                            <span className="text-[8px] font-bold text-sky-600">{j + 1}</span>
                                          </div>
                                          {obs}
                                        </div>
                                        {evidence && (
                                          <div className="ml-6 mt-1 pl-2 border-l-2 border-amber-300 bg-amber-50/50 rounded-r py-1.5 pr-2">
                                            <p className="text-[9px] font-semibold text-amber-700 uppercase tracking-wider mb-0.5 flex items-center gap-0.5">
                                              <MessageSquare className="w-2.5 h-2.5" />
                                              {tr ? 'Orneklem' : 'Evidence'}
                                            </p>
                                            <p className="text-[11px] text-amber-900 italic leading-relaxed">"{evidence}"</p>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                            {c.evaluation && (
                              <div>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                  <FileText className="w-3 h-3" />
                                  {tr ? 'Degerlendirme' : 'Evaluation'}
                                </p>
                                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 rounded-lg p-3 border border-slate-100">
                                  {c.evaluation}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {qs.criteriaEvaluation?.strengths && qs.criteriaEvaluation.strengths.length > 0 && (
              <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
                <h5 className="text-xs font-bold text-emerald-700 mb-2 flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5" />
                  {tr ? 'Guclu Yonler' : 'Strengths'}
                </h5>
                <ul className="space-y-1.5">
                  {qs.criteriaEvaluation.strengths.map((s, i) => (
                    <li key={i} className="text-xs text-emerald-800 flex gap-2">
                      <div className="w-1 h-1 rounded-full bg-emerald-400 flex-shrink-0 mt-1.5" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {qs.criteriaEvaluation?.gaps && qs.criteriaEvaluation.gaps.length > 0 && (
              <div className="bg-red-50 rounded-xl p-4 border border-red-100">
                <h5 className="text-xs font-bold text-red-700 mb-2 flex items-center gap-1.5">
                  <ArrowUp className="w-3.5 h-3.5 rotate-45" />
                  {tr ? 'Gelisim Alanlari' : 'Areas for Improvement'}
                </h5>
                <ul className="space-y-1.5">
                  {qs.criteriaEvaluation.gaps.map((g, i) => (
                    <li key={i} className="text-xs text-red-800 flex gap-2">
                      <div className="w-1 h-1 rounded-full bg-red-400 flex-shrink-0 mt-1.5" />
                      {g}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {tr ? 'Benchmark & Karsilastirma' : 'Benchmark & Comparison'}
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          {tr ? 'Iki kullaniciyi karsilastirin, firma ortalamasiyla kiyaslayin ve AI analiz sonuclarini gorun' : 'Compare two users, benchmark against company average, and view AI analysis results'}
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              {tr ? 'Kisi 1' : 'Person 1'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-sky-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={userA}
                onChange={e => setUserA(e.target.value)}
                className="w-full appearance-none bg-sky-50 border border-sky-200 rounded-xl pl-9 pr-10 py-2.5 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              >
                <option value="">{tr ? 'Kisi Secin' : 'Select Person'}</option>
                {allUsers.map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex-1 min-w-[180px]">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              {tr ? 'Kisi 2' : 'Person 2'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-amber-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={userB}
                onChange={e => setUserB(e.target.value)}
                className="w-full appearance-none bg-amber-50 border border-amber-200 rounded-xl pl-9 pr-10 py-2.5 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
              >
                <option value="">{tr ? 'Kisi Secin (opsiyonel)' : 'Select Person (optional)'}</option>
                {allUsers.filter(u => u.id !== userA).map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="min-w-[160px]">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              {tr ? 'Senaryo' : 'Scenario'}
            </label>
            <div className="relative">
              <select
                value={agentFilter}
                onChange={e => setAgentFilter(e.target.value)}
                className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-4 py-2.5 pr-10 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              >
                <option value="all">{tr ? 'Tumu' : 'All'}</option>
                {agents.map(a => <option key={a.id} value={a.id}>{tr ? (a.name_tr || a.name) : a.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="min-w-[140px]">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              <Calendar className="w-3 h-3 inline mr-1" />{tr ? 'Baslangic' : 'From'}
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
            />
          </div>

          <div className="min-w-[140px]">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              <Calendar className="w-3 h-3 inline mr-1" />{tr ? 'Bitis' : 'To'}
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={e => setDateTo(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
            />
          </div>

          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(''); setDateTo(''); }}
              className="text-xs text-red-500 hover:text-red-600 font-medium pb-3"
            >
              {tr ? 'Temizle' : 'Clear'}
            </button>
          )}
        </div>
      </div>

      {statsA && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.map(metric => {
            const valA = statsA[metric.key];
            const valB = statsB?.[metric.key] || 0;
            const companyVal = companyAverage[metric.key];
            const Icon = metric.icon;

            return (
              <div key={metric.key} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
                    <Icon className="w-5 h-5 text-sky-600" />
                  </div>
                  <div className="flex items-center gap-1">
                    {getComparisonIcon(valA, companyVal)}
                    <span className="text-[10px] text-slate-400">{tr ? 'vs firma' : 'vs avg'}</span>
                  </div>
                </div>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{metric.label}</p>
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-sky-600 font-medium truncate max-w-[100px]">{statsA.name.split(' ')[0]}</span>
                    <span className="text-lg font-bold text-slate-900">{metric.format(valA)}</span>
                  </div>
                  {statsB && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-amber-600 font-medium truncate max-w-[100px]">{statsB.name.split(' ')[0]}</span>
                      <span className="text-lg font-bold text-slate-700">{metric.format(valB)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    <span className="text-[10px] text-slate-400">{tr ? 'Firma' : 'Avg'}</span>
                    <span className="text-sm font-semibold text-slate-400">{metric.format(companyVal)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {statsA && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-sm font-bold text-slate-900 mb-6 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-600" />
            {tr ? 'Gorsel Karsilastirma' : 'Visual Comparison'}
          </h3>
          <div className="space-y-5">
            {metrics.map(metric => {
              const valA = statsA[metric.key];
              const valB = statsB?.[metric.key] || 0;
              const companyVal = companyAverage[metric.key];
              const maxVal = Math.max(valA, valB, companyVal, 1);

              return (
                <div key={metric.key}>
                  <p className="text-xs font-medium text-slate-600 mb-2">{metric.label}</p>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-sky-600 font-medium w-28 flex-shrink-0 truncate">{statsA.name}</span>
                      <div className="flex-1 bg-slate-100 rounded-full h-6 relative overflow-hidden">
                        <div
                          className="h-6 bg-gradient-to-r from-sky-500 to-cyan-500 rounded-full flex items-center justify-end pr-2 transition-all duration-700"
                          style={{ width: `${Math.max((valA / maxVal) * 100, 5)}%`, minWidth: '40px' }}
                        >
                          <span className="text-[10px] font-bold text-white">{metric.format(valA)}</span>
                        </div>
                      </div>
                    </div>
                    {statsB && (
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-amber-600 font-medium w-28 flex-shrink-0 truncate">{statsB.name}</span>
                        <div className="flex-1 bg-slate-100 rounded-full h-6 relative overflow-hidden">
                          <div
                            className="h-6 bg-gradient-to-r from-amber-400 to-orange-400 rounded-full flex items-center justify-end pr-2 transition-all duration-700"
                            style={{ width: `${Math.max((valB / maxVal) * 100, 5)}%`, minWidth: '40px' }}
                          >
                            <span className="text-[10px] font-bold text-white">{metric.format(valB)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-400 font-medium w-28 flex-shrink-0">{tr ? 'Firma Ort.' : 'Company Avg'}</span>
                      <div className="flex-1 bg-slate-100 rounded-full h-6 relative overflow-hidden">
                        <div
                          className="h-6 bg-slate-300 rounded-full flex items-center justify-end pr-2 transition-all duration-700"
                          style={{ width: `${Math.max((companyVal / maxVal) * 100, 5)}%`, minWidth: '40px' }}
                        >
                          <span className="text-[10px] font-bold text-slate-600">{metric.format(companyVal)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(userAQualitySessions.length > 0 || userBQualitySessions.length > 0) && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
            <div className="w-9 h-9 bg-teal-100 rounded-xl flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'AI Kalite Analiz Sonuclari' : 'AI Quality Analysis Results'}</h3>
              <p className="text-[10px] text-slate-400">{tr ? 'Oturum bazli kalite analiz sonuclari' : 'Session-based quality analysis results'}</p>
            </div>
          </div>
          <div className="p-4">
            <div className={`grid ${userBQualitySessions.length > 0 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'} gap-4`}>
              {userAQualitySessions.length > 0 && (() => {
                const perPage = 5;
                const totalPagesA = Math.ceil(userAQualitySessions.length / perPage);
                const safePageA = Math.min(analysisPageA, totalPagesA || 1);
                const pagedA = userAQualitySessions.slice((safePageA - 1) * perPage, safePageA * perPage);
                return (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-3 h-3 rounded-full bg-sky-500" />
                      <span className="text-xs font-bold text-slate-700">{getUserName(userA)}</span>
                      <span className="text-[10px] text-slate-400">({userAQualitySessions.length} {tr ? 'oturum' : 'sessions'})</span>
                    </div>
                    {pagedA.map(s => renderSessionQualityCard(s, 'sky'))}
                    {totalPagesA > 1 && (
                      <Pagination
                        currentPage={safePageA}
                        totalPages={totalPagesA}
                        totalItems={userAQualitySessions.length}
                        itemsPerPage={perPage}
                        onPageChange={setAnalysisPageA}
                        labelTotal={tr ? 'oturum' : 'sessions'}
                        labelOf={tr ? '/' : 'of'}
                      />
                    )}
                  </div>
                );
              })()}
              {userBQualitySessions.length > 0 && (() => {
                const perPage = 5;
                const totalPagesB = Math.ceil(userBQualitySessions.length / perPage);
                const safePageB = Math.min(analysisPageB, totalPagesB || 1);
                const pagedB = userBQualitySessions.slice((safePageB - 1) * perPage, safePageB * perPage);
                return (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-3 h-3 rounded-full bg-amber-500" />
                      <span className="text-xs font-bold text-slate-700">{getUserName(userB)}</span>
                      <span className="text-[10px] text-slate-400">({userBQualitySessions.length} {tr ? 'oturum' : 'sessions'})</span>
                    </div>
                    {pagedB.map(s => renderSessionQualityCard(s, 'amber'))}
                    {totalPagesB > 1 && (
                      <Pagination
                        currentPage={safePageB}
                        totalPages={totalPagesB}
                        totalItems={userBQualitySessions.length}
                        itemsPerPage={perPage}
                        onPageChange={setAnalysisPageB}
                        labelTotal={tr ? 'oturum' : 'sessions'}
                        labelOf={tr ? '/' : 'of'}
                      />
                    )}
                  </div>
                );
              })()}
            </div>

            {userA && userB && (userAQualitySessions.length > 0 || userBQualitySessions.length > 0) && (() => {
              const avgSessionField = (sess: Session[], getter: (qs: SessionQualityScore) => number) => {
                if (sess.length === 0) return 0;
                return Math.round(sess.reduce((s, ses) => s + getter(ses.quality_score!), 0) / sess.length);
              };

              const avgA = {
                quality: avgSessionField(userAQualitySessions, qs => qs.qualityScore || 0),
                clarity: avgSessionField(userAQualitySessions, qs => qs.responseQuality?.clarity || 0),
                professionalism: avgSessionField(userAQualitySessions, qs => qs.responseQuality?.professionalism || 0),
                helpfulness: avgSessionField(userAQualitySessions, qs => qs.responseQuality?.helpfulness || 0),
                efficiency: avgSessionField(userAQualitySessions, qs => qs.responseQuality?.efficiency || 0),
                compliance: avgSessionField(userAQualitySessions, qs => qs.criteriaEvaluation?.overallCompliance || 0),
              };

              const avgB = {
                quality: avgSessionField(userBQualitySessions, qs => qs.qualityScore || 0),
                clarity: avgSessionField(userBQualitySessions, qs => qs.responseQuality?.clarity || 0),
                professionalism: avgSessionField(userBQualitySessions, qs => qs.responseQuality?.professionalism || 0),
                helpfulness: avgSessionField(userBQualitySessions, qs => qs.responseQuality?.helpfulness || 0),
                efficiency: avgSessionField(userBQualitySessions, qs => qs.responseQuality?.efficiency || 0),
                compliance: avgSessionField(userBQualitySessions, qs => qs.criteriaEvaluation?.overallCompliance || 0),
              };

              const compareItems = [
                { label: tr ? 'Kalite Skoru' : 'Quality Score', a: avgA.quality, b: avgB.quality },
                { label: tr ? 'Netlik' : 'Clarity', a: avgA.clarity, b: avgB.clarity },
                { label: tr ? 'Profesyonellik' : 'Professionalism', a: avgA.professionalism, b: avgB.professionalism },
                { label: tr ? 'Yardimcilik' : 'Helpfulness', a: avgA.helpfulness, b: avgB.helpfulness },
                { label: tr ? 'Verimlilik' : 'Efficiency', a: avgA.efficiency, b: avgB.efficiency },
              ];

              if (avgA.compliance > 0 || avgB.compliance > 0) {
                compareItems.push({
                  label: tr ? 'Kriter Uyumu' : 'Criteria Compliance',
                  a: avgA.compliance,
                  b: avgB.compliance
                });
              }

              return (
                <div className="mt-6 border border-slate-200 rounded-xl p-4 bg-slate-50">
                  <h4 className="text-xs font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-sky-500" />
                    {tr ? 'Kalite Skor Karsilastirmasi (Ortalama)' : 'Quality Score Comparison (Average)'}
                  </h4>
                  <div className="space-y-3">
                    {compareItems.map((item, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-xs text-slate-500 w-28 flex-shrink-0">{item.label}</span>
                        <div className="flex-1 flex items-center gap-2">
                          <span className={`text-xs font-bold w-8 text-right ${getScoreColor(item.a)}`}>{item.a}</span>
                          <div className="flex-1 relative h-5">
                            <div className="absolute inset-0 bg-slate-200 rounded-full" />
                            <div
                              className="absolute top-0 left-0 h-5 bg-gradient-to-r from-sky-500 to-cyan-500 rounded-l-full"
                              style={{ width: `${item.a / 2}%` }}
                            />
                            <div
                              className="absolute top-0 right-0 h-5 bg-gradient-to-l from-amber-400 to-orange-400 rounded-r-full"
                              style={{ width: `${item.b / 2}%` }}
                            />
                            <div className="absolute top-0 left-1/2 w-0.5 h-5 bg-slate-400 z-10" />
                          </div>
                          <span className={`text-xs font-bold w-8 ${getScoreColor(item.b)}`}>{item.b}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                      <span className="text-[10px] text-slate-500">
                        {getUserName(userA)} ({userAQualitySessions.length} {tr ? 'oturum ort.' : 'sessions avg.'})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-500">
                        {getUserName(userB)} ({userBQualitySessions.length} {tr ? 'oturum ort.' : 'sessions avg.'})
                      </span>
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {allUserStats.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
            <div className="w-9 h-9 bg-teal-100 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'Firma Genel Tablosu' : 'Company Overview'}</h3>
              <p className="text-[10px] text-slate-400">{allUserStats.length} {tr ? 'kullanici' : 'users'}</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50">
                  <th className="text-left px-6 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Kullanici' : 'User'}</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Oturum' : 'Sessions'}</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Ort. Puan' : 'Avg Score'}</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Ort. Sure' : 'Avg Duration'}</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Ort. Mesaj' : 'Avg Msgs'}</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'AI Kalite' : 'AI Quality'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(() => {
                  const totalOvPages = Math.ceil(allUserStats.length / overviewPerPage);
                  const safeOvPage = Math.min(overviewPage, totalOvPages || 1);
                  const pagedStats = allUserStats.slice((safeOvPage - 1) * overviewPerPage, safeOvPage * overviewPerPage);
                  return pagedStats.map((stats, idx) => {
                    const i = (safeOvPage - 1) * overviewPerPage + idx;
                    const isA = stats.userId === userA;
                    const isB = stats.userId === userB;
                    const userSessionsWithQs = filteredSessions.filter(
                      s => s.user_id === stats.userId && s.quality_score?.qualityScore != null
                    );
                    const avgQualityScore = userSessionsWithQs.length > 0
                      ? Math.round(userSessionsWithQs.reduce((sum, s) => sum + (s.quality_score?.qualityScore || 0), 0) / userSessionsWithQs.length)
                      : null;

                    return (
                      <tr
                        key={stats.userId}
                        className={`${isA ? 'bg-sky-50' : isB ? 'bg-amber-50' : 'hover:bg-slate-50'} transition-colors cursor-pointer`}
                        onClick={() => {
                          if (!userA || userA === stats.userId) setUserA(stats.userId);
                          else if (!userB || userB === stats.userId) setUserB(stats.userId);
                          else setUserB(stats.userId);
                        }}
                      >
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-bold ${i < 3 ? 'text-amber-500' : 'text-slate-400'}`}>#{i + 1}</span>
                            {(isA || isB) && <div className={`w-2 h-2 rounded-full ${isA ? 'bg-sky-500' : 'bg-amber-500'}`} />}
                            <span className={`text-sm ${(isA || isB) ? 'font-bold text-slate-800' : 'text-slate-700'}`}>
                              {stats.name}
                            </span>
                          </div>
                        </td>
                        <td className="text-center px-4 py-3 text-sm font-medium text-slate-700">{stats.sessions}</td>
                        <td className="text-center px-4 py-3">
                          <span className={`text-sm font-bold ${getScoreColor(stats.avgScore)}`}>{stats.avgScore}</span>
                        </td>
                        <td className="text-center px-4 py-3 text-sm font-mono text-slate-600">{formatDuration(stats.avgDuration)}</td>
                        <td className="text-center px-4 py-3 text-sm text-slate-600">{stats.avgMessages}</td>
                        <td className="text-center px-4 py-3">
                          {avgQualityScore !== null ? (
                            <div className="flex items-center justify-center gap-1">
                              <span className={`text-sm font-bold ${getScoreColor(avgQualityScore)}`}>
                                {avgQualityScore}
                              </span>
                              <span className="text-[9px] text-slate-400">({userSessionsWithQs.length})</span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-300">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
          {allUserStats.length > overviewPerPage && (
            <div className="px-5 border-t border-slate-100">
              <Pagination
                currentPage={Math.min(overviewPage, Math.ceil(allUserStats.length / overviewPerPage) || 1)}
                totalPages={Math.ceil(allUserStats.length / overviewPerPage)}
                totalItems={allUserStats.length}
                itemsPerPage={overviewPerPage}
                onPageChange={setOverviewPage}
                onItemsPerPageChange={(n) => { setOverviewPerPage(n); setOverviewPage(1); }}
                labelTotal={tr ? 'kullanici' : 'users'}
                labelPerPage={tr ? 'Sayfa basina:' : 'Per page:'}
                labelOf={tr ? '/' : 'of'}
              />
            </div>
          )}
        </div>
      )}

      {!statsA && !loading && (
        <div className="text-center py-16">
          <BarChart3 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">{tr ? 'Karsilastirma icin bir kisi secin' : 'Select a person to compare'}</p>
          <p className="text-xs text-slate-400 mt-1">{tr ? 'Ust filtrelerden en az bir kisi secerek baslayin' : 'Start by selecting at least one person from the filters above'}</p>
        </div>
      )}
    </div>
  );
}
