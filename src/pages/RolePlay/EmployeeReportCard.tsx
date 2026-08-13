import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Loader2, ArrowLeft, User, AlertTriangle, RefreshCw
} from 'lucide-react';
import ReportCardStats from '../../components/ReportCard/ReportCardStats';
import SkillTree from '../../components/ReportCard/SkillTree';
import AIInsightPanel from '../../components/ReportCard/AIInsightPanel';
import ActionItems from '../../components/ReportCard/ActionItems';

interface UserOption {
  id: string;
  email: string;
  full_name: string | null;
}

interface EmployeeData {
  insight: {
    generalEvaluation: string;
    sentimentAnalysis: { positive: number; neutral: number; negative: number };
    attritionRisk: number;
    careerGrowth: number;
    positionSuggestions: string[];
    actions: { title: string; description: string; priority: 'high' | 'medium' | 'low' }[];
    overallPerformance: number;
    engagementScore: number;
    consistencyScore: number;
  };
  stats: {
    totalSessions: number;
    completedSessions: number;
    avgScore: number;
    totalDuration: number;
    quizAttempts: number;
    quizPassRate: number;
    avgQuizScore: number;
    certificates: number;
    rewards: number;
    totalRewardPoints: number;
    completedTraining: number;
    totalTraining: number;
    completedAssignments: number;
    totalAssignments: number;
    weakAreas: { area: string; severity: string; score?: number; maxScore?: number }[];
    devPlanProgress: number;
    mentorSummary: string | null;
  };
  profile: {
    full_name: string | null;
    email: string;
    role: string;
    plan: string;
    created_at: string;
  } | null;
}

export default function EmployeeReportCard() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [data, setData] = useState<EmployeeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile?.tenant_id) loadUsers();
  }, [userProfile?.tenant_id]);

  const loadUsers = async () => {
    if (!userProfile?.tenant_id) return;
    setLoadingUsers(true);
    const { data: profiles } = await supabase
      .from('user_profiles')
      .select('id, email, full_name')
      .eq('tenant_id', userProfile.tenant_id)
      .order('full_name');
    setUsers(profiles || []);
    setLoadingUsers(false);

    if (!isAdmin && user?.id) {
      setSelectedUserId(user.id);
      fetchReport(user.id);
    }
  };

  const fetchReport = async (userId: string) => {
    if (!userProfile?.tenant_id) return;
    setLoading(true);
    setError(null);
    setData(null);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/employee-insight`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            targetUserId: userId,
            tenantId: userProfile.tenant_id,
            language,
          }),
        }
      );

      if (!res.ok) throw new Error(tr ? 'Rapor yuklenemedi' : 'Failed to load report');
      const result = await res.json();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr ? 'Hata olustu' : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    fetchReport(userId);
  };

  if (loadingUsers) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Calisan Profil Karnesi' : 'Employee Profile Report Card'}
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            {tr ? 'Calisanin SaiPlay uzerindeki tum basarim ve performans takibi' : 'Complete achievement and performance tracking on SaiPlay'}
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-3">
            <select
              value={selectedUserId || ''}
              onChange={(e) => handleSelectUser(e.target.value)}
              className="border border-slate-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none min-w-[260px] shadow-sm"
            >
              <option value="">{tr ? 'Calisan secin...' : 'Select employee...'}</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>
                  {u.full_name || u.email}
                </option>
              ))}
            </select>
            {selectedUserId && (
              <button
                onClick={() => fetchReport(selectedUserId)}
                disabled={loading}
                className="p-2.5 bg-sky-50 text-sky-600 rounded-xl hover:bg-sky-100 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span className="text-red-700 text-sm">{error}</span>
        </div>
      )}

      {!selectedUserId && !loading && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-16 text-center">
          <div className="w-20 h-20 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <User className="w-10 h-10 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-700 mb-2">
            {tr ? 'Bir calisan secin' : 'Select an employee'}
          </h3>
          <p className="text-slate-400 text-sm max-w-sm mx-auto">
            {tr ? 'Profil karnesini goruntulemek icin yukaridaki listeden bir calisan secin' : 'Select an employee from the list above to view their profile report card'}
          </p>
        </div>
      )}

      {loading && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-16 text-center">
          <Loader2 className="w-10 h-10 animate-spin text-sky-500 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700 mb-1">
            {tr ? 'Rapor hazirlaniyor...' : 'Preparing report...'}
          </h3>
          <p className="text-slate-400 text-sm">
            {tr ? 'Calisan verileri analiz ediliyor' : 'Analyzing employee data'}
          </p>
        </div>
      )}

      {data && !loading && (
        <div className="space-y-6">
          <ProfileHeader
            profile={data.profile}
            stats={data.stats}
            insight={data.insight}
            tr={tr}
          />

          <ReportCardStats stats={data.stats} tr={tr} />

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <SkillTree stats={data.stats} insight={data.insight} tr={tr} />
            <AIInsightPanel insight={data.insight} tr={tr} />
          </div>

          <ActionItems actions={data.insight.actions} tr={tr} />
        </div>
      )}
    </div>
  );
}

function ProfileHeader({ profile, stats, insight, tr }: {
  profile: EmployeeData['profile'];
  stats: EmployeeData['stats'];
  insight: EmployeeData['insight'];
  tr: boolean;
}) {
  const name = profile?.full_name || profile?.email || '-';
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { year: 'numeric', month: 'long' })
    : '-';

  const performanceColor = insight.overallPerformance >= 70
    ? 'from-emerald-500 to-teal-500'
    : insight.overallPerformance >= 40
    ? 'from-amber-500 to-orange-500'
    : 'from-red-500 to-rose-500';

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="h-32 bg-gradient-to-r from-slate-800 via-slate-700 to-slate-800 relative">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDE4YzAtOS45NC04LjA2LTE4LTE4LTE4UzAgOC4wNiAwIDE4czguMDYgMTggMTggMTggMTgtOC4wNiAxOC0xOHpNMCA0OGMwLTkuOTQgOC4wNi0xOCAxOC0xOHMxOCA4LjA2IDE4IDE4LTguMDYgMTgtMTggMThTMCA1Ny45NCAwIDQ4eiIvPjwvZz48L2c+PC9zdmc+')] opacity-50" />
      </div>

      <div className="px-6 pb-6 -mt-12 relative">
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center text-white text-2xl font-bold border-4 border-white shadow-xl">
            {initials}
          </div>
          <div className="flex-1 pb-1">
            <h2 className="text-xl font-bold text-slate-900">{name}</h2>
            <p className="text-sm text-slate-500">{profile?.email}</p>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-sky-100 text-sky-700 border border-sky-200">
                {profile?.role || 'user'}
              </span>
              <span className="text-xs text-slate-400">
                {tr ? 'Katilim:' : 'Joined:'} {joinDate}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <div className="text-center">
              <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${performanceColor} flex items-center justify-center text-white text-xl font-bold shadow-lg`}>
                {insight.overallPerformance}
              </div>
              <p className="text-[10px] text-slate-500 mt-1 font-medium">
                {tr ? 'Genel Puan' : 'Overall'}
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-500 flex items-center justify-center text-white text-xl font-bold shadow-lg">
                {insight.engagementScore}
              </div>
              <p className="text-[10px] text-slate-500 mt-1 font-medium">
                {tr ? 'Baglilik' : 'Engagement'}
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center text-white text-xl font-bold shadow-lg">
                {insight.consistencyScore}
              </div>
              <p className="text-[10px] text-slate-500 mt-1 font-medium">
                {tr ? 'Tutarlilik' : 'Consistency'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
