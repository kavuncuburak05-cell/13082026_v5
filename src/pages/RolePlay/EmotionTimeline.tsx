import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Loader2, Smile, Frown, Meh, AlertTriangle, Heart,
  Mic, Bot, Clock, User, ChevronDown, TrendingUp,
  Activity, Zap, MessageSquare, Search
} from 'lucide-react';

interface Session {
  id: string;
  user_id: string;
  agent_id: string;
  assignment_id: string;
  duration_seconds: number;
  completed_at: string | null;
  transcript: { role: string; text: string }[] | null;
}

interface Assignment { id: string; title: string; }
interface Agent { id: string; name: string; name_tr: string | null; }
interface UserProfile { id: string; email: string; full_name: string | null; }

const POSITIVE_WORDS_TR = ['tesekkur', 'memnun', 'guzel', 'harika', 'super', 'mukemmel', 'iyi', 'tamam', 'anladim', 'evet', 'dogru', 'yardimci', 'tatmin', 'muthis'];
const NEGATIVE_WORDS_TR = ['kizgin', 'sikayetci', 'mutsuz', 'kotu', 'berbat', 'yanlis', 'hayir', 'istemiyorum', 'olmaz', 'saçma', 'rezalet', 'sinirli', 'bezgin', 'umutsuz'];
const POSITIVE_WORDS_EN = ['thank', 'happy', 'great', 'wonderful', 'good', 'yes', 'perfect', 'excellent', 'right', 'understand', 'helpful', 'satisfied', 'amazing'];
const NEGATIVE_WORDS_EN = ['angry', 'upset', 'bad', 'terrible', 'wrong', 'no', 'never', 'awful', 'horrible', 'frustrated', 'annoyed', 'disappointed', 'ridiculous'];

function analyzeSentiment(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;
  [...POSITIVE_WORDS_TR, ...POSITIVE_WORDS_EN].forEach(w => { if (lower.includes(w)) score += 1; });
  [...NEGATIVE_WORDS_TR, ...NEGATIVE_WORDS_EN].forEach(w => { if (lower.includes(w)) score -= 1; });
  return Math.max(-3, Math.min(3, score));
}

function getSentimentLabel(score: number, tr: boolean): string {
  if (score >= 2) return tr ? 'Cok Olumlu' : 'Very Positive';
  if (score >= 1) return tr ? 'Olumlu' : 'Positive';
  if (score === 0) return tr ? 'Notr' : 'Neutral';
  if (score >= -1) return tr ? 'Olumsuz' : 'Negative';
  return tr ? 'Cok Olumsuz' : 'Very Negative';
}

function getSentimentColor(score: number): string {
  if (score >= 2) return 'text-emerald-600 bg-emerald-100';
  if (score >= 1) return 'text-emerald-500 bg-emerald-50';
  if (score === 0) return 'text-slate-500 bg-slate-100';
  if (score >= -1) return 'text-amber-600 bg-amber-100';
  return 'text-red-600 bg-red-100';
}

function getSentimentIcon(score: number) {
  if (score >= 2) return <Heart className="w-4 h-4 text-emerald-500" />;
  if (score >= 1) return <Smile className="w-4 h-4 text-emerald-500" />;
  if (score === 0) return <Meh className="w-4 h-4 text-slate-400" />;
  if (score >= -1) return <Frown className="w-4 h-4 text-amber-500" />;
  return <AlertTriangle className="w-4 h-4 text-red-500" />;
}

export default function EmotionTimeline() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [sessions, setSessions] = useState<Session[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [sessRes, asgRes, agRes, usrRes] = await Promise.all([
        supabase.from('roleplay_sessions').select('id, user_id, agent_id, assignment_id, duration_seconds, completed_at, transcript')
          .eq('tenant_id', userProfile.tenant_id).eq('status', 'completed')
          .not('transcript', 'is', null).order('completed_at', { ascending: false }).limit(50),
        supabase.from('roleplay_assignments').select('id, title').eq('tenant_id', userProfile.tenant_id),
        supabase.from('ai_agents').select('id, name, name_tr').eq('tenant_id', userProfile.tenant_id),
        supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id),
      ]);
      const allSessions = sessRes.data || [];
      const visibleSessions = isAdmin ? allSessions : allSessions.filter(s => s.user_id === user?.id);
      setSessions(visibleSessions);
      setAssignments(asgRes.data || []);
      setAgents(agRes.data || []);
      setAllUsers(usrRes.data || []);
      if (visibleSessions.length > 0 && !selectedSession) setSelectedSession(visibleSessions[0]);
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const getUserName = (id: string) => { const u = allUsers.find(x => x.id === id); return u?.full_name || u?.email || '-'; };
  const getAgentName = (id: string) => { const a = agents.find(x => x.id === id); return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-'); };

  const timeline = useMemo(() => {
    if (!selectedSession?.transcript) return [];
    return selectedSession.transcript.map((msg, i) => ({
      ...msg,
      index: i,
      sentiment: analyzeSentiment(msg.text),
    }));
  }, [selectedSession]);

  const customerMessages = useMemo(() => timeline.filter(m => m.role !== 'user'), [timeline]);
  const avgSentiment = useMemo(() => {
    if (customerMessages.length === 0) return 0;
    return Math.round((customerMessages.reduce((s, m) => s + m.sentiment, 0) / customerMessages.length) * 10) / 10;
  }, [customerMessages]);

  const sentimentTrend = useMemo(() => {
    if (customerMessages.length < 4) return 'stable';
    const firstHalf = customerMessages.slice(0, Math.floor(customerMessages.length / 2));
    const secondHalf = customerMessages.slice(Math.floor(customerMessages.length / 2));
    const avgFirst = firstHalf.reduce((s, m) => s + m.sentiment, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((s, m) => s + m.sentiment, 0) / secondHalf.length;
    if (avgSecond - avgFirst > 0.5) return 'improving';
    if (avgFirst - avgSecond > 0.5) return 'declining';
    return 'stable';
  }, [customerMessages]);

  const filteredSessions = useMemo(() => {
    if (!searchTerm) return sessions;
    const term = searchTerm.toLowerCase();
    return sessions.filter(s => {
      const asg = assignments.find(a => a.id === s.assignment_id);
      return getUserName(s.user_id).toLowerCase().includes(term) || getAgentName(s.agent_id).toLowerCase().includes(term) || (asg?.title || '').toLowerCase().includes(term);
    });
  }, [sessions, searchTerm]);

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
        <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Duygu Haritasi' : 'Emotion Timeline'}</h1>
        <p className="text-slate-500 mt-1">{tr ? 'Gorusme boyunca musteri duygu durumu degisimini goruntuleyin' : 'Visualize customer emotion changes throughout the conversation'}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Session List */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 outline-none"
                placeholder={tr ? 'Oturum ara...' : 'Search sessions...'} />
            </div>
          </div>
          <div className="overflow-y-auto max-h-[600px] divide-y divide-slate-100">
            {filteredSessions.map(session => {
              const assignment = assignments.find(a => a.id === session.assignment_id);
              const isSelected = selectedSession?.id === session.id;
              return (
                <button key={session.id} onClick={() => setSelectedSession(session)}
                  className={`w-full p-4 text-left hover:bg-slate-50 transition-colors ${isSelected ? 'bg-sky-50 border-l-2 border-sky-500' : ''}`}>
                  <p className="text-sm font-semibold text-slate-900 truncate">{assignment?.title || (tr ? 'Oturum' : 'Session')}</p>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1">
                    <span>{getUserName(session.user_id)}</span>
                    <span>-</span>
                    <span>{getAgentName(session.agent_id)}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{session.transcript?.length || 0} {tr ? 'mesaj' : 'msgs'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Timeline & Analysis */}
        <div className="lg:col-span-2 space-y-6">
          {!selectedSession ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
              <Activity className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-700">{tr ? 'Oturum secin' : 'Select a session'}</h3>
            </div>
          ) : (
            <>
              {/* Summary */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    {getSentimentIcon(avgSentiment)}
                    <div>
                      <p className="text-lg font-bold text-slate-900">{avgSentiment}</p>
                      <p className="text-[10px] text-slate-500 uppercase">{tr ? 'Ort. Duygu' : 'Avg Sentiment'}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <TrendingUp className={`w-5 h-5 ${sentimentTrend === 'improving' ? 'text-emerald-500' : sentimentTrend === 'declining' ? 'text-red-500' : 'text-slate-400'}`} />
                    <div>
                      <p className="text-sm font-bold text-slate-900 capitalize">{sentimentTrend === 'improving' ? (tr ? 'Iyilesiyor' : 'Improving') : sentimentTrend === 'declining' ? (tr ? 'Kotulusuyor' : 'Declining') : (tr ? 'Stabil' : 'Stable')}</p>
                      <p className="text-[10px] text-slate-500 uppercase">{tr ? 'Trend' : 'Trend'}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <MessageSquare className="w-5 h-5 text-sky-500" />
                    <div>
                      <p className="text-lg font-bold text-slate-900">{timeline.length}</p>
                      <p className="text-[10px] text-slate-500 uppercase">{tr ? 'Mesaj' : 'Messages'}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sentiment Chart */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-sky-600" />
                  {tr ? 'Duygu Zaman Cizelgesi' : 'Emotion Timeline'}
                </h3>
                <div className="relative h-40 flex items-center">
                  {/* Y-axis labels */}
                  <div className="absolute left-0 top-0 bottom-0 w-12 flex flex-col justify-between text-[9px] text-slate-400 font-medium">
                    <span>+3</span><span>0</span><span>-3</span>
                  </div>
                  {/* Chart area */}
                  <div className="ml-14 flex-1 relative h-full">
                    <div className="absolute left-0 right-0 top-1/2 h-px bg-slate-200" />
                    <div className="absolute left-0 right-0 top-0 h-px bg-slate-100" />
                    <div className="absolute left-0 right-0 bottom-0 h-px bg-slate-100" />
                    <svg className="w-full h-full" preserveAspectRatio="none" viewBox={`0 0 ${Math.max(timeline.length, 1)} 6`}>
                      {timeline.length > 1 && (
                        <polyline
                          points={timeline.map((m, i) => `${i},${3 - m.sentiment}`).join(' ')}
                          fill="none"
                          stroke="#0ea5e9"
                          strokeWidth="0.15"
                          strokeLinejoin="round"
                        />
                      )}
                      {timeline.map((m, i) => (
                        <circle key={i} cx={i} cy={3 - m.sentiment} r="0.2"
                          fill={m.sentiment > 0 ? '#10b981' : m.sentiment < 0 ? '#ef4444' : '#94a3b8'}
                          className="cursor-pointer" />
                      ))}
                    </svg>
                  </div>
                </div>
              </div>

              {/* Message-by-message */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-4">{tr ? 'Mesaj Bazli Analiz' : 'Message-by-Message Analysis'}</h3>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {timeline.map((msg, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${msg.role === 'user' ? 'bg-sky-100' : 'bg-slate-100'}`}>
                        {msg.role === 'user' ? <User className="w-4 h-4 text-sky-600" /> : <Bot className="w-4 h-4 text-slate-500" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-700 line-clamp-2">{msg.text}</p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {getSentimentIcon(msg.sentiment)}
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${getSentimentColor(msg.sentiment)}`}>
                          {msg.sentiment > 0 ? '+' : ''}{msg.sentiment}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
