import { useState, useEffect, useMemo, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Users, Activity, TrendingUp, TrendingDown, Minus, Loader2,
  Calendar, ClipboardCopy, CheckCircle, AlertTriangle, Award,
  Target, BarChart3, ArrowUpRight, ArrowDownRight, RefreshCw,
  ShieldAlert, ChevronUp, ChevronDown, Star
} from 'lucide-react';

interface TeamMember {
  id: string;
  email: string;
  full_name: string | null;
}

interface SessionRow {
  id: string;
  user_id: string;
  status: string;
  quality_score: Record<string, unknown> | null;
  created_at: string;
  duration_seconds: number;
}

interface AnalysisRow {
  id: string;
  user_id: string;
  quality_score: Record<string, unknown> | null;
  criteria_results: Record<string, unknown> | null;
  created_at: string;
}

interface MemberStats {
  userId: string;
  name: string;
  sessionsCount: number;
  avgScore: number;
  bestScore: number;
  trend: 'up' | 'down' | 'stable';
  lastActive: string | null;
}

interface SkillAggregate {
  name: string;
  avgScore: number;
  maxScore: number;
}

type TimePeriod = 'this_week' | 'this_month' | 'last_30' | 'last_90' | 'custom';
type SortField = 'name' | 'sessionsCount' | 'avgScore' | 'bestScore' | 'lastActive';
type SortDir = 'asc' | 'desc';

function getDateRange(period: TimePeriod, customStart?: string, customEnd?: string): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString();

  if (period === 'custom' && customStart && customEnd) {
    return { from: new Date(customStart).toISOString(), to: new Date(customEnd + 'T23:59:59').toISOString() };
  }

  let from: Date;
  if (period === 'this_week') {
    const day = now.getDay();
    from = new Date(now);
    from.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
    from.setHours(0, 0, 0, 0);
  } else if (period === 'this_month') {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
  } else {
    const days = period === 'last_90' ? 90 : 30;
    from = new Date(now);
    from.setDate(now.getDate() - days);
  }

  return { from: from.toISOString(), to };
}

function extractQualityScore(qs: Record<string, unknown> | null): number {
  if (!qs) return 0;
  if (typeof qs.qualityScore === 'number') return qs.qualityScore;
  if (typeof qs.quality_score === 'number') return qs.quality_score;
  if (typeof qs.totalScore === 'number' && typeof qs.totalMaxScore === 'number' && qs.totalMaxScore !== 0) {
    return Math.round(((qs.totalScore as number) / (qs.totalMaxScore as number)) * 100);
  }
  return 0;
}

function extractCriteriaNames(cr: Record<string, unknown> | null): { name: string; score: number; maxScore: number }[] {
  if (!cr) return [];
  const criteria = (cr.criteria || cr.criteriaEvaluation || cr.criteria_results) as
    | { name: string; score: number; maxScore?: number }[]
    | undefined;
  if (!Array.isArray(criteria)) return [];
  return criteria
    .filter((c) => c && typeof c.name === 'string' && typeof c.score === 'number')
    .map((c) => ({ name: c.name, score: c.score, maxScore: c.maxScore || 10 }));
}

export default function ExecutiveSummary() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);

  const [period, setPeriod] = useState<TimePeriod>('last_30');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisRow[]>([]);

  const [sortField, setSortField] = useState<SortField>('avgScore');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  // ---- Permission check ----
  if (!isAdmin) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-md p-10 text-center max-w-md">
          <ShieldAlert className="w-14 h-14 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-800 mb-2">
            {tr ? 'Erişim Reddedildi' : 'Permission Denied'}
          </h2>
          <p className="text-gray-500">
            {tr
              ? 'Bu sayfaya yalnızca yöneticiler erişebilir.'
              : 'Only administrators can access this page.'}
          </p>
        </div>
      </div>
    );
  }

  // ---- Data fetching ----
  const fetchData = useCallback(async () => {
    if (!userProfile?.tenant_id) return;
    setRefreshing(true);

    const { from, to } = getDateRange(period, customStart, customEnd);

    const [membersRes, sessionsRes, analysisRes] = await Promise.all([
      supabase
        .from('user_profiles')
        .select('id, email, full_name')
        .eq('tenant_id', userProfile.tenant_id)
        .order('full_name'),
      supabase
        .from('roleplay_sessions')
        .select('id, user_id, status, quality_score, created_at, duration_seconds')
        .eq('tenant_id', userProfile.tenant_id)
        .gte('created_at', from)
        .lte('created_at', to),
      supabase
        .from('roleplay_analysis_results')
        .select('id, user_id, quality_score, criteria_results, created_at')
        .eq('tenant_id', userProfile.tenant_id)
        .gte('created_at', from)
        .lte('created_at', to),
    ]);

    setTeamMembers(membersRes.data || []);
    setSessions((sessionsRes.data as SessionRow[]) || []);
    setAnalyses((analysisRes.data as AnalysisRow[]) || []);
    setLoading(false);
    setRefreshing(false);
  }, [userProfile?.tenant_id, period, customStart, customEnd]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ---- Compute member stats ----
  const memberStats: MemberStats[] = useMemo(() => {
    return teamMembers.map((m) => {
      const memberSessions = sessions.filter((s) => s.user_id === m.id);
      const memberAnalyses = analyses.filter((a) => a.user_id === m.id);

      const scores = [
        ...memberSessions.map((s) => extractQualityScore(s.quality_score)),
        ...memberAnalyses.map((a) => extractQualityScore(a.quality_score)),
      ].filter((s) => s > 0);

      const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      const bestScore = scores.length > 0 ? Math.max(...scores) : 0;

      // Trend: compare first half vs second half of scores by date
      const allDated = [
        ...memberSessions.map((s) => ({ score: extractQualityScore(s.quality_score), date: s.created_at })),
        ...memberAnalyses.map((a) => ({ score: extractQualityScore(a.quality_score), date: a.created_at })),
      ]
        .filter((x) => x.score > 0)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      let trend: 'up' | 'down' | 'stable' = 'stable';
      if (allDated.length >= 2) {
        const mid = Math.floor(allDated.length / 2);
        const firstHalf = allDated.slice(0, mid);
        const secondHalf = allDated.slice(mid);
        const avgFirst = firstHalf.reduce((a, b) => a + b.score, 0) / firstHalf.length;
        const avgSecond = secondHalf.reduce((a, b) => a + b.score, 0) / secondHalf.length;
        const diff = avgSecond - avgFirst;
        if (diff > 3) trend = 'up';
        else if (diff < -3) trend = 'down';
      }

      const dates = memberSessions.map((s) => s.created_at).filter(Boolean);
      const lastActive = dates.length > 0 ? dates.sort().reverse()[0] : null;

      return {
        userId: m.id,
        name: m.full_name || m.email,
        sessionsCount: memberSessions.length,
        avgScore,
        bestScore,
        trend,
        lastActive,
      };
    });
  }, [teamMembers, sessions, analyses]);

  // ---- KPI calculations ----
  const kpis = useMemo(() => {
    const activeMembers = memberStats.filter((m) => m.sessionsCount > 0).length;
    const totalSessions = sessions.length;
    const completedSessions = sessions.filter((s) => s.status === 'completed').length;
    const completionRate = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

    const allScores = memberStats.map((m) => m.avgScore).filter((s) => s > 0);
    const avgTeamScore = allScores.length > 0 ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) : 0;

    const improvedCount = memberStats.filter((m) => m.trend === 'up').length;
    const scoredMembers = memberStats.filter((m) => m.sessionsCount >= 2).length;
    const improvementRate = scoredMembers > 0 ? Math.round((improvedCount / scoredMembers) * 100) : 0;

    return { activeMembers, totalSessions, avgTeamScore, completionRate, improvementRate };
  }, [memberStats, sessions]);

  // ---- Top performers & needs attention ----
  const topPerformers = useMemo(
    () =>
      [...memberStats]
        .filter((m) => m.sessionsCount > 0)
        .sort((a, b) => b.avgScore - a.avgScore)
        .slice(0, 5),
    [memberStats]
  );

  const needsAttention = useMemo(
    () =>
      [...memberStats]
        .filter((m) => m.sessionsCount > 0)
        .sort((a, b) => a.avgScore - b.avgScore)
        .slice(0, 5),
    [memberStats]
  );

  // ---- Skill gap analysis ----
  const skillGaps: SkillAggregate[] = useMemo(() => {
    const skillMap: Record<string, { totalScore: number; totalMax: number; count: number }> = {};
    analyses.forEach((a) => {
      const criteria = extractCriteriaNames(a.criteria_results) || extractCriteriaNames(a.quality_score);
      criteria.forEach((c) => {
        if (!skillMap[c.name]) skillMap[c.name] = { totalScore: 0, totalMax: 0, count: 0 };
        skillMap[c.name].totalScore += c.score;
        skillMap[c.name].totalMax += c.maxScore;
        skillMap[c.name].count += 1;
      });
    });

    return Object.entries(skillMap)
      .map(([name, v]) => ({
        name,
        avgScore: v.count > 0 ? Math.round((v.totalScore / v.count) * 10) / 10 : 0,
        maxScore: v.count > 0 ? Math.round((v.totalMax / v.count) * 10) / 10 : 0,
      }))
      .sort((a, b) => (a.maxScore > 0 ? a.avgScore / a.maxScore : 0) - (b.maxScore > 0 ? b.avgScore / b.maxScore : 0));
  }, [analyses]);

  // ---- Sorting ----
  const sortedMembers = useMemo(() => {
    const arr = [...memberStats];
    arr.sort((a, b) => {
      const get = (m: MemberStats): string | number =>
        sortField === 'name' ? m.name.toLowerCase() : sortField === 'lastActive' ? (m.lastActive || '') : m[sortField];
      const va = get(a);
      const vb = get(b);
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [memberStats, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  // ---- Export to clipboard ----
  const handleExport = () => {
    const lines: string[] = [];
    const periodLabel =
      period === 'custom' ? `${customStart} - ${customEnd}` :
      period === 'this_week' ? (tr ? 'Bu Hafta' : 'This Week') :
      period === 'this_month' ? (tr ? 'Bu Ay' : 'This Month') :
      period === 'last_30' ? (tr ? 'Son 30 Gün' : 'Last 30 Days') :
      (tr ? 'Son 90 Gün' : 'Last 90 Days');

    lines.push(tr ? '=== YÖNETİCİ ÖZETİ ===' : '=== EXECUTIVE SUMMARY ===');
    lines.push(`${tr ? 'Dönem' : 'Period'}: ${periodLabel}`, '');
    lines.push(tr ? '--- KPI Özeti ---' : '--- KPI Summary ---');
    lines.push(
      `${tr ? 'Aktif Üyeler' : 'Active Members'}: ${kpis.activeMembers}/${teamMembers.length}`,
      `${tr ? 'Toplam Oturum' : 'Total Sessions'}: ${kpis.totalSessions}`,
      `${tr ? 'Ortalama Puan' : 'Avg Score'}: ${kpis.avgTeamScore}`,
      `${tr ? 'Tamamlanma' : 'Completion'}: ${kpis.completionRate}%`,
      `${tr ? 'Gelişim Oranı' : 'Improvement Rate'}: ${kpis.improvementRate}%`, ''
    );
    lines.push(tr ? '--- Takım Performansı ---' : '--- Team Performance ---');
    sortedMembers.forEach((m) => {
      lines.push(`${m.name}: ${m.sessionsCount} ${tr ? 'oturum' : 'sessions'}, ${tr ? 'Ort' : 'Avg'}: ${m.avgScore}, ${tr ? 'En İyi' : 'Best'}: ${m.bestScore}`);
    });
    if (topPerformers.length > 0) {
      lines.push('', tr ? '--- En İyi Performans ---' : '--- Top Performers ---');
      topPerformers.forEach((m, i) => lines.push(`${i + 1}. ${m.name} - ${m.avgScore}`));
    }
    if (needsAttention.length > 0) {
      lines.push('', tr ? '--- Dikkat Gerektirenler ---' : '--- Needs Attention ---');
      needsAttention.forEach((m, i) => lines.push(`${i + 1}. ${m.name} - ${m.avgScore}`));
    }
    if (skillGaps.length > 0) {
      lines.push('', tr ? '--- Yetkinlik Analizi ---' : '--- Skill Gap Analysis ---');
      skillGaps.forEach((s) => lines.push(`${s.name}: ${s.avgScore}/${s.maxScore}`));
    }

    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ---- Render helpers ----
  const TrendIcon = ({ trend }: { trend: 'up' | 'down' | 'stable' }) =>
    trend === 'up' ? <TrendingUp className="w-4 h-4 text-emerald-500" />
    : trend === 'down' ? <TrendingDown className="w-4 h-4 text-red-500" />
    : <Minus className="w-4 h-4 text-gray-400" />;

  const SortIcon = ({ field }: { field: SortField }) =>
    sortField !== field ? <ChevronDown className="w-3.5 h-3.5 text-gray-300" />
    : sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-slate-600" />
    : <ChevronDown className="w-3.5 h-3.5 text-slate-600" />;

  const formatDate = (iso: string | null) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { month: 'short', day: 'numeric' });
  };

  const periodOptions: { value: TimePeriod; label: string }[] = [
    { value: 'this_week', label: tr ? 'Bu Hafta' : 'This Week' },
    { value: 'this_month', label: tr ? 'Bu Ay' : 'This Month' },
    { value: 'last_30', label: tr ? 'Son 30 Gün' : 'Last 30 Days' },
    { value: 'last_90', label: tr ? 'Son 90 Gün' : 'Last 90 Days' },
    { value: 'custom', label: tr ? 'Özel Aralık' : 'Custom Range' },
  ];

  // ---- Loading state ----
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-slate-500 animate-spin mx-auto mb-3" />
          <p className="text-gray-500">{tr ? 'Yükleniyor...' : 'Loading...'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-700 via-slate-600 to-gray-600 rounded-2xl p-6 md:p-8 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              {tr ? 'Yönetici Özeti' : 'Executive Summary'}
            </h1>
            <p className="text-slate-300 mt-1 text-sm md:text-base">
              {tr ? 'Takım performansına genel bakış ve analiz' : 'Team performance overview and analysis'}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={fetchData}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              {tr ? 'Yenile' : 'Refresh'}
            </button>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm transition-colors"
            >
              {copied ? <CheckCircle className="w-4 h-4 text-emerald-300" /> : <ClipboardCopy className="w-4 h-4" />}
              {copied ? (tr ? 'Kopyalandı!' : 'Copied!') : (tr ? 'Rapor Kopyala' : 'Export Report')}
            </button>
          </div>
        </div>
      </div>

      {/* Time Period Selector */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Calendar className="w-4 h-4" />
            <span className="font-medium">{tr ? 'Dönem:' : 'Period:'}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {periodOptions.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setPeriod(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  period === opt.value
                    ? 'bg-slate-700 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
              <span className="text-gray-400">-</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          {
            label: tr ? 'Aktif Üyeler' : 'Active Members',
            value: `${kpis.activeMembers}/${teamMembers.length}`,
            icon: Users,
            color: 'text-slate-600',
            bg: 'bg-slate-50',
          },
          {
            label: tr ? 'Toplam Oturum' : 'Total Sessions',
            value: kpis.totalSessions.toString(),
            icon: Activity,
            color: 'text-blue-600',
            bg: 'bg-blue-50',
          },
          {
            label: tr ? 'Ortalama Puan' : 'Avg Team Score',
            value: kpis.avgTeamScore.toString(),
            icon: Target,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50',
          },
          {
            label: tr ? 'Tamamlanma Oranı' : 'Completion Rate',
            value: `${kpis.completionRate}%`,
            icon: CheckCircle,
            color: 'text-sky-600',
            bg: 'bg-sky-50',
          },
          {
            label: tr ? 'Gelişim Oranı' : 'Improvement Rate',
            value: `${kpis.improvementRate}%`,
            icon: TrendingUp,
            color: 'text-amber-600',
            bg: 'bg-amber-50',
          },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <div className={`inline-flex p-2 rounded-xl ${card.bg} mb-3`}>
              <card.icon className={`w-5 h-5 ${card.color}`} />
            </div>
            <p className="text-2xl md:text-3xl font-bold text-gray-900">{card.value}</p>
            <p className="text-xs text-gray-500 mt-1 font-medium">{card.label}</p>
          </div>
        ))}
      </div>

      {/* Team Performance Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-slate-500" />
            {tr ? 'Takım Performansı' : 'Team Performance'}
          </h2>
        </div>
        {sortedMembers.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <Users className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p>{tr ? 'Bu dönemde veri bulunamadı.' : 'No data found for this period.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-left text-gray-500 text-xs uppercase tracking-wider">
                  {([
                    { field: 'name' as SortField, label: tr ? 'İsim' : 'Name' },
                    { field: 'sessionsCount' as SortField, label: tr ? 'Oturumlar' : 'Sessions' },
                    { field: 'avgScore' as SortField, label: tr ? 'Ort. Puan' : 'Avg Score' },
                    { field: 'bestScore' as SortField, label: tr ? 'En İyi' : 'Best' },
                    { field: null, label: tr ? 'Trend' : 'Trend' },
                    { field: 'lastActive' as SortField, label: tr ? 'Son Aktif' : 'Last Active' },
                  ] as { field: SortField | null; label: string }[]).map((col) => (
                    <th
                      key={col.label}
                      className={`px-4 py-3 ${col.field ? 'cursor-pointer hover:bg-gray-100 select-none' : ''}`}
                      onClick={() => col.field && handleSort(col.field)}
                    >
                      <span className="inline-flex items-center gap-1">
                        {col.label}
                        {col.field && <SortIcon field={col.field} />}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedMembers.map((m, i) => (
                  <tr
                    key={m.userId}
                    className={`border-t border-gray-50 ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} hover:bg-slate-50 transition-colors`}
                  >
                    <td className="px-4 py-3 font-medium text-gray-800">{m.name}</td>
                    <td className="px-4 py-3 text-gray-600">{m.sessionsCount}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-semibold ${
                          m.avgScore >= 70 ? 'text-emerald-600' : m.avgScore >= 40 ? 'text-amber-600' : 'text-red-500'
                        }`}
                      >
                        {m.avgScore || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{m.bestScore || '-'}</td>
                    <td className="px-4 py-3">
                      <TrendIcon trend={m.trend} />
                    </td>
                    <td className="px-4 py-3 text-gray-500">{formatDate(m.lastActive)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Top Performers & Needs Attention */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Performers */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <h3 className="font-semibold text-gray-800">{tr ? 'En İyi Performans' : 'Top Performers'}</h3>
          </div>
          {topPerformers.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              {tr ? 'Henüz veri yok.' : 'No data yet.'}
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {topPerformers.map((m, i) => (
                <li key={m.userId} className="px-6 py-3 flex items-center justify-between hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                        i === 0
                          ? 'bg-amber-100 text-amber-700'
                          : i === 1
                            ? 'bg-gray-200 text-gray-600'
                            : i === 2
                              ? 'bg-orange-100 text-orange-600'
                              : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="text-sm font-medium text-gray-800">{m.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-emerald-600">{m.avgScore}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Needs Attention */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-orange-500" />
            <h3 className="font-semibold text-gray-800">{tr ? 'Dikkat Gerektirenler' : 'Needs Attention'}</h3>
          </div>
          {needsAttention.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              {tr ? 'Henüz veri yok.' : 'No data yet.'}
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {needsAttention.map((m, i) => (
                <li key={m.userId} className="px-6 py-3 flex items-center justify-between hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold bg-orange-50 text-orange-500">
                      {i + 1}
                    </span>
                    <span className="text-sm font-medium text-gray-800">{m.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-red-500">{m.avgScore}</span>
                    <ArrowDownRight className="w-3.5 h-3.5 text-red-400" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Skill Gap Analysis */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            <Star className="w-5 h-5 text-slate-500" />
            {tr ? 'Yetkinlik Analizi' : 'Skill Gap Analysis'}
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {tr ? 'Takım genelinde yetkinlik ortalamaları' : 'Team-wide average skill scores'}
          </p>
        </div>
        {skillGaps.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <BarChart3 className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm">{tr ? 'Analiz verisi bulunamadı.' : 'No analysis data found.'}</p>
          </div>
        ) : (
          <div className="p-6 space-y-3">
            {skillGaps.map((skill) => {
              const pct = skill.maxScore > 0 ? Math.round((skill.avgScore / skill.maxScore) * 100) : 0;
              const barColor =
                pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-500' : 'bg-red-500';
              return (
                <div key={skill.name} className="flex items-center gap-4">
                  <span className="text-sm text-gray-700 font-medium w-40 truncate shrink-0" title={skill.name}>
                    {skill.name}
                  </span>
                  <div className="flex-1 bg-gray-100 rounded-full h-3 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-gray-500 font-medium w-20 text-right shrink-0">
                    {skill.avgScore}/{skill.maxScore} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
