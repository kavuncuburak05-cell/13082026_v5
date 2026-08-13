import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Users, CheckCircle, XCircle, TrendingUp, TrendingDown, Calendar, Award, Briefcase, BarChart3, PieChart, Target, TrendingUp as TrendingUpIcon, AlertCircle, Tag, UserCheck, UserX, CalendarCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';

interface AnalysisStats {
  total: number;
  suitable: number;
  notSuitable: number;
  avgScore: number;
  todayCount: number;
  weekCount: number;
  monthCount: number;
  kariyernetCount: number;
  secretcvCount: number;
  otherCount: number;
}

interface TurnoverStats {
  low: number;
  medium: number;
  high: number;
}

interface ScoreDistribution {
  range: string;
  count: number;
  percentage: number;
}

interface PositionStats {
  position: string;
  count: number;
  avgScore: number;
  suitableRate: number;
}

interface CommonInsights {
  topTags: Array<{ tag: string; count: number }>;
  experienceStats: { hasExperience: number; noExperience: number };
  commonCareerSuggestions: Array<{ suggestion: string; count: number }>;
  topComments: Array<{ comment: string; count: number }>;
}

interface LabelStats {
  mulakat_olumlu: number;
  mulakat_olumsuz: number;
  onboarding: number;
  randevu: number;
  unlabeled: number;
}

interface CallCenterExperienceStats {
  hasExperience: number;
  noExperience: number;
}

interface UserAnalysisStats {
  userEmail: string;
  count: number;
  suitable: number;
  notSuitable: number;
}

export function AnalyticsDashboard() {
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const [stats, setStats] = useState<AnalysisStats>({
    total: 0,
    suitable: 0,
    notSuitable: 0,
    avgScore: 0,
    todayCount: 0,
    weekCount: 0,
    monthCount: 0,
    kariyernetCount: 0,
    secretcvCount: 0,
    otherCount: 0,
  });
  const [platformFilter, setPlatformFilter] = useState<'all' | 'kariyer.net' | 'secretcv'>('all');
  const [turnoverStats, setTurnoverStats] = useState<TurnoverStats>({ low: 0, medium: 0, high: 0 });
  const [scoreDistribution, setScoreDistribution] = useState<ScoreDistribution[]>([]);
  const [positionStats, setPositionStats] = useState<PositionStats[]>([]);
  const [commonInsights, setCommonInsights] = useState<CommonInsights>({
    topTags: [],
    experienceStats: { hasExperience: 0, noExperience: 0 },
    commonCareerSuggestions: [],
    topComments: []
  });
  const [labelStats, setLabelStats] = useState<LabelStats>({
    mulakat_olumlu: 0,
    mulakat_olumsuz: 0,
    onboarding: 0,
    randevu: 0,
    unlabeled: 0,
  });
  const [callCenterStats, setCallCenterStats] = useState<CallCenterExperienceStats>({
    hasExperience: 0,
    noExperience: 0,
  });
  const [userStats, setUserStats] = useState<UserAnalysisStats[]>([]);
  const [loading, setLoading] = useState(true);
  const { language } = useLanguage();

  const translations = {
    tr: {
      title: 'Analiz Dashboard',
      userAnalysisDistribution: 'Kullanıcı Bazlı Analiz Dağılımı',
      userAnalysisSubtitle: 'Tenant içindeki kullanıcıların analiz sayıları',
      subtitle: 'CV analiz istatistikleri ve performans metrikleri',
      totalAnalyses: 'Toplam Analiz',
      suitableCandidates: 'Uygun Adaylar',
      avgScore: 'Ortalama Puan',
      todayAnalyses: 'Bugün',
      weekAnalyses: 'Bu Hafta',
      monthAnalyses: 'Bu Ay',
      turnoverRisk: 'Turnover Riski Dağılımı',
      low: 'Düşük',
      medium: 'Orta',
      high: 'Yüksek',
      scoreDistribution: 'Puan Dağılımı',
      positionAnalysis: 'Pozisyon Analizi',
      position: 'Pozisyon',
      candidates: 'Aday',
      suitableRate: 'Uygunluk Oranı',
      noData: 'Henüz veri yok',
      commonInsights: 'Ortak Özellikler ve İçgörüler',
      topTags: 'En Çok Tekrarlanan Etiketler',
      experienceDistribution: 'Çağrı Merkezi Deneyim Dağılımı',
      hasExperience: 'Deneyimli',
      noExperience: 'Deneyimsiz',
      commonCareerSuggestions: 'Sık Verilen Kariyer Önerileri',
      insightsSummary: 'Aday Profili Özeti',
      labelDistribution: 'Aday Etiket Dağılımı',
      platformDistribution: 'Platform Dağılımı',
      kariyernet: 'Kariyer.net',
      secretcv: 'SecretCV',
      other: 'Diğer',
      filterAll: 'Tüm Platformlar',
      filterKariyernet: 'Kariyer.net',
      filterSecretcv: 'SecretCV',
      mulakatOlumlu: 'Mülakat Olumlu',
      mulakatOlumsuz: 'Mülakat Olumsuz',
      onboarding: 'Onboarding',
      randevu: 'Randevu',
      unlabeled: 'Etiketlenmemiş',
    },
    en: {
      title: 'Analytics Dashboard',
      userAnalysisDistribution: 'User Analysis Distribution',
      userAnalysisSubtitle: 'Analysis counts per user in tenant',
      subtitle: 'CV analysis statistics and performance metrics',
      totalAnalyses: 'Total Analyses',
      suitableCandidates: 'Suitable Candidates',
      avgScore: 'Average Score',
      todayAnalyses: 'Today',
      weekAnalyses: 'This Week',
      monthAnalyses: 'This Month',
      turnoverRisk: 'Turnover Risk Distribution',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      scoreDistribution: 'Score Distribution',
      positionAnalysis: 'Position Analysis',
      position: 'Position',
      candidates: 'Candidates',
      suitableRate: 'Suitable Rate',
      noData: 'No data yet',
      commonInsights: 'Common Characteristics and Insights',
      topTags: 'Most Frequent Tags',
      experienceDistribution: 'Call Center Experience Distribution',
      hasExperience: 'Experienced',
      noExperience: 'No Experience',
      commonCareerSuggestions: 'Common Career Suggestions',
      insightsSummary: 'Candidate Profile Summary',
      labelDistribution: 'Candidate Label Distribution',
      platformDistribution: 'Platform Distribution',
      kariyernet: 'Kariyer.net',
      secretcv: 'SecretCV',
      other: 'Other',
      filterAll: 'All Platforms',
      filterKariyernet: 'Kariyer.net',
      filterSecretcv: 'SecretCV',
      mulakatOlumlu: 'Positive Interview',
      mulakatOlumsuz: 'Negative Interview',
      onboarding: 'Onboarding',
      randevu: 'Appointment',
      unlabeled: 'Unlabeled',
    },
  };

  const t = translations[language];

  useEffect(() => {
    if (userProfile) {
      fetchAnalytics();
    }
  }, [userProfile, platformFilter]);

  useEffect(() => {
    if (!userProfile) return;
    const interval = setInterval(fetchAnalytics, 30000);
    return () => clearInterval(interval);
  }, [userProfile, platformFilter]);

  async function fetchAnalytics() {
    try {
      if (!user?.email || !userProfile) {
        setLoading(false);
        return;
      }

      // Fetch all data with pagination to avoid 1000 record limit
      let allResults: any[] = [];
      let start = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        let query = supabase
          .from('candidate_analysis_results')
          .select('*')
          .order('created_at', { ascending: false })
          .range(start, start + pageSize - 1);

        if (userProfile.role === 'admin' || userProfile.role === 'superadmin') {
          query = query.eq('tenant_id', userProfile.tenant_id);
        } else {
          query = query.eq('user_email', user.email.toLowerCase());
        }

        const { data, error } = await query;

        if (error) {
          console.error('Error fetching analytics:', error);
          break;
        }

        if (!data || data.length === 0) {
          hasMore = false;
          break;
        }

        allResults = [...allResults, ...data];

        // If we got less than pageSize, we've reached the end
        if (data.length < pageSize) {
          hasMore = false;
        } else {
          start += pageSize;
        }
      }

      if (allResults.length === 0) {
        setLoading(false);
        return;
      }

      // Apply platform filter if not 'all'
      if (platformFilter !== 'all') {
        const getCVPlatform = (cvLink: string): 'kariyer.net' | 'secretcv' | 'other' => {
          if (cvLink.toLowerCase().includes('kariyer.net')) return 'kariyer.net';
          if (cvLink.toLowerCase().includes('secretcv')) return 'secretcv';
          return 'other';
        };

        const results = allResults.filter(r => getCVPlatform(r.cv_link) === platformFilter);

        if (results.length === 0) {
          setLoading(false);
          return;
        }

        processResults(results, allResults);
      } else {
        processResults(allResults, allResults);
      }
    } catch (error) {
      console.error('Error fetching analytics:', error);
      setLoading(false);
    }
  }

  function processResults(results: any[], allResults: any[]) {
    try {

      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      const getCVPlatform = (cvLink: string): 'kariyer.net' | 'secretcv' | 'other' => {
        if (cvLink.toLowerCase().includes('kariyer.net')) return 'kariyer.net';
        if (cvLink.toLowerCase().includes('secretcv')) return 'secretcv';
        return 'other';
      };

      // Use allResults for platform counts (not filtered by platform)
      const kariyernetCount = allResults.filter(r => getCVPlatform(r.cv_link) === 'kariyer.net').length;
      const secretcvCount = allResults.filter(r => getCVPlatform(r.cv_link) === 'secretcv').length;
      const otherCount = allResults.filter(r => getCVPlatform(r.cv_link) === 'other').length;

      const suitable = results.filter(r => r.statu === 'Uygun').length;
      const notSuitable = results.filter(r => r.statu === 'Uygun Değil').length;
      const avgScore = results.reduce((sum, r) => sum + r.puan, 0) / results.length;
      const todayCount = results.filter(r => new Date(r.created_at) >= today).length;
      const weekCount = results.filter(r => new Date(r.created_at) >= weekAgo).length;
      const monthCount = results.filter(r => new Date(r.created_at) >= monthAgo).length;

      setStats({
        total: results.length,
        suitable,
        notSuitable,
        avgScore: Math.round(avgScore * 10) / 10,
        todayCount,
        weekCount,
        monthCount,
        kariyernetCount,
        secretcvCount,
        otherCount,
      });

      const lowTurnover = results.filter(r => r.turnover_olasiligi?.toLowerCase() === 'düşük' || r.turnover_olasiligi?.toLowerCase() === 'low').length;
      const mediumTurnover = results.filter(r => r.turnover_olasiligi?.toLowerCase() === 'orta' || r.turnover_olasiligi?.toLowerCase() === 'medium').length;
      const highTurnover = results.filter(r => r.turnover_olasiligi?.toLowerCase() === 'yüksek' || r.turnover_olasiligi?.toLowerCase() === 'high').length;

      setTurnoverStats({
        low: lowTurnover,
        medium: mediumTurnover,
        high: highTurnover,
      });

      const scoreRanges = [
        { range: '0-3', min: 0, max: 3 },
        { range: '4-6', min: 4, max: 6 },
        { range: '7-8', min: 7, max: 8 },
        { range: '9-10', min: 9, max: 10 },
      ];

      const distribution = scoreRanges.map(range => {
        const count = results.filter(r => r.puan >= range.min && r.puan <= range.max).length;
        return {
          range: range.range,
          count,
          percentage: Math.round((count / results.length) * 100),
        };
      });

      setScoreDistribution(distribution);

      const positionMap = new Map<string, { count: number; totalScore: number; suitable: number }>();
      results.forEach(r => {
        const pos = r.aranan_pozisyon;
        if (!positionMap.has(pos)) {
          positionMap.set(pos, { count: 0, totalScore: 0, suitable: 0 });
        }
        const data = positionMap.get(pos)!;
        data.count++;
        data.totalScore += r.puan;
        if (r.statu === 'Uygun') data.suitable++;
      });

      const positions = Array.from(positionMap.entries())
        .map(([position, data]) => ({
          position,
          count: data.count,
          avgScore: Math.round((data.totalScore / data.count) * 10) / 10,
          suitableRate: Math.round((data.suitable / data.count) * 100),
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      setPositionStats(positions);

      const tagMap = new Map<string, number>();
      results.forEach(r => {
        if (r.etiket) {
          const tags = r.etiket.split(',').map(t => t.trim()).filter(t => t);
          tags.forEach(tag => {
            tagMap.set(tag, (tagMap.get(tag) || 0) + 1);
          });
        }
      });

      const topTags = Array.from(tagMap.entries())
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      const noExperienceCount = results.filter(r => {
        const exp = r.cagri_merkezi_deneyimi;
        if (!exp) return true;
        const expLower = exp.toLowerCase().trim();
        return expLower === 'bilinmiyor' || expLower === 'unknown' || expLower === '';
      }).length;

      const hasExperienceCount = results.length - noExperienceCount;

      const careerMap = new Map<string, number>();
      results.forEach(r => {
        if (r.kariyer_onerisi) {
          const suggestion = r.kariyer_onerisi.trim();
          if (suggestion.length > 10) {
            careerMap.set(suggestion, (careerMap.get(suggestion) || 0) + 1);
          }
        }
      });

      const commonCareerSuggestions = Array.from(careerMap.entries())
        .map(([suggestion, count]) => ({ suggestion, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      setCommonInsights({
        topTags,
        experienceStats: {
          hasExperience: hasExperienceCount,
          noExperience: noExperienceCount
        },
        commonCareerSuggestions,
        topComments: []
      });

      // Calculate label statistics
      const labelCounts = {
        mulakat_olumlu: results.filter(r => r.label === 'mulakat_olumlu').length,
        mulakat_olumsuz: results.filter(r => r.label === 'mulakat_olumsuz').length,
        onboarding: results.filter(r => r.label === 'onboarding').length,
        randevu: results.filter(r => r.label === 'randevu').length,
        unlabeled: results.filter(r => !r.label).length,
      };

      setLabelStats(labelCounts);

      // Calculate call center experience statistics from tags
      setCallCenterStats({
        hasExperience: hasExperienceCount,
        noExperience: noExperienceCount
      });

      // Calculate user-based statistics (only for admin/superadmin)
      if (userProfile?.role === 'admin' || userProfile?.role === 'superadmin') {
        const userMap = new Map<string, { count: number; suitable: number; notSuitable: number }>();

        results.forEach(r => {
          const email = r.user_email || 'Unknown';
          const existing = userMap.get(email) || { count: 0, suitable: 0, notSuitable: 0 };
          existing.count++;
          if (r.statu === 'Uygun') existing.suitable++;
          if (r.statu === 'Uygun Değil') existing.notSuitable++;
          userMap.set(email, existing);
        });

        const userStatsArray = Array.from(userMap.entries())
          .map(([userEmail, stats]) => ({
            userEmail,
            count: stats.count,
            suitable: stats.suitable,
            notSuitable: stats.notSuitable
          }))
          .sort((a, b) => b.count - a.count);

        setUserStats(userStatsArray);
      } else {
        setUserStats([]);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error processing results:', error);
      setLoading(false);
    }
  }

  const maxScoreCount = stats.total > 0 ? Math.max(...scoreDistribution.map(s => s.count), 1) : 1;

  return (
    <div className="space-y-4 max-w-[100vw]">
      {/* Platform Filters */}
      {!loading && stats.total > 0 && (
        <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
          <div className="flex items-center gap-3 mb-4">
            <BarChart3 className="w-5 h-5 text-cyan-600" />
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
              {language === 'tr' ? 'Platform Filtresi' : 'Platform Filter'}
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setPlatformFilter('all')}
              className={`px-4 py-2 rounded-lg font-medium transition-all text-sm ${
                platformFilter === 'all'
                  ? 'bg-cyan-600 text-white shadow-md hover:bg-cyan-700'
                  : 'bg-cyan-50 text-cyan-700 hover:bg-cyan-100 border border-cyan-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {t.filterAll}
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  platformFilter === 'all' ? 'bg-cyan-500' : 'bg-cyan-200 text-cyan-800'
                }`}>
                  {stats.total}
                </span>
              </span>
            </button>
            <button
              onClick={() => setPlatformFilter('kariyer.net')}
              className={`px-4 py-2 rounded-lg font-medium transition-all text-sm ${
                platformFilter === 'kariyer.net'
                  ? 'bg-orange-600 text-white shadow-md hover:bg-orange-700'
                  : 'bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {t.filterKariyernet}
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  platformFilter === 'kariyer.net' ? 'bg-orange-500' : 'bg-orange-200 text-orange-800'
                }`}>
                  {stats.kariyernetCount}
                </span>
              </span>
            </button>
            <button
              onClick={() => setPlatformFilter('secretcv')}
              className={`px-4 py-2 rounded-lg font-medium transition-all text-sm ${
                platformFilter === 'secretcv'
                  ? 'bg-purple-600 text-white shadow-md hover:bg-purple-700'
                  : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {t.filterSecretcv}
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  platformFilter === 'secretcv' ? 'bg-purple-500' : 'bg-purple-200 text-purple-800'
                }`}>
                  {stats.secretcvCount}
                </span>
              </span>
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard
              icon={<Users className="w-8 h-8" />}
              title={t.totalAnalyses}
              value={stats.total}
              gradient="from-blue-500 to-blue-600"
              trend={stats.total > 0 ? `+${stats.weekCount} ${t.weekAnalyses.toLowerCase()}` : undefined}
              onClick={() => navigate('/analysis-results')}
              clickable
              isEmpty={stats.total === 0}
            />
            <StatCard
              icon={<CheckCircle className="w-8 h-8" />}
              title={t.suitableCandidates}
              value={stats.suitable}
              gradient="from-green-500 to-green-600"
              subtitle={stats.total > 0 ? `${Math.round((stats.suitable / stats.total) * 100)}%` : '0%'}
              onClick={() => navigate('/suitable-candidates')}
              clickable
              isEmpty={stats.total === 0}
            />
            <StatCard
              icon={<Award className="w-8 h-8" />}
              title={t.avgScore}
              value={stats.total > 0 ? `${stats.avgScore}/10` : '-'}
              gradient="from-amber-500 to-amber-600"
              trend={stats.total > 0 ? (stats.avgScore >= 7 ? 'Yüksek' : stats.avgScore >= 4 ? 'Orta' : 'Düşük') : undefined}
              isEmpty={stats.total === 0}
            />
            <StatCard
              icon={<TrendingUp className="w-8 h-8" />}
              title={t.todayAnalyses}
              value={stats.todayCount}
              gradient="from-purple-500 to-purple-600"
              trend={stats.total > 0 ? `${stats.weekCount} ${t.weekAnalyses.toLowerCase()}` : undefined}
              isEmpty={stats.total === 0}
            />
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Platform Distribution - Vertical Bar Chart */}
            <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-600" />
                {t.platformDistribution}
              </h3>
              {stats.total === 0 ? (
                <div className="flex items-center justify-center h-48 text-gray-400">
                  <p className="text-sm">{t.noData}</p>
                </div>
              ) : (
                <VerticalBarChart
                  data={[
                    { label: t.kariyernet, value: stats.kariyernetCount, color: 'bg-orange-500' },
                    { label: t.secretcv, value: stats.secretcvCount, color: 'bg-purple-500' },
                    ...(stats.otherCount > 0 ? [{ label: t.other, value: stats.otherCount, color: 'bg-gray-500' }] : [])
                  ]}
                  total={stats.total}
                />
              )}
            </div>

            {/* Turnover Risk - Pie Chart */}
            <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-blue-600" />
                {t.turnoverRisk}
              </h3>
              {stats.total === 0 ? (
                <div className="flex items-center justify-center h-48 text-gray-400">
                  <p className="text-sm">{t.noData}</p>
                </div>
              ) : (
                <PieChartComponent
                  data={[
                    { label: t.low, value: turnoverStats.low, color: '#10b981' },
                    { label: t.medium, value: turnoverStats.medium, color: '#eab308' },
                    { label: t.high, value: turnoverStats.high, color: '#ef4444' }
                  ]}
                  total={stats.total}
                />
              )}
            </div>

            {/* Score Distribution - Line Chart */}
            <div className="bg-white rounded-xl shadow-lg p-4 border border-gray-200">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-purple-600" />
                {t.scoreDistribution}
              </h3>
              {stats.total === 0 ? (
                <div className="flex items-center justify-center h-48 text-gray-400">
                  <p className="text-sm">{t.noData}</p>
                </div>
              ) : (
                <ScoreLineChart scoreDistribution={scoreDistribution} />
              )}
            </div>

            {/* Call Center Experience Distribution */}
            <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-green-600" />
                {t.experienceDistribution}
              </h3>
              {stats.total === 0 ? (
                <div className="flex items-center justify-center h-48 text-gray-400">
                  <p className="text-sm">{t.noData}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-green-800">{t.hasExperience}</span>
                      <span className="text-lg font-bold text-green-900">{callCenterStats.hasExperience}</span>
                    </div>
                    <div className="w-full bg-green-200 rounded-full h-2">
                      <div
                        className="h-full bg-green-600 rounded-full transition-all duration-500"
                        style={{ width: `${stats.total > 0 ? (callCenterStats.hasExperience / stats.total) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-700">{t.noExperience}</span>
                      <span className="text-lg font-bold text-gray-900">{callCenterStats.noExperience}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="h-full bg-gray-500 rounded-full transition-all duration-500"
                        style={{ width: `${stats.total > 0 ? (callCenterStats.noExperience / stats.total) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Position Analysis - Card Grid */}
            <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-green-600" />
                {t.positionAnalysis}
              </h3>
              {stats.total === 0 || positionStats.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-gray-400">
                  <p className="text-sm">{t.noData}</p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {positionStats.map((pos, idx) => (
                    <div key={pos.position} className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-xl p-5 hover:shadow-lg transition-all duration-300">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <h4 className="font-bold text-slate-900 text-lg mb-1">{pos.position}</h4>
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-blue-600" />
                            <span className="text-sm text-slate-600 font-medium">{pos.count} {t.candidates}</span>
                          </div>
                        </div>
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                          idx % 3 === 0 ? 'bg-blue-500' : idx % 3 === 1 ? 'bg-green-500' : 'bg-amber-500'
                        } text-white font-bold shadow-md`}>
                          #{idx + 1}
                        </div>
                      </div>
                      <div className="space-y-3">
                        <div className="bg-white rounded-lg p-3 border border-slate-200">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-600">{t.avgScore}</span>
                            <div className={`px-3 py-1 rounded-lg font-bold text-sm ${
                              pos.avgScore >= 7 ? 'bg-green-100 text-green-700' :
                              pos.avgScore >= 4 ? 'bg-yellow-100 text-yellow-700' :
                              'bg-red-100 text-red-700'
                            }`}>
                              {pos.avgScore}/10
                            </div>
                          </div>
                        </div>
                        <div className="bg-white rounded-lg p-3 border border-slate-200">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-medium text-slate-600">{t.suitableRate}</span>
                            <span className="font-bold text-green-600 text-sm">{pos.suitableRate}%</span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-green-400 to-green-600 rounded-full transition-all duration-700 ease-out"
                              style={{ width: `${pos.suitableRate}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Label Distribution - Stacked Bar Chart */}
            <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Tag className="w-4 h-4 text-purple-600" />
                {t.labelDistribution}
              </h3>
              {stats.total === 0 ? (
                <div className="flex items-center justify-center h-32 text-gray-400">
                  <p className="text-sm">{t.noData}</p>
                </div>
              ) : (
                <StackedBarChart labelStats={labelStats} total={stats.total} translations={t} />
              )}
            </div>

            {/* User Analysis Distribution - Only visible for admin/superadmin */}
            {(userProfile?.role === 'admin' || userProfile?.role === 'superadmin') && userStats.length > 0 && (
              <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
                <h3 className="text-xl font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-600" />
                  {t.userAnalysisDistribution}
                </h3>
                <p className="text-sm text-slate-600 mb-6">{t.userAnalysisSubtitle}</p>
                <div className="space-y-4 max-h-[500px] overflow-y-auto">
                  {userStats.map((userStat, idx) => {
                    const maxCount = Math.max(...userStats.map(u => u.count), 1);
                    const percentage = (userStat.count / maxCount) * 100;
                    const suitableRate = userStat.count > 0
                      ? Math.round((userStat.suitable / userStat.count) * 100)
                      : 0;

                    return (
                      <div key={userStat.userEmail} className="bg-gradient-to-r from-slate-50 to-white p-4 rounded-xl border border-slate-200 hover:shadow-md transition-shadow">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                              idx % 4 === 0 ? 'bg-indigo-100 text-indigo-600' :
                              idx % 4 === 1 ? 'bg-blue-100 text-blue-600' :
                              idx % 4 === 2 ? 'bg-cyan-100 text-cyan-600' :
                              'bg-purple-100 text-purple-600'
                            } font-bold text-sm`}>
                              {userStat.userEmail.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900 text-sm">{userStat.userEmail}</p>
                              <p className="text-xs text-slate-500">{language === 'tr' ? 'Toplam Analiz' : 'Total Analysis'}: {userStat.count}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-bold text-slate-900">{userStat.count}</div>
                            <div className="text-xs text-slate-500">{language === 'tr' ? 'analiz' : 'analyses'}</div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                            <div
                              className={`h-full ${
                                idx % 4 === 0 ? 'bg-gradient-to-r from-indigo-400 to-indigo-600' :
                                idx % 4 === 1 ? 'bg-gradient-to-r from-blue-400 to-blue-600' :
                                idx % 4 === 2 ? 'bg-gradient-to-r from-cyan-400 to-cyan-600' :
                                'bg-gradient-to-r from-purple-400 to-purple-600'
                              } rounded-full transition-all duration-700 ease-out`}
                              style={{ width: `${percentage}%` }}
                            />
                          </div>

                          <div className="grid grid-cols-3 gap-2 mt-3">
                            <div className="bg-green-50 rounded-lg p-2 text-center border border-green-200">
                              <div className="text-green-700 font-bold text-lg">{userStat.suitable}</div>
                              <div className="text-green-600 text-xs">{language === 'tr' ? 'Uygun' : 'Suitable'}</div>
                            </div>
                            <div className="bg-red-50 rounded-lg p-2 text-center border border-red-200">
                              <div className="text-red-700 font-bold text-lg">{userStat.notSuitable}</div>
                              <div className="text-red-600 text-xs">{language === 'tr' ? 'Uygun Değil' : 'Not Suitable'}</div>
                            </div>
                            <div className="bg-blue-50 rounded-lg p-2 text-center border border-blue-200">
                              <div className="text-blue-700 font-bold text-lg">{suitableRate}%</div>
                              <div className="text-blue-600 text-xs">{language === 'tr' ? 'Başarı' : 'Success'}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Top Tags - Common Insights */}
            <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-blue-600" />
                {t.topTags}
              </h3>
              {stats.total === 0 || commonInsights.topTags.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-gray-400">
                  <p className="text-sm">{t.noData}</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {commonInsights.topTags.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-slate-50 p-3 rounded-lg hover:bg-slate-100 transition-colors">
                      <span className="text-sm font-medium text-slate-700">{item.tag}</span>
                      <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">{item.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Common Career Suggestions */}
            <div className="bg-white shadow-lg border border-gray-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <TrendingUpIcon className="w-4 h-4 text-amber-600" />
                {t.commonCareerSuggestions}
              </h3>
              {stats.total === 0 || commonInsights.commonCareerSuggestions.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-gray-400">
                  <p className="text-sm">{t.noData}</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[400px] overflow-y-auto">
                  {commonInsights.commonCareerSuggestions.map((item, idx) => (
                    <div key={idx} className="bg-amber-50 p-4 rounded-lg border border-amber-200">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm text-amber-900 flex-1">{item.suggestion}</p>
                        <span className="px-3 py-1 bg-amber-200 text-amber-800 rounded-full text-xs font-semibold whitespace-nowrap">{item.count}x</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

interface StatCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  gradient: string;
  subtitle?: string;
  trend?: string;
  onClick?: () => void;
  clickable?: boolean;
  isEmpty?: boolean;
}

function StatCard({ icon, title, value, gradient, subtitle, trend, onClick, clickable, isEmpty }: StatCardProps) {
  return (
    <div
      className={`bg-white shadow-lg border border-slate-200 rounded-xl p-4 hover:shadow-xl transition-all duration-300 ${
        clickable ? 'cursor-pointer hover:scale-[1.02] hover:border-sky-300' : ''
      } ${isEmpty ? 'opacity-60' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-4">
        <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-md`}>
          {icon}
        </div>
      </div>
      <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
      <div className="flex items-baseline gap-2">
        <p className="text-3xl font-bold text-slate-900">{value}</p>
        {subtitle && <span className="text-lg text-gray-500">{subtitle}</span>}
      </div>
      {trend && (
        <p className="text-xs text-gray-500 mt-2">{trend}</p>
      )}
      {clickable && !isEmpty && (
        <div className="mt-3 text-xs text-green-600 font-semibold">
          Detayları görüntüle →
        </div>
      )}
    </div>
  );
}

interface TurnoverBarProps {
  label: string;
  count: number;
  total: number;
  color: string;
}

function TurnoverBar({ label, count, total, color }: TurnoverBarProps) {
  const percentage = total > 0 ? Math.round((count / total) * 100) : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="text-slate-700">{count} ({percentage}%)</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
        <div
          className={`h-full ${color} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

interface VerticalBarChartProps {
  data: Array<{ label: string; value: number; color: string }>;
  total: number;
}

function VerticalBarChart({ data, total }: VerticalBarChartProps) {
  const maxValue = Math.max(...data.map(d => d.value), 1);
  const maxBarHeight = 140;
  const minBarHeight = 30;

  return (
    <div className="flex items-end justify-around gap-4 px-2" style={{ height: '200px' }}>
      {data.map((item, idx) => {
        const ratio = item.value / maxValue;
        const calculatedHeight = ratio * maxBarHeight;
        const barHeight = item.value > 0 ? Math.max(calculatedHeight, minBarHeight) : 0;
        const percentage = Math.round((item.value / total) * 100);

        return (
          <div key={idx} className="flex-1 flex flex-col items-center gap-2">
            <div className="w-full flex flex-col items-center justify-end" style={{ height: `${maxBarHeight + 30}px` }}>
              <div className="text-sm font-bold text-slate-700 mb-1">
                {item.value}
              </div>
              <div
                className={`w-full ${item.color} rounded-t-lg transition-all duration-700 ease-out relative group shadow-lg`}
                style={{
                  height: `${barHeight}px`
                }}
              >
                <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 text-white text-xs py-1 px-2 rounded whitespace-nowrap z-10 shadow-lg">
                  {percentage}%
                </div>
              </div>
            </div>
            <div className="text-xs font-medium text-slate-600 text-center w-full truncate px-1">
              {item.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface PieChartComponentProps {
  data: Array<{ label: string; value: number; color: string }>;
  total: number;
}

function PieChartComponent({ data, total }: PieChartComponentProps) {
  let currentAngle = -90;

  const slices = data.map(item => {
    const percentage = item.value / total;
    const angle = percentage * 360;
    const slice = {
      ...item,
      percentage: Math.round(percentage * 100),
      startAngle: currentAngle,
      endAngle: currentAngle + angle
    };
    currentAngle += angle;
    return slice;
  });

  const createArcPath = (startAngle: number, endAngle: number) => {
    const start = polarToCartesian(100, 100, 80, endAngle);
    const end = polarToCartesian(100, 100, 80, startAngle);
    const largeArc = endAngle - startAngle <= 180 ? 0 : 1;
    return `M 100 100 L ${start.x} ${start.y} A 80 80 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
  };

  const polarToCartesian = (centerX: number, centerY: number, radius: number, angle: number) => {
    const angleInRadians = (angle * Math.PI) / 180;
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians)
    };
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <svg width="200" height="200" viewBox="0 0 200 200" className="drop-shadow-md">
        {slices.map((slice, idx) => (
          <g key={idx}>
            <path
              d={createArcPath(slice.startAngle, slice.endAngle)}
              fill={slice.color}
              className="transition-all duration-300 hover:opacity-80 cursor-pointer"
              style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}
            />
          </g>
        ))}
        <circle cx="100" cy="100" r="45" fill="white" />
        <text x="100" y="95" textAnchor="middle" className="text-2xl font-bold fill-slate-800">
          {total}
        </text>
        <text x="100" y="110" textAnchor="middle" className="text-xs fill-slate-600">
          Toplam
        </text>
      </svg>

      <div className="grid grid-cols-1 gap-2 w-full">
        {slices.filter(s => s.value > 0).map((slice, idx) => (
          <div key={idx} className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: slice.color }}
              />
              <span className="text-sm font-medium text-slate-700">{slice.label}</span>
            </div>
            <div className="text-sm">
              <span className="font-bold text-slate-800">{slice.value}</span>
              <span className="text-slate-600 ml-1">({slice.percentage}%)</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface LabelDonutChartProps {
  labelStats: LabelStats;
  total: number;
  translations: any;
}

function LabelDonutChart({ labelStats, total, translations }: LabelDonutChartProps) {
  const data = [
    {
      label: translations.mulakatOlumlu,
      value: labelStats.mulakat_olumlu,
      color: '#7987FF',
    },
    {
      label: translations.mulakatOlumsuz,
      value: labelStats.mulakat_olumsuz,
      color: '#FFA5CB',
    },
    {
      label: translations.onboarding,
      value: labelStats.onboarding,
      color: '#E697FF',
    },
    {
      label: translations.randevu,
      value: labelStats.randevu,
      color: '#A155B9',
    },
    {
      label: translations.unlabeled,
      value: labelStats.unlabeled,
      color: '#F765A3',
    },
  ].filter(item => item.value > 0);

  let cumulativePercent = 0;
  const radius = 45;
  const centerX = 75;
  const centerY = 75;
  const strokeWidth = 22;

  const createArc = (startPercent: number, endPercent: number) => {
    const startAngle = (startPercent * 360 - 90) * (Math.PI / 180);
    const endAngle = (endPercent * 360 - 90) * (Math.PI / 180);

    const x1 = centerX + radius * Math.cos(startAngle);
    const y1 = centerY + radius * Math.sin(startAngle);
    const x2 = centerX + radius * Math.cos(endAngle);
    const y2 = centerY + radius * Math.sin(endAngle);

    const largeArc = endPercent - startPercent > 0.5 ? 1 : 0;

    return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;
  };

  const getMidAngle = (startPercent: number, endPercent: number) => {
    const midPercent = (startPercent + endPercent) / 2;
    return (midPercent * 360 - 90) * (Math.PI / 180);
  };

  return (
    <div className="flex items-center gap-6">
      <div className="relative flex-shrink-0">
        <svg width="150" height="150" viewBox="0 0 150 150" className="transform -rotate-90">
          {data.map((item, index) => {
            const percentage = item.value / total;
            const startPercent = cumulativePercent;
            const endPercent = cumulativePercent + percentage;
            const midAngle = getMidAngle(startPercent, endPercent);

            const labelX = centerX + (radius + strokeWidth / 2 - 8) * Math.cos(midAngle);
            const labelY = centerY + (radius + strokeWidth / 2 - 8) * Math.sin(midAngle);

            cumulativePercent = endPercent;

            return (
              <g key={index}>
                <path
                  d={createArc(startPercent, endPercent)}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="butt"
                  className="transition-all duration-500"
                />
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="transform rotate-90 origin-center"
                  style={{
                    fontSize: '10px',
                    fontWeight: '500',
                    fill: 'white',
                    fontFamily: 'Inter, Helvetica',
                  }}
                >
                  {Math.round(percentage * 100)}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-col gap-1.5">
        {data.map((item, index) => {
          const percentage = Math.round((item.value / total) * 100);

          return (
            <div key={index} className="flex items-center gap-2">
              <div
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-xs font-medium text-slate-700">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ScoreLineChartProps {
  scoreDistribution: ScoreDistribution[];
}

function ScoreLineChart({ scoreDistribution }: ScoreLineChartProps) {
  const chartHeight = 200;
  const chartWidth = 600;
  const padding = { top: 20, right: 20, bottom: 50, left: 40 };
  const innerWidth = chartWidth - padding.left - padding.right;
  const innerHeight = chartHeight - padding.top - padding.bottom;

  const maxCount = Math.max(...scoreDistribution.map(d => d.count), 1);

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mai', 'Jun'];

  const points = scoreDistribution.map((item, idx) => {
    const x = padding.left + (idx / (scoreDistribution.length - 1)) * innerWidth;
    const y = padding.top + innerHeight - (item.count / maxCount) * innerHeight;
    return { x, y, count: item.count, range: item.range };
  });

  const lineColors = [
    { stroke: '#3b82f6', label: '0-3' },
    { stroke: '#ef4444', label: '4-6' },
    { stroke: '#22c55e', label: '7-8' },
    { stroke: '#f59e0b', label: '9-10' },
  ];

  const createSmoothPath = (points: { x: number; y: number }[]) => {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

    let path = `M ${points[0].x} ${points[0].y}`;

    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cpx = (prev.x + curr.x) / 2;
      path += ` Q ${cpx} ${prev.y}, ${cpx} ${(prev.y + curr.y) / 2}`;
      path += ` Q ${cpx} ${curr.y}, ${curr.x} ${curr.y}`;
    }

    return path;
  };

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto">
        <defs>
          {lineColors.map((color, idx) => (
            <linearGradient key={idx} id={`gradient-score-${idx}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color.stroke} stopOpacity="0.1" />
              <stop offset="100%" stopColor={color.stroke} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        <g>
          {[0, 1, 2, 3, 4].map((i) => {
            const y = padding.top + (i * innerHeight) / 4;
            return (
              <line
                key={i}
                x1={padding.left}
                y1={y}
                x2={chartWidth - padding.right}
                y2={y}
                stroke="#e5e7eb"
                strokeWidth="1"
              />
            );
          })}
        </g>

        {lineColors.map((color, lineIdx) => {
          const linePoints = points.map((p, idx) => ({
            x: p.x,
            y: p.y - lineIdx * 5,
          }));

          return (
            <g key={lineIdx}>
              <path
                d={createSmoothPath(linePoints)}
                fill="none"
                stroke={color.stroke}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {linePoints.map((point, idx) => (
                <circle
                  key={idx}
                  cx={point.x}
                  cy={point.y}
                  r="4"
                  fill="white"
                  stroke={color.stroke}
                  strokeWidth="2.5"
                />
              ))}
            </g>
          );
        })}

        <g>
          {months.map((month, idx) => {
            const x = padding.left + (idx / (months.length - 1)) * innerWidth;
            return (
              <text
                key={idx}
                x={x}
                y={chartHeight - 25}
                textAnchor="middle"
                fontSize="12"
                fill="#6b7280"
                fontWeight="500"
              >
                {month}
              </text>
            );
          })}
        </g>
      </svg>

      <div className="mt-6 flex flex-wrap gap-4 justify-center">
        {scoreDistribution.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: lineColors[idx % lineColors.length].stroke }}
            />
            <span className="text-sm font-medium text-slate-700">
              {item.range}: {item.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface StackedBarChartProps {
  labelStats: LabelStats;
  total: number;
  translations: any;
}

function StackedBarChart({ labelStats, total, translations }: StackedBarChartProps) {
  const data = [
    {
      label: translations.mulakatOlumlu,
      value: labelStats.mulakat_olumlu,
      color: '#10b981',
      bgColor: 'bg-green-500',
      icon: UserCheck,
    },
    {
      label: translations.mulakatOlumsuz,
      value: labelStats.mulakat_olumsuz,
      color: '#ef4444',
      bgColor: 'bg-red-500',
      icon: UserX,
    },
    {
      label: translations.onboarding,
      value: labelStats.onboarding,
      color: '#3b82f6',
      bgColor: 'bg-blue-500',
      icon: Users,
    },
    {
      label: translations.randevu,
      value: labelStats.randevu,
      color: '#a855f7',
      bgColor: 'bg-purple-500',
      icon: CalendarCheck,
    },
    {
      label: translations.unlabeled,
      value: labelStats.unlabeled,
      color: '#6b7280',
      bgColor: 'bg-gray-500',
      icon: AlertCircle,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Total Count Display */}
      <div className="flex items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl p-4 border border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-slate-700 rounded-xl flex items-center justify-center">
            <Tag className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="text-sm text-slate-600 font-medium">{translations.totalAnalyses || 'Toplam Analiz'}</div>
            <div className="text-2xl font-bold text-slate-900">{total}</div>
          </div>
        </div>
      </div>

      {/* Stacked Bar */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 h-12 rounded-xl overflow-hidden shadow-lg border border-slate-200">
          {data.filter(item => item.value > 0).map((item, idx) => {
            const percentage = (item.value / total) * 100;
            return (
              <div
                key={idx}
                className={`${item.bgColor} h-full flex items-center justify-center text-white font-bold text-sm transition-all duration-700 hover:brightness-110 cursor-pointer relative group`}
                style={{ width: `${percentage}%` }}
              >
                {percentage > 8 && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    {item.value}
                  </span>
                )}
                <div className="absolute -top-12 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white text-xs py-2 px-3 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl z-10">
                  <div className="font-semibold">{item.label}</div>
                  <div className="text-center">{item.value} ({Math.round(percentage)}%)</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend with Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mt-6">
          {data.map((item, idx) => {
            const Icon = item.icon;
            const percentage = total > 0 ? Math.round((item.value / total) * 100) : 0;

            return (
              <div
                key={idx}
                className="bg-white border-2 border-slate-200 rounded-xl p-4 hover:border-slate-400 hover:shadow-lg transition-all duration-300"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-8 h-8 rounded-lg ${item.bgColor} flex items-center justify-center flex-shrink-0`}>
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                </div>
                <div className="text-xs font-medium text-slate-600 mb-1 truncate">{item.label}</div>
                <div className="flex items-baseline gap-2">
                  <div className="text-2xl font-bold text-slate-900">{item.value}</div>
                  <div className="text-sm font-semibold text-slate-500">{percentage}%</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
