import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Trophy, Medal, Crown, Star, Loader2, TrendingUp,
  Award, Zap, Target,
  Gift, X, Check, Heart, Lightbulb,
  Shield, Rocket, ThumbsUp, Gem
} from 'lucide-react';

interface LeaderboardStats {
  user_id: string;
  user_email: string | null;
  user_full_name: string | null;
  session_count: number;
  total_duration: number;
  avg_score: number;
  total_messages: number;
}

interface Reward {
  id: string;
  user_id: string;
  awarded_by: string;
  reward_type: string;
  reward_name: string;
  reward_icon: string;
  description: string;
  points: number;
  created_at: string;
}

interface LeaderboardEntry {
  userId: string;
  name: string;
  sessions: number;
  totalDuration: number;
  avgScore: number;
  totalMessages: number;
  points: number;
  rewardPoints: number;
  rewards: Reward[];
}

const REWARD_PRESETS = [
  { type: 'performance', icon: 'trophy', name_tr: 'En Iyi Performans', name_en: 'Best Performance', points: 500, color: 'from-amber-400 to-yellow-500', iconColor: 'text-amber-500', bgColor: 'bg-amber-50' },
  { type: 'improvement', icon: 'trending-up', name_tr: 'En Cok Gelisen', name_en: 'Most Improved', points: 400, color: 'from-emerald-400 to-teal-500', iconColor: 'text-emerald-500', bgColor: 'bg-emerald-50' },
  { type: 'consistency', icon: 'shield', name_tr: 'Istikrar Odulu', name_en: 'Consistency Award', points: 350, color: 'from-sky-400 to-blue-500', iconColor: 'text-sky-500', bgColor: 'bg-sky-50' },
  { type: 'teamwork', icon: 'heart', name_tr: 'Takim Oyuncusu', name_en: 'Team Player', points: 300, color: 'from-rose-400 to-pink-500', iconColor: 'text-rose-500', bgColor: 'bg-rose-50' },
  { type: 'leadership', icon: 'crown', name_tr: 'Liderlik Odulu', name_en: 'Leadership Award', points: 450, color: 'from-orange-400 to-red-500', iconColor: 'text-orange-500', bgColor: 'bg-orange-50' },
  { type: 'innovation', icon: 'lightbulb', name_tr: 'Yenilikci Yaklasim', name_en: 'Innovation Award', points: 350, color: 'from-cyan-400 to-sky-500', iconColor: 'text-cyan-500', bgColor: 'bg-cyan-50' },
  { type: 'milestone', icon: 'rocket', name_tr: 'Kilometre Tasi', name_en: 'Milestone Achievement', points: 500, color: 'from-violet-400 to-purple-500', iconColor: 'text-violet-500', bgColor: 'bg-violet-50' },
  { type: 'empathy', icon: 'thumbs-up', name_tr: 'Empati Sampiyonu', name_en: 'Empathy Champion', points: 300, color: 'from-teal-400 to-emerald-500', iconColor: 'text-teal-500', bgColor: 'bg-teal-50' },
  { type: 'quality', icon: 'gem', name_tr: 'Kalite Yildizi', name_en: 'Quality Star', points: 400, color: 'from-blue-400 to-indigo-500', iconColor: 'text-blue-500', bgColor: 'bg-blue-50' },
];

const getRewardIcon = (iconName: string, className: string) => {
  const icons: Record<string, JSX.Element> = {
    'trophy': <Trophy className={className} />,
    'trending-up': <TrendingUp className={className} />,
    'shield': <Shield className={className} />,
    'heart': <Heart className={className} />,
    'crown': <Crown className={className} />,
    'lightbulb': <Lightbulb className={className} />,
    'rocket': <Rocket className={className} />,
    'thumbs-up': <ThumbsUp className={className} />,
    'gem': <Gem className={className} />,
    'star': <Star className={className} />,
    'gift': <Gift className={className} />,
  };
  return icons[iconName] || <Award className={className} />;
};

export default function Leaderboard() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [leaderStats, setLeaderStats] = useState<LeaderboardStats[]>([]);
  const [allUsers, setAllUsers] = useState<{ id: string; email: string; full_name: string | null }[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [loading, setLoading] = useState(true);

  const [showRewardModal, setShowRewardModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<number | null>(null);
  const [customRewardName, setCustomRewardName] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [customPoints, setCustomPoints] = useState(300);
  const [rewardSaving, setRewardSaving] = useState(false);

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const promises: Promise<any>[] = [
        supabase.rpc('get_tenant_leaderboard', { p_tenant_id: userProfile.tenant_id }),
        supabase
          .from('user_rewards')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false }),
      ];
      if (isAdmin) {
        promises.push(
          supabase
            .from('user_profiles')
            .select('id, email, full_name')
            .eq('tenant_id', userProfile.tenant_id)
        );
      }
      const results = await Promise.all(promises);
      const stats = results[0].data || [];
      setLeaderStats(stats);
      setRewards(results[1].data || []);
      if (isAdmin && results[2]) {
        setAllUsers(results[2].data || []);
      } else {
        setAllUsers(stats.map((s: LeaderboardStats) => ({
          id: s.user_id,
          email: s.user_email || '',
          full_name: s.user_full_name,
        })));
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const leaderboard: LeaderboardEntry[] = useMemo(() => {
    return leaderStats
      .map(stat => {
        const userRewards = rewards.filter(r => r.user_id === stat.user_id);
        const rewardPoints = userRewards.reduce((sum, r) => sum + r.points, 0);
        const points = (stat.session_count * 100) + (stat.avg_score * 5) + (stat.total_messages * 2) + rewardPoints;

        return {
          userId: stat.user_id,
          name: stat.user_full_name || stat.user_email || '-',
          sessions: stat.session_count,
          totalDuration: stat.total_duration,
          avgScore: stat.avg_score,
          totalMessages: stat.total_messages,
          points,
          rewardPoints,
          rewards: userRewards,
        };
      })
      .sort((a, b) => b.points - a.points);
  }, [leaderStats, rewards]);

  const currentUserRank = useMemo(() => {
    return leaderboard.findIndex(e => e.userId === user?.id) + 1;
  }, [leaderboard, user?.id]);

  const currentUserEntry = useMemo(() => {
    return leaderboard.find(e => e.userId === user?.id);
  }, [leaderboard, user?.id]);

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

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-amber-500" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-slate-400" />;
    if (rank === 3) return <Medal className="w-5 h-5 text-orange-400" />;
    return <span className="text-sm font-bold text-slate-400">#{rank}</span>;
  };

  const handleAwardReward = async () => {
    if (!selectedUserId || !userProfile?.tenant_id || !user?.id) return;
    setRewardSaving(true);
    try {
      const preset = selectedPreset !== null ? REWARD_PRESETS[selectedPreset] : null;
      const rewardName = preset ? (tr ? preset.name_tr : preset.name_en) : customRewardName;
      const { error } = await supabase.from('user_rewards').insert({
        tenant_id: userProfile.tenant_id,
        user_id: selectedUserId,
        awarded_by: user.id,
        reward_type: preset?.type || 'custom',
        reward_name: rewardName,
        reward_icon: preset?.icon || 'star',
        description: customDescription,
        points: preset ? preset.points : customPoints,
      });
      if (!error) {
        setShowRewardModal(false);
        resetRewardForm();
        fetchData();
      }
    } catch {
      // silent
    } finally {
      setRewardSaving(false);
    }
  };

  const handleDeleteReward = async (rewardId: string) => {
    const { error } = await supabase.from('user_rewards').delete().eq('id', rewardId);
    if (!error) fetchData();
  };

  const resetRewardForm = () => {
    setSelectedUserId('');
    setSelectedPreset(null);
    setCustomRewardName('');
    setCustomDescription('');
    setCustomPoints(300);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Veriler yukleniyor...' : 'Loading data...'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Liderlik Tablosu' : 'Leaderboard'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr ? 'Performansa dayali siralama, puanlama ve odul sistemi' : 'Performance-based ranking, scoring and rewards system'}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowRewardModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl text-sm font-semibold shadow-sm hover:shadow-md transition-all hover:scale-[1.02]"
          >
            <Gift className="w-4 h-4" />
            {tr ? 'Odul Ver' : 'Give Award'}
          </button>
        )}
      </div>

      {currentUserEntry && (
        <div className="bg-gradient-to-r from-sky-500 via-cyan-500 to-teal-500 rounded-2xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                <Trophy className="w-8 h-8 text-white" />
              </div>
              <div>
                <p className="text-white/70 text-sm font-medium">{tr ? 'Siralamaniz' : 'Your Rank'}</p>
                <p className="text-3xl font-bold">#{currentUserRank}</p>
                <p className="text-white/80 text-sm">{currentUserEntry.name}</p>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-6">
              <div className="text-center">
                <p className="text-2xl font-bold">{currentUserEntry.points}</p>
                <p className="text-white/70 text-xs">{tr ? 'Puan' : 'Points'}</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">{currentUserEntry.sessions}</p>
                <p className="text-white/70 text-xs">{tr ? 'Oturum' : 'Sessions'}</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">{currentUserEntry.avgScore || '-'}</p>
                <p className="text-white/70 text-xs">{tr ? 'Ort. Puan' : 'Avg Score'}</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1">
                  <Gift className="w-5 h-5 text-amber-300" />
                  <p className="text-2xl font-bold">{currentUserEntry.rewards.length}</p>
                </div>
                <p className="text-white/70 text-xs">{tr ? 'Odul' : 'Awards'}</p>
              </div>
            </div>
          </div>
          {currentUserEntry.rewards.length > 0 && (
            <div className="mt-4 pt-4 border-t border-white/20">
              <div className="flex flex-wrap gap-2">
                {currentUserEntry.rewards.map(r => {
                  const preset = REWARD_PRESETS.find(p => p.type === r.reward_type);
                  return (
                    <div key={r.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 backdrop-blur-sm rounded-lg" title={r.description || r.reward_name}>
                      {getRewardIcon(r.reward_icon, 'w-3.5 h-3.5 text-amber-300')}
                      <span className="text-xs font-medium text-white">{r.reward_name}</span>
                      <span className="text-[10px] text-white/60">+{r.points}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {leaderboard.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {leaderboard.slice(0, 3).map((entry, i) => (
            <div
              key={entry.userId}
              className={`relative rounded-2xl border p-6 shadow-sm transition-all hover:shadow-md ${
                i === 0
                  ? 'bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 border-amber-200'
                  : i === 1
                  ? 'bg-gradient-to-br from-slate-50 to-slate-100 border-slate-300'
                  : 'bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200'
              }`}
            >
              <div className="absolute top-4 right-4">
                {i === 0 && <Crown className="w-8 h-8 text-amber-500" />}
                {i === 1 && <Medal className="w-7 h-7 text-slate-400" />}
                {i === 2 && <Medal className="w-7 h-7 text-orange-400" />}
              </div>
              <div className="flex items-center gap-3 mb-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg ${
                  i === 0 ? 'bg-amber-500' : i === 1 ? 'bg-slate-400' : 'bg-orange-400'
                }`}>
                  {i + 1}
                </div>
                <div>
                  <p className="font-bold text-slate-900 truncate max-w-[180px]">{entry.name}</p>
                  <p className="text-xs text-slate-500">{entry.points} {tr ? 'puan' : 'points'}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="bg-white/60 rounded-lg px-3 py-2">
                  <p className="text-lg font-bold text-slate-900">{entry.sessions}</p>
                  <p className="text-[10px] text-slate-500">{tr ? 'Oturum' : 'Sessions'}</p>
                </div>
                <div className="bg-white/60 rounded-lg px-3 py-2">
                  <p className="text-lg font-bold text-slate-900">{entry.avgScore || '-'}</p>
                  <p className="text-[10px] text-slate-500">{tr ? 'Ort. Puan' : 'Avg Score'}</p>
                </div>
                <div className="bg-white/60 rounded-lg px-3 py-2">
                  <p className="text-lg font-bold text-slate-900">{formatDuration(entry.totalDuration)}</p>
                  <p className="text-[10px] text-slate-500">{tr ? 'Toplam Sure' : 'Duration'}</p>
                </div>
                <div className="bg-white/60 rounded-lg px-3 py-2">
                  <p className="text-lg font-bold text-slate-900">{entry.totalMessages}</p>
                  <p className="text-[10px] text-slate-500">{tr ? 'Mesaj' : 'Messages'}</p>
                </div>
              </div>
              {entry.rewards.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-200/50">
                  {entry.rewards.slice(0, 3).map(r => (
                    <div key={r.id} className="inline-flex items-center gap-1 px-2 py-1 bg-white/80 rounded-md border border-slate-200/50" title={r.description || r.reward_name}>
                      {getRewardIcon(r.reward_icon, 'w-3 h-3 text-amber-500')}
                      <span className="text-[10px] font-medium text-slate-700 truncate max-w-[80px]">{r.reward_name}</span>
                    </div>
                  ))}
                  {entry.rewards.length > 3 && (
                    <span className="text-[10px] text-slate-400 self-center">+{entry.rewards.length - 3}</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 bg-sky-100 rounded-xl flex items-center justify-center">
            <Trophy className="w-5 h-5 text-sky-600" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{tr ? 'Tam Siralama' : 'Full Rankings'}</h3>
            <p className="text-[11px] text-slate-400">{leaderboard.length} {tr ? 'katilimci' : 'participants'}</p>
          </div>
        </div>

        {leaderboard.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-700 mb-1">
              {tr ? 'Henuz veri yok' : 'No data yet'}
            </h3>
            <p className="text-sm text-slate-400">
              {tr ? 'Tamamlanan oturumlar burada gorunecek' : 'Completed sessions will appear here'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50">
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500 w-12">#</th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Kullanici' : 'User'}</th>
                  <th className="text-center px-3 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Puan' : 'Points'}</th>
                  <th className="text-center px-3 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Oturum' : 'Sessions'}</th>
                  <th className="text-center px-3 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Skor' : 'Score'}</th>
                  <th className="text-center px-3 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Sure' : 'Duration'}</th>
                  <th className="text-left px-3 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500">{tr ? 'Oduller' : 'Awards'}</th>
                  {isAdmin && (
                    <th className="text-center px-3 py-3 text-[10px] uppercase tracking-wider font-semibold text-slate-500 w-16"></th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaderboard.map((entry, i) => {
                  const rank = i + 1;
                  const isCurrentUser = entry.userId === user?.id;
                  return (
                    <tr
                      key={entry.userId}
                      className={`${isCurrentUser ? 'bg-sky-50' : 'hover:bg-slate-50'} transition-colors`}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-center">
                          {getRankIcon(rank)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0 ${
                            rank <= 3 ? (rank === 1 ? 'bg-amber-500' : rank === 2 ? 'bg-slate-400' : 'bg-orange-400') : 'bg-slate-300'
                          }`}>
                            {entry.name.charAt(0).toUpperCase()}
                          </div>
                          <span className={`text-sm truncate ${isCurrentUser ? 'font-bold text-sky-700' : 'font-medium text-slate-700'}`}>
                            {entry.name}
                            {isCurrentUser && <span className="text-[10px] ml-1 text-sky-500">({tr ? 'siz' : 'you'})</span>}
                          </span>
                        </div>
                      </td>
                      <td className="text-center px-3 py-3.5">
                        <div className="inline-flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-100 text-sky-700 rounded-lg text-sm font-bold">
                            <Zap className="w-3 h-3" />
                            {entry.points}
                          </span>
                          {entry.rewardPoints > 0 && (
                            <span className="text-[9px] text-amber-500 font-medium mt-0.5">+{entry.rewardPoints} {tr ? 'odul' : 'awards'}</span>
                          )}
                        </div>
                      </td>
                      <td className="text-center px-3 py-3.5 text-sm font-semibold text-slate-700">{entry.sessions}</td>
                      <td className="text-center px-3 py-3.5 text-sm font-semibold text-slate-700">{entry.avgScore || '-'}</td>
                      <td className="text-center px-3 py-3.5 text-sm font-mono text-slate-600">{formatDuration(entry.totalDuration)}</td>
                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {entry.rewards.slice(0, 3).map(r => (
                            <div key={r.id} className="group relative inline-flex items-center gap-1 px-2 py-1 bg-amber-50 border border-amber-200 rounded-md" title={`${r.reward_name}: ${r.description || ''} (+${r.points})`}>
                              {getRewardIcon(r.reward_icon, 'w-3 h-3 text-amber-500')}
                              <span className="text-[10px] font-medium text-amber-700 max-w-[60px] truncate">{r.reward_name}</span>
                              {isAdmin && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDeleteReward(r.id); }}
                                  className="hidden group-hover:flex w-3.5 h-3.5 bg-red-500 text-white rounded-full items-center justify-center flex-shrink-0"
                                >
                                  <X className="w-2 h-2" />
                                </button>
                              )}
                            </div>
                          ))}
                          {entry.rewards.length > 3 && (
                            <span className="text-[10px] text-slate-400 self-center">+{entry.rewards.length - 3}</span>
                          )}
                        </div>
                      </td>
                      {isAdmin && (
                        <td className="text-center px-3 py-3.5">
                          <button
                            onClick={() => { setSelectedUserId(entry.userId); setShowRewardModal(true); }}
                            className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center hover:bg-amber-100 transition-colors mx-auto"
                            title={tr ? 'Odul ver' : 'Give award'}
                          >
                            <Gift className="w-4 h-4 text-amber-600" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Star className="w-4 h-4 text-amber-500" />
          {tr ? 'Puan Hesaplama' : 'How Points Are Calculated'}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-50 rounded-xl p-4 text-center">
            <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center mx-auto mb-2">
              <Target className="w-5 h-5 text-sky-600" />
            </div>
            <p className="text-lg font-bold text-slate-900">+100</p>
            <p className="text-xs text-slate-500">{tr ? 'Oturum basina' : 'Per session'}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4 text-center">
            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center mx-auto mb-2">
              <Award className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-lg font-bold text-slate-900">x5</p>
            <p className="text-xs text-slate-500">{tr ? 'Ort. skor carpani' : 'Avg score multiplier'}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4 text-center">
            <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center mx-auto mb-2">
              <TrendingUp className="w-5 h-5 text-amber-600" />
            </div>
            <p className="text-lg font-bold text-slate-900">+2</p>
            <p className="text-xs text-slate-500">{tr ? 'Mesaj basina' : 'Per message'}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4 text-center">
            <div className="w-10 h-10 bg-rose-100 rounded-xl flex items-center justify-center mx-auto mb-2">
              <Gift className="w-5 h-5 text-rose-600" />
            </div>
            <p className="text-lg font-bold text-slate-900">+bonus</p>
            <p className="text-xs text-slate-500">{tr ? 'Odul puanlari' : 'Award points'}</p>
          </div>
        </div>
      </div>

      {showRewardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => { setShowRewardModal(false); resetRewardForm(); }} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center">
                  <Gift className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{tr ? 'Odul Ver' : 'Give Award'}</h3>
                  <p className="text-xs text-slate-400">{tr ? 'Temsilciye odul atayin' : 'Assign an award to a user'}</p>
                </div>
              </div>
              <button onClick={() => { setShowRewardModal(false); resetRewardForm(); }} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  {tr ? 'Temsilci Secin' : 'Select User'}
                </label>
                <select
                  value={selectedUserId}
                  onChange={e => setSelectedUserId(e.target.value)}
                  className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                >
                  <option value="">{tr ? 'Temsilci secin...' : 'Choose user...'}</option>
                  {allUsers.map(u => (
                    <option key={u.id} value={u.id}>{u.full_name || u.email}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-3">
                  {tr ? 'Odul Tipi Secin' : 'Choose Award Type'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {REWARD_PRESETS.map((preset, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedPreset(selectedPreset === idx ? null : idx)}
                      className={`relative p-3 rounded-xl border-2 transition-all text-left ${
                        selectedPreset === idx
                          ? 'border-amber-400 bg-amber-50 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {selectedPreset === idx && (
                        <div className="absolute top-1.5 right-1.5 w-4 h-4 bg-amber-500 rounded-full flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 text-white" />
                        </div>
                      )}
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 bg-gradient-to-br ${preset.color}`}>
                        {getRewardIcon(preset.icon, 'w-4 h-4 text-white')}
                      </div>
                      <p className="text-xs font-semibold text-slate-800 leading-tight">{tr ? preset.name_tr : preset.name_en}</p>
                      <p className="text-[10px] text-amber-600 font-bold mt-1">+{preset.points} {tr ? 'puan' : 'pts'}</p>
                    </button>
                  ))}
                </div>
              </div>

              {selectedPreset === null && (
                <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">{tr ? 'Ozel Odul' : 'Custom Award'}</p>
                  <input
                    type="text"
                    value={customRewardName}
                    onChange={e => setCustomRewardName(e.target.value)}
                    placeholder={tr ? 'Odul adi...' : 'Award name...'}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                  />
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">{tr ? 'Puan' : 'Points'}</label>
                    <input
                      type="number"
                      value={customPoints}
                      onChange={e => setCustomPoints(Number(e.target.value))}
                      min={0}
                      max={1000}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  {tr ? 'Aciklama (Opsiyonel)' : 'Description (Optional)'}
                </label>
                <textarea
                  value={customDescription}
                  onChange={e => setCustomDescription(e.target.value)}
                  rows={2}
                  placeholder={tr ? 'Odul sebebini yazin...' : 'Write the reason for this award...'}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm resize-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
              </div>

              <button
                onClick={handleAwardReward}
                disabled={!selectedUserId || rewardSaving || (selectedPreset === null && !customRewardName)}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-semibold shadow-sm hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {rewardSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Gift className="w-4 h-4" />
                )}
                {tr ? 'Odulu Ver' : 'Give Award'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
