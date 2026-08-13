import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Loader2, GitCompare, BarChart3, ArrowRight
} from 'lucide-react';

interface QualityScoreData {
  qualityScore?: number;
  summary?: string;
  criteriaEvaluation?: {
    overallCompliance: number;
    totalScore?: number;
    totalMaxScore?: number;
    criteria: {
      name: string;
      score: number;
      maxScore?: number;
      feedback: string;
    }[];
  };
}

interface Session {
  id: string;
  user_id: string;
  agent_id: string;
  assignment_id: string;
  status: string;
  duration_seconds: number;
  score: number | null;
  completed_at: string | null;
  transcript: { role: string; text: string }[] | null;
  quality_score: QualityScoreData | null;
  created_at: string;
}

interface Assignment { id: string; title: string; agent_id: string; }
interface Agent { id: string; name: string; name_tr: string | null; }
interface UserProfile { id: string; email: string; full_name: string | null; }

export default function PlaybackComparison() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [sessions, setSessions] = useState<Session[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [sessionA, setSessionA] = useState<string>('');
  const [sessionB, setSessionB] = useState<string>('');

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [sessRes, asgRes, agRes, usrRes] = await Promise.all([
        supabase.from('roleplay_sessions').select('id, user_id, agent_id, assignment_id, status, duration_seconds, score, completed_at, transcript, quality_score, created_at')
          .eq('tenant_id', userProfile.tenant_id).eq('status', 'completed').not('quality_score', 'is', null).order('completed_at', { ascending: false }),
        supabase.from('roleplay_assignments').select('id, title, agent_id').eq('tenant_id', userProfile.tenant_id),
        supabase.from('ai_agents').select('id, name, name_tr').eq('tenant_id', userProfile.tenant_id),
        supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id),
      ]);
      const allSess = (sessRes.data || []).filter((s: any) => s.quality_score?.qualityScore != null);
      const visibleSess = isAdmin ? allSess : allSess.filter(s => s.user_id === user?.id);
      setSessions(visibleSess);
      setAssignments(asgRes.data || []);
      setAgents(agRes.data || []);
      setAllUsers(usrRes.data || []);
      if (!isAdmin) setSelectedUserId(user?.id || '');
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const getUserName = (id: string) => { const u = allUsers.find(x => x.id === id); return u?.full_name || u?.email || '-'; };
  const getAgentName = (id: string) => { const a = agents.find(x => x.id === id); return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-'); };
  const formatDate = (d: string) => new Date(d).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const formatDuration = (s: number) => { const m = Math.floor(s / 60); const sec = s % 60; return `${m}:${sec.toString().padStart(2, '0')}`; };

  const filteredSessions = useMemo(() => {
    let filtered = sessions;
    if (selectedUserId) filtered = filtered.filter(s => s.user_id === selectedUserId);
    if (selectedAgentId) filtered = filtered.filter(s => s.agent_id === selectedAgentId);
    return filtered;
  }, [sessions, selectedUserId, selectedAgentId]);

  const sessObjA = filteredSessions.find(s => s.id === sessionA);
  const sessObjB = filteredSessions.find(s => s.id === sessionB);

  const scoreA = sessObjA?.quality_score?.qualityScore ?? null;
  const scoreB = sessObjB?.quality_score?.qualityScore ?? null;

  const comparisonMetrics = useMemo(() => {
    if (!sessObjA || !sessObjB) return null;
    return [
      { label: tr ? 'Sure' : 'Duration', a: formatDuration(sessObjA.duration_seconds), b: formatDuration(sessObjB.duration_seconds), aVal: sessObjA.duration_seconds, bVal: sessObjB.duration_seconds, lower: true },
      { label: tr ? 'Mesaj' : 'Messages', a: String(sessObjA.transcript?.length || 0), b: String(sessObjB.transcript?.length || 0), aVal: sessObjA.transcript?.length || 0, bVal: sessObjB.transcript?.length || 0 },
      { label: tr ? 'Kalite Skoru' : 'Quality Score', a: scoreA != null ? String(scoreA) : '-', b: scoreB != null ? String(scoreB) : '-', aVal: scoreA || 0, bVal: scoreB || 0 },
    ];
  }, [sessObjA, sessObjB, scoreA, scoreB]);

  const criteriaComparison = useMemo(() => {
    const critA = sessObjA?.quality_score?.criteriaEvaluation?.criteria || [];
    const critB = sessObjB?.quality_score?.criteriaEvaluation?.criteria || [];
    const allNames = [...new Set([...critA.map((c: any) => c.name), ...critB.map((c: any) => c.name)])];
    return allNames.map(name => {
      const cA = critA.find((c: any) => c.name === name);
      const cB = critB.find((c: any) => c.name === name);
      return {
        name,
        scoreA: cA?.score ?? null,
        maxA: cA?.maxScore ?? 100,
        scoreB: cB?.score ?? null,
        maxB: cB?.maxScore ?? 100,
      };
    });
  }, [sessObjA, sessObjB]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Oturum Karsilastirma' : 'Session Comparison'}</h1>
        <p className="text-slate-500 mt-1">{tr ? 'Ayni senaryodaki farkli denemeleri yan yana karsilastirin' : 'Compare different attempts of the same scenario side by side'}</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {isAdmin && (
            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Kullanici' : 'User'}</label>
              <select value={selectedUserId} onChange={e => { setSelectedUserId(e.target.value); setSessionA(''); setSessionB(''); }}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 outline-none">
                <option value="">{tr ? 'Tumu' : 'All'}</option>
                {allUsers.map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Asistan' : 'Agent'}</label>
            <select value={selectedAgentId} onChange={e => { setSelectedAgentId(e.target.value); setSessionA(''); setSessionB(''); }}
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 outline-none">
              <option value="">{tr ? 'Tumu' : 'All'}</option>
              {agents.map(a => <option key={a.id} value={a.id}>{tr ? (a.name_tr || a.name) : a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Oturum A' : 'Session A'}</label>
            <select value={sessionA} onChange={e => setSessionA(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 outline-none">
              <option value="">{tr ? 'Secin...' : 'Select...'}</option>
              {filteredSessions.filter(s => s.id !== sessionB).map(s => (
                <option key={s.id} value={s.id}>{formatDate(s.completed_at || s.created_at)} - {getAgentName(s.agent_id)} ({tr ? 'Skor' : 'Score'}: {s.quality_score?.qualityScore ?? '-'})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Oturum B' : 'Session B'}</label>
            <select value={sessionB} onChange={e => setSessionB(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 outline-none">
              <option value="">{tr ? 'Secin...' : 'Select...'}</option>
              {filteredSessions.filter(s => s.id !== sessionA).map(s => (
                <option key={s.id} value={s.id}>{formatDate(s.completed_at || s.created_at)} - {getAgentName(s.agent_id)} ({tr ? 'Skor' : 'Score'}: {s.quality_score?.qualityScore ?? '-'})</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {(!sessionA || !sessionB) ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
          <GitCompare className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700 mb-1">{tr ? 'Iki oturum secin' : 'Select two sessions'}</h3>
          <p className="text-sm text-slate-400">{tr ? 'Karsilastirma icin iki farkli oturum secin' : 'Choose two different sessions to compare'}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Metrics Comparison */}
          {comparisonMetrics && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {comparisonMetrics.map((m, i) => {
                const better = m.lower ? (m.aVal < m.bVal ? 'a' : m.aVal > m.bVal ? 'b' : 'tie') : (m.aVal > m.bVal ? 'a' : m.aVal < m.bVal ? 'b' : 'tie');
                return (
                  <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 text-center">{m.label}</p>
                    <div className="flex items-center justify-center gap-4">
                      <div className={`text-center px-4 py-2 rounded-xl ${better === 'a' ? 'bg-emerald-50 ring-1 ring-emerald-200' : 'bg-slate-50'}`}>
                        <p className={`text-xl font-bold ${better === 'a' ? 'text-emerald-600' : 'text-slate-700'}`}>{m.a}</p>
                        <p className="text-[10px] text-slate-400">A</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-300" />
                      <div className={`text-center px-4 py-2 rounded-xl ${better === 'b' ? 'bg-emerald-50 ring-1 ring-emerald-200' : 'bg-slate-50'}`}>
                        <p className={`text-xl font-bold ${better === 'b' ? 'text-emerald-600' : 'text-slate-700'}`}>{m.b}</p>
                        <p className="text-[10px] text-slate-400">B</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Criteria Comparison */}
          {criteriaComparison.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-sky-600" />
                {tr ? 'Kriter Karsilastirmasi' : 'Criteria Comparison'}
              </h3>
              <div className="space-y-4">
                {criteriaComparison.map((c, i) => {
                  const pctA = c.scoreA !== null ? Math.round((c.scoreA / c.maxA) * 100) : 0;
                  const pctB = c.scoreB !== null ? Math.round((c.scoreB / c.maxB) * 100) : 0;
                  const diff = pctB - pctA;
                  return (
                    <div key={i}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-slate-700">{c.name}</span>
                        <span className={`text-[10px] font-bold ${diff > 0 ? 'text-emerald-600' : diff < 0 ? 'text-red-600' : 'text-slate-400'}`}>
                          {diff > 0 ? '+' : ''}{diff}%
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400 w-4">A</span>
                        <div className="flex-1 bg-slate-100 rounded-full h-2">
                          <div className="bg-sky-500 h-2 rounded-full transition-all" style={{ width: `${pctA}%` }} />
                        </div>
                        <span className="text-[10px] font-bold text-slate-500 w-8 text-right">{pctA}%</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-slate-400 w-4">B</span>
                        <div className="flex-1 bg-slate-100 rounded-full h-2">
                          <div className="bg-emerald-500 h-2 rounded-full transition-all" style={{ width: `${pctB}%` }} />
                        </div>
                        <span className="text-[10px] font-bold text-slate-500 w-8 text-right">{pctB}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Transcript Side by Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[{ label: 'A', session: sessObjA }, { label: 'B', session: sessObjB }].map(({ label, session }) => session && (
              <div key={label} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold text-white ${label === 'A' ? 'bg-sky-500' : 'bg-emerald-500'}`}>{label}</span>
                    <span className="text-xs font-medium text-slate-600">{formatDate(session.completed_at || session.created_at)}</span>
                  </div>
                  <span className="text-xs text-slate-400">{session.transcript?.length || 0} {tr ? 'mesaj' : 'msgs'}</span>
                </div>
                <div className="p-4 max-h-[400px] overflow-y-auto space-y-2">
                  {session.transcript?.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] px-3 py-2 rounded-xl text-xs ${msg.role === 'user' ? `${label === 'A' ? 'bg-sky-500' : 'bg-emerald-500'} text-white rounded-br-sm` : 'bg-slate-100 text-slate-700 rounded-bl-sm'}`}>
                        {msg.text}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
