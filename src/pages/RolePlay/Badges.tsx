import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Award, Trophy, Star, Shield, Flame, Zap, Target, Crown,
  Loader2, Plus, X, Check, Trash2, Gift, Medal, Rocket,
  Heart, TrendingUp, Gem, Clock, Users, ChevronDown
} from 'lucide-react';

interface Badge {
  id: string;
  tenant_id: string;
  name: string;
  name_tr: string | null;
  description: string;
  description_tr: string | null;
  icon: string;
  color: string;
  category: string;
  criteria_type: string;
  criteria_value: number;
  points: number;
  is_active: boolean;
  created_at: string;
}

interface UserBadge {
  id: string;
  user_id: string;
  badge_id: string;
  awarded_at: string;
  awarded_by: string | null;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

const BADGE_ICONS: Record<string, JSX.Element> = {
  award: <Award className="w-5 h-5" />,
  trophy: <Trophy className="w-5 h-5" />,
  star: <Star className="w-5 h-5" />,
  shield: <Shield className="w-5 h-5" />,
  flame: <Flame className="w-5 h-5" />,
  zap: <Zap className="w-5 h-5" />,
  target: <Target className="w-5 h-5" />,
  crown: <Crown className="w-5 h-5" />,
  medal: <Medal className="w-5 h-5" />,
  rocket: <Rocket className="w-5 h-5" />,
  heart: <Heart className="w-5 h-5" />,
  gem: <Gem className="w-5 h-5" />,
};

const BADGE_COLORS = [
  'from-amber-400 to-yellow-500',
  'from-sky-400 to-blue-500',
  'from-emerald-400 to-teal-500',
  'from-rose-400 to-pink-500',
  'from-orange-400 to-red-500',
  'from-cyan-400 to-sky-500',
  'from-teal-400 to-emerald-500',
  'from-blue-400 to-sky-600',
];

const CATEGORIES = ['performance', 'streak', 'milestone', 'skill', 'special'] as const;
const CRITERIA_TYPES = ['sessions_count', 'avg_score', 'streak', 'manual'] as const;

export default function Badges() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [badges, setBadges] = useState<Badge[]>([]);
  const [userBadges, setUserBadges] = useState<UserBadge[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAwardModal, setShowAwardModal] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'mine'>('all');

  const [form, setForm] = useState({
    name: '', name_tr: '', description: '', description_tr: '',
    icon: 'award', color: BADGE_COLORS[0], category: 'performance' as string,
    criteria_type: 'manual' as string, criteria_value: 0, points: 100,
  });

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [badgesRes, ubRes, usersRes] = await Promise.all([
        supabase.from('roleplay_badges').select('*').eq('tenant_id', userProfile.tenant_id).order('created_at', { ascending: false }),
        supabase.from('roleplay_user_badges').select('*').eq('tenant_id', userProfile.tenant_id),
        supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id),
      ]);
      setBadges(badgesRes.data || []);
      setUserBadges(ubRes.data || []);
      setAllUsers(usersRes.data || []);
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const getUserName = (id: string) => {
    const u = allUsers.find(x => x.id === id);
    return u?.full_name || u?.email || '-';
  };

  const myBadges = useMemo(() => {
    return userBadges.filter(ub => ub.user_id === user?.id);
  }, [userBadges, user?.id]);

  const badgeHolders = useMemo(() => {
    const map = new Map<string, string[]>();
    userBadges.forEach(ub => {
      if (!map.has(ub.badge_id)) map.set(ub.badge_id, []);
      map.get(ub.badge_id)!.push(ub.user_id);
    });
    return map;
  }, [userBadges]);

  const handleCreate = async () => {
    if (!userProfile?.tenant_id || !form.name) return;
    setSaving(true);
    try {
      await supabase.from('roleplay_badges').insert({
        tenant_id: userProfile.tenant_id,
        ...form,
      });
      setShowCreateModal(false);
      setForm({ name: '', name_tr: '', description: '', description_tr: '', icon: 'award', color: BADGE_COLORS[0], category: 'performance', criteria_type: 'manual', criteria_value: 0, points: 100 });
      fetchData();
    } catch { /* silent */ } finally { setSaving(false); }
  };

  const handleAward = async () => {
    if (!selectedBadge || !selectedUserId || !userProfile?.tenant_id) return;
    setSaving(true);
    try {
      await supabase.from('roleplay_user_badges').insert({
        tenant_id: userProfile.tenant_id,
        user_id: selectedUserId,
        badge_id: selectedBadge.id,
        awarded_by: user?.id,
      });
      setShowAwardModal(false);
      setSelectedUserId('');
      setSelectedBadge(null);
      fetchData();
    } catch { /* silent */ } finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(tr ? 'Bu rozeti silmek istediginize emin misiniz?' : 'Delete this badge?')) return;
    await supabase.from('roleplay_badges').delete().eq('id', id);
    fetchData();
  };

  const handleRevoke = async (userBadgeId: string) => {
    await supabase.from('roleplay_user_badges').delete().eq('id', userBadgeId);
    fetchData();
  };

  const categoryLabels: Record<string, { tr: string; en: string }> = {
    performance: { tr: 'Performans', en: 'Performance' },
    streak: { tr: 'Seri', en: 'Streak' },
    milestone: { tr: 'Kilometre Tasi', en: 'Milestone' },
    skill: { tr: 'Beceri', en: 'Skill' },
    special: { tr: 'Ozel', en: 'Special' },
  };

  const criteriaLabels: Record<string, { tr: string; en: string }> = {
    sessions_count: { tr: 'Oturum Sayisi', en: 'Sessions Count' },
    avg_score: { tr: 'Ortalama Skor', en: 'Avg Score' },
    streak: { tr: 'Ardisik Basari', en: 'Streak' },
    manual: { tr: 'Manuel', en: 'Manual' },
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-amber-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  const displayBadges = activeTab === 'mine'
    ? badges.filter(b => myBadges.some(mb => mb.badge_id === b.id))
    : badges.filter(b => b.is_active);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Rozetler & Basarimlar' : 'Badges & Achievements'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr ? 'Performans rozetleri kazanin ve koleksiyonunuzu buyutun' : 'Earn performance badges and grow your collection'}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl text-sm font-semibold shadow-sm hover:shadow-md transition-all"
          >
            <Plus className="w-4 h-4" />
            {tr ? 'Rozet Olustur' : 'Create Badge'}
          </button>
        )}
      </div>

      {/* My Badge Summary */}
      <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <Award className="w-8 h-8 text-white" />
            </div>
            <div>
              <p className="text-white/70 text-sm font-medium">{tr ? 'Rozet Koleksiyonum' : 'My Badge Collection'}</p>
              <p className="text-3xl font-bold">{myBadges.length} / {badges.filter(b => b.is_active).length}</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <p className="text-2xl font-bold">{myBadges.reduce((sum, mb) => sum + (badges.find(b => b.id === mb.badge_id)?.points || 0), 0)}</p>
              <p className="text-white/70 text-xs">{tr ? 'Toplam Puan' : 'Total Points'}</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold">{new Set(myBadges.map(mb => badges.find(b => b.id === mb.badge_id)?.category)).size}</p>
              <p className="text-white/70 text-xs">{tr ? 'Kategori' : 'Categories'}</p>
            </div>
          </div>
        </div>
        {myBadges.length > 0 && (
          <div className="mt-4 pt-4 border-t border-white/20 flex flex-wrap gap-2">
            {myBadges.map(mb => {
              const badge = badges.find(b => b.id === mb.badge_id);
              if (!badge) return null;
              return (
                <div key={mb.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 backdrop-blur-sm rounded-lg">
                  <span className="text-white">{BADGE_ICONS[badge.icon] || <Award className="w-3.5 h-3.5" />}</span>
                  <span className="text-xs font-medium text-white">{tr ? (badge.name_tr || badge.name) : badge.name}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-slate-200 pb-0.5">
        {[
          { key: 'all' as const, label: tr ? 'Tum Rozetler' : 'All Badges', icon: Award },
          { key: 'mine' as const, label: tr ? 'Kazandiklarim' : 'My Badges', icon: Star },
        ].map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-[2.5px] ${
              activeTab === tab.key ? 'text-amber-600 border-amber-600' : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}>
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {displayBadges.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-16 text-center">
          <Award className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700 mb-1">{tr ? 'Henuz rozet yok' : 'No badges yet'}</h3>
          <p className="text-sm text-slate-400">{tr ? 'Rozetler admin tarafindan olusturulur' : 'Badges are created by admins'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayBadges.map(badge => {
            const earned = myBadges.some(mb => mb.badge_id === badge.id);
            const holders = badgeHolders.get(badge.id) || [];
            return (
              <div key={badge.id} className={`bg-white rounded-2xl border shadow-sm hover:shadow-md transition-all overflow-hidden ${earned ? 'border-amber-200 ring-1 ring-amber-100' : 'border-slate-200'}`}>
                <div className={`h-2 bg-gradient-to-r ${badge.color}`} />
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${badge.color} flex items-center justify-center text-white shadow-sm`}>
                      {BADGE_ICONS[badge.icon] || <Award className="w-6 h-6" />}
                    </div>
                    <div className="flex items-center gap-2">
                      {earned && (
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full flex items-center gap-1">
                          <Check className="w-3 h-3" /> {tr ? 'Kazanildi' : 'Earned'}
                        </span>
                      )}
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                        +{badge.points} {tr ? 'puan' : 'pts'}
                      </span>
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mb-1">{tr ? (badge.name_tr || badge.name) : badge.name}</h3>
                  <p className="text-xs text-slate-500 mb-3 line-clamp-2">{tr ? (badge.description_tr || badge.description) : badge.description}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {holders.length} {tr ? 'kisi kazandi' : 'earned'}
                    </span>
                    <span className="capitalize">{categoryLabels[badge.category]?.[tr ? 'tr' : 'en'] || badge.category}</span>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100">
                      <button onClick={() => { setSelectedBadge(badge); setShowAwardModal(true); }}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-xl text-xs font-medium transition-colors">
                        <Gift className="w-3.5 h-3.5" /> {tr ? 'Ata' : 'Award'}
                      </button>
                      <button onClick={() => handleDelete(badge.id)}
                        className="p-2 hover:bg-red-50 rounded-xl transition-colors">
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Badge Holders - Admin View */}
      {isAdmin && userBadges.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-600" />
            {tr ? 'Son Rozet Atamalari' : 'Recent Badge Awards'}
          </h3>
          <div className="space-y-2">
            {userBadges.slice(0, 10).map(ub => {
              const badge = badges.find(b => b.id === ub.badge_id);
              if (!badge) return null;
              return (
                <div key={ub.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors group">
                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${badge.color} flex items-center justify-center text-white flex-shrink-0`}>
                    {BADGE_ICONS[badge.icon] || <Award className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-700 truncate">{getUserName(ub.user_id)}</p>
                    <p className="text-[11px] text-slate-400">{tr ? (badge.name_tr || badge.name) : badge.name}</p>
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(ub.awarded_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { month: 'short', day: 'numeric' })}</span>
                  <button onClick={() => handleRevoke(ub.id)} className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 rounded transition-all">
                    <X className="w-3 h-3 text-red-400" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Badge Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
              <h3 className="text-base font-bold text-slate-900">{tr ? 'Yeni Rozet' : 'New Badge'}</h3>
              <button onClick={() => setShowCreateModal(false)} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Ad (EN)' : 'Name (EN)'}</label>
                  <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Ad (TR)' : 'Name (TR)'}</label>
                  <input value={form.name_tr} onChange={e => setForm({ ...form, name_tr: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Aciklama' : 'Description'}</label>
                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:ring-2 focus:ring-amber-500 outline-none" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 block">{tr ? 'Ikon' : 'Icon'}</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(BADGE_ICONS).map(([key, icon]) => (
                    <button key={key} onClick={() => setForm({ ...form, icon: key })}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${form.icon === key ? 'bg-amber-100 text-amber-600 ring-2 ring-amber-400' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                      {icon}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 block">{tr ? 'Renk' : 'Color'}</label>
                <div className="flex flex-wrap gap-2">
                  {BADGE_COLORS.map(c => (
                    <button key={c} onClick={() => setForm({ ...form, color: c })}
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c} transition-all ${form.color === c ? 'ring-2 ring-offset-2 ring-amber-400 scale-110' : 'hover:scale-105'}`} />
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Kategori' : 'Category'}</label>
                  <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 outline-none">
                    {CATEGORIES.map(c => <option key={c} value={c}>{categoryLabels[c]?.[tr ? 'tr' : 'en'] || c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Puan' : 'Points'}</label>
                  <input type="number" value={form.points} onChange={e => setForm({ ...form, points: Number(e.target.value) })} min={0} max={1000} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 outline-none" />
                </div>
              </div>
              <button onClick={handleCreate} disabled={!form.name || saving}
                className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-semibold disabled:opacity-50 hover:shadow-md transition-all">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {tr ? 'Rozet Olustur' : 'Create Badge'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Award Badge Modal */}
      {showAwardModal && selectedBadge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${selectedBadge.color} flex items-center justify-center text-white`}>
                  {BADGE_ICONS[selectedBadge.icon] || <Award className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{tr ? 'Rozet Ata' : 'Award Badge'}</h3>
                  <p className="text-xs text-slate-400">{tr ? (selectedBadge.name_tr || selectedBadge.name) : selectedBadge.name}</p>
                </div>
              </div>
              <button onClick={() => { setShowAwardModal(false); setSelectedBadge(null); }} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <select value={selectedUserId} onChange={e => setSelectedUserId(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm mb-4 focus:ring-2 focus:ring-amber-500 outline-none">
              <option value="">{tr ? 'Kullanici secin...' : 'Select user...'}</option>
              {allUsers.filter(u => !(badgeHolders.get(selectedBadge.id) || []).includes(u.id)).map(u => (
                <option key={u.id} value={u.id}>{u.full_name || u.email}</option>
              ))}
            </select>
            <button onClick={handleAward} disabled={!selectedUserId || saving}
              className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-semibold disabled:opacity-50 hover:shadow-md transition-all">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
              {tr ? 'Rozeti Ata' : 'Award Badge'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
