import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Route, Loader2, Plus, X, Check, Pause, Play, Target,
  Calendar, Clock, ChevronRight, Bot, Trophy, AlertCircle,
  Trash2, Users, MapPin, CheckCircle2
} from 'lucide-react';

interface Milestone {
  title: string;
  description?: string;
  completed: boolean;
  target_score: number;
}

interface LearningPath {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  description: string;
  target_area: string;
  current_score: number;
  target_score: number;
  milestones: Milestone[];
  recommended_agent_ids: string[];
  status: 'active' | 'completed' | 'paused';
  deadline: string | null;
  created_at: string;
  updated_at: string;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
  persona_type: string;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

const TARGET_AREAS = [
  { key: 'empathy', tr: 'Empati', en: 'Empathy', color: 'bg-rose-100 text-rose-700' },
  { key: 'objection_handling', tr: 'Itiraz Yonetimi', en: 'Objection Handling', color: 'bg-amber-100 text-amber-700' },
  { key: 'closing', tr: 'Kapanis', en: 'Closing', color: 'bg-emerald-100 text-emerald-700' },
  { key: 'rapport', tr: 'Iliski Kurma', en: 'Rapport Building', color: 'bg-sky-100 text-sky-700' },
  { key: 'product_knowledge', tr: 'Urun Bilgisi', en: 'Product Knowledge', color: 'bg-teal-100 text-teal-700' },
  { key: 'communication', tr: 'Iletisim', en: 'Communication', color: 'bg-blue-100 text-blue-700' },
];

const STATUS_CONFIG = {
  active: { tr: 'Aktif', en: 'Active', bg: 'bg-emerald-100 text-emerald-700', icon: Play },
  completed: { tr: 'Tamamlandi', en: 'Completed', bg: 'bg-teal-100 text-teal-700', icon: Trophy },
  paused: { tr: 'Duraklatildi', en: 'Paused', bg: 'bg-slate-100 text-slate-500', icon: Pause },
};

export default function LearningPaths() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedPath, setSelectedPath] = useState<LearningPath | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'completed' | 'paused'>('all');

  const [form, setForm] = useState({
    title: '',
    description: '',
    target_area: 'empathy',
    target_score: 75,
    deadline: '',
    assign_user_id: '',
    milestones: [{ title: '', target_score: 50 }] as { title: string; target_score: number }[],
  });

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const pathQuery = isAdmin
        ? supabase.from('roleplay_learning_paths').select('*').eq('tenant_id', userProfile.tenant_id)
        : supabase.from('roleplay_learning_paths').select('*').eq('user_id', user?.id);
      const [pathsRes, agentsRes, usersRes] = await Promise.all([
        pathQuery.order('created_at', { ascending: false }),
        supabase.from('ai_agents').select('id, name, name_tr, persona_type').eq('tenant_id', userProfile.tenant_id),
        isAdmin
          ? supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id)
          : Promise.resolve({ data: [] }),
      ]);
      setPaths(pathsRes.data || []);
      setAgents(agentsRes.data || []);
      setAllUsers((usersRes.data as UserProfile[]) || []);
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const filteredPaths = useMemo(() => {
    if (filterStatus === 'all') return paths;
    return paths.filter(p => p.status === filterStatus);
  }, [paths, filterStatus]);

  const stats = useMemo(() => ({
    active: paths.filter(p => p.status === 'active').length,
    completed: paths.filter(p => p.status === 'completed').length,
    paused: paths.filter(p => p.status === 'paused').length,
  }), [paths]);

  const getAgentName = (id: string) => {
    const a = agents.find(x => x.id === id);
    if (!a) return id.slice(0, 8);
    return tr && a.name_tr ? a.name_tr : a.name;
  };

  const getUserName = (id: string) => {
    const u = allUsers.find(x => x.id === id);
    return u?.full_name || u?.email || '-';
  };

  const getAreaLabel = (key: string) => {
    const area = TARGET_AREAS.find(a => a.key === key);
    return area ? (tr ? area.tr : area.en) : key;
  };

  const getAreaStyle = (key: string) => {
    return TARGET_AREAS.find(a => a.key === key)?.color || 'bg-slate-100 text-slate-700';
  };

  const daysUntilDeadline = (deadline: string | null) => {
    if (!deadline) return null;
    const diff = Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const progressPercent = (current: number, target: number) => {
    if (target <= 0) return 0;
    return Math.min(100, Math.round((current / target) * 100));
  };

  const handleCreate = async () => {
    if (!userProfile?.tenant_id || !form.title.trim()) return;
    const validMilestones = form.milestones.filter(m => m.title.trim());
    if (validMilestones.length === 0) return;
    setSaving(true);
    try {
      const targetUserId = isAdmin && form.assign_user_id ? form.assign_user_id : user?.id;
      await supabase.from('roleplay_learning_paths').insert({
        tenant_id: userProfile.tenant_id,
        user_id: targetUserId,
        title: form.title,
        description: form.description,
        target_area: form.target_area,
        current_score: 0,
        target_score: form.target_score,
        milestones: validMilestones.map(m => ({ ...m, completed: false, description: '' })),
        recommended_agent_ids: [],
        status: 'active',
        deadline: form.deadline || null,
      });
      setShowCreateModal(false);
      resetForm();
      fetchData();
    } catch { /* silent */ } finally { setSaving(false); }
  };

  const resetForm = () => {
    setForm({ title: '', description: '', target_area: 'empathy', target_score: 75, deadline: '', assign_user_id: '', milestones: [{ title: '', target_score: 50 }] });
  };

  const handleToggleStatus = async (path: LearningPath) => {
    const newStatus = path.status === 'active' ? 'paused' : 'active';
    await supabase.from('roleplay_learning_paths').update({ status: newStatus }).eq('id', path.id);
    fetchData();
    if (selectedPath?.id === path.id) setSelectedPath({ ...path, status: newStatus });
  };

  const handleMarkComplete = async (path: LearningPath) => {
    await supabase.from('roleplay_learning_paths').update({ status: 'completed', current_score: path.target_score }).eq('id', path.id);
    fetchData();
    setSelectedPath(null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(tr ? 'Bu ogrenme yolunu silmek istediginize emin misiniz?' : 'Delete this learning path?')) return;
    await supabase.from('roleplay_learning_paths').delete().eq('id', id);
    if (selectedPath?.id === id) setSelectedPath(null);
    fetchData();
  };

  const addMilestone = () => {
    if (form.milestones.length >= 10) return;
    setForm(f => ({ ...f, milestones: [...f.milestones, { title: '', target_score: 50 }] }));
  };

  const removeMilestone = (idx: number) => {
    if (form.milestones.length <= 1) return;
    setForm(f => ({ ...f, milestones: f.milestones.filter((_, i) => i !== idx) }));
  };

  const updateMilestone = (idx: number, field: 'title' | 'target_score', value: string | number) => {
    setForm(f => ({
      ...f,
      milestones: f.milestones.map((m, i) => i === idx ? { ...m, [field]: value } : m),
    }));
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  // Detail view
  if (selectedPath) {
    const pct = progressPercent(selectedPath.current_score, selectedPath.target_score);
    const days = daysUntilDeadline(selectedPath.deadline);
    const statusCfg = STATUS_CONFIG[selectedPath.status];
    const StatusIcon = statusCfg.icon;
    const recommendedAgents = agents.filter(a => selectedPath.recommended_agent_ids?.includes(a.id));
    const canComplete = selectedPath.current_score >= selectedPath.target_score && selectedPath.status !== 'completed';

    return (
      <div className="space-y-6">
        <button onClick={() => setSelectedPath(null)} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 transition-colors">
          <ChevronRight className="w-4 h-4 rotate-180" />
          {tr ? 'Tum Yollar' : 'All Paths'}
        </button>

        {/* Header card */}
        <div className="bg-gradient-to-r from-emerald-500 to-teal-500 rounded-2xl p-6 text-white shadow-lg">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/20`}>
                  <StatusIcon className="w-3 h-3" />
                  {tr ? statusCfg.tr : statusCfg.en}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/20">
                  {getAreaLabel(selectedPath.target_area)}
                </span>
              </div>
              <h1 className="text-2xl font-bold mb-1">{selectedPath.title}</h1>
              <p className="text-emerald-100 text-sm">{selectedPath.description || (tr ? 'Aciklama yok' : 'No description')}</p>
              {isAdmin && (
                <p className="text-emerald-100 text-xs mt-2 flex items-center gap-1">
                  <Users className="w-3 h-3" /> {getUserName(selectedPath.user_id)}
                </p>
              )}
            </div>
            <div className="flex gap-2 ml-4">
              {selectedPath.status !== 'completed' && (
                <button onClick={() => handleToggleStatus(selectedPath)} className="p-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors" title={selectedPath.status === 'active' ? (tr ? 'Duraklat' : 'Pause') : (tr ? 'Devam Et' : 'Resume')}>
                  {selectedPath.status === 'active' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
              )}
              <button onClick={() => handleDelete(selectedPath.id)} className="p-2 bg-white/20 rounded-lg hover:bg-red-400/40 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-sm mb-1.5">
              <span>{tr ? 'Ilerleme' : 'Progress'}</span>
              <span className="font-semibold">{selectedPath.current_score} / {selectedPath.target_score} ({pct}%)</span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-3">
              <div className="bg-white rounded-full h-3 transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {/* Deadline */}
          {days !== null && (
            <div className="mt-3 flex items-center gap-1.5 text-sm text-emerald-100">
              <Calendar className="w-3.5 h-3.5" />
              {days > 0
                ? (tr ? `${days} gun kaldi` : `${days} days remaining`)
                : days === 0
                  ? (tr ? 'Son gun!' : 'Due today!')
                  : (tr ? `${Math.abs(days)} gun gecikme` : `${Math.abs(days)} days overdue`)}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Milestones timeline */}
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-5 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-500" />
              {tr ? 'Kilometre Taslari' : 'Milestones'}
            </h2>
            {(!selectedPath.milestones || selectedPath.milestones.length === 0) ? (
              <p className="text-slate-400 text-sm py-4">{tr ? 'Henuz kilometre tasi yok' : 'No milestones yet'}</p>
            ) : (
              <div className="relative">
                <div className="absolute left-4 top-2 bottom-2 w-0.5 bg-slate-200" />
                <div className="space-y-6">
                  {selectedPath.milestones.map((m, i) => {
                    const done = m.completed || selectedPath.current_score >= m.target_score;
                    return (
                      <div key={i} className="relative flex items-start gap-4 pl-1">
                        <div className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2 shrink-0 ${done ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-300 text-slate-400'}`}>
                          {done ? <Check className="w-4 h-4" /> : <span className="text-xs font-semibold">{i + 1}</span>}
                        </div>
                        <div className={`flex-1 pb-1 ${done ? '' : 'opacity-70'}`}>
                          <p className={`font-medium text-sm ${done ? 'text-emerald-700' : 'text-slate-700'}`}>{m.title}</p>
                          {m.description && <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>}
                          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                            <Target className="w-3 h-3" />
                            {tr ? `Hedef: ${m.target_score} puan` : `Target: ${m.target_score} pts`}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {canComplete && (
              <button onClick={() => handleMarkComplete(selectedPath)} className="mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl text-sm font-semibold shadow-sm hover:shadow-md transition-all">
                <Trophy className="w-4 h-4" />
                {tr ? 'Tamamlandi Olarak Isaretle' : 'Mark as Completed'}
              </button>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Recommended Agents */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <Bot className="w-4 h-4 text-emerald-500" />
                {tr ? 'Onerilen Agentlar' : 'Recommended Agents'}
              </h3>
              {recommendedAgents.length === 0 ? (
                <p className="text-slate-400 text-xs">{tr ? 'Henuz oneri yok' : 'No recommendations yet'}</p>
              ) : (
                <div className="space-y-2">
                  {recommendedAgents.map(a => (
                    <div key={a.id} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg">
                      <Bot className="w-4 h-4 text-teal-500" />
                      <div>
                        <p className="text-sm font-medium text-slate-700">{tr && a.name_tr ? a.name_tr : a.name}</p>
                        <p className="text-xs text-slate-400">{a.persona_type}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Details card */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">{tr ? 'Detaylar' : 'Details'}</h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">{tr ? 'Olusturulma' : 'Created'}</span>
                  <span className="text-slate-600">{new Date(selectedPath.created_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}</span>
                </div>
                {selectedPath.deadline && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">{tr ? 'Son Tarih' : 'Deadline'}</span>
                    <span className="text-slate-600">{new Date(selectedPath.deadline).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">{tr ? 'Hedef Alan' : 'Target Area'}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getAreaStyle(selectedPath.target_area)}`}>{getAreaLabel(selectedPath.target_area)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{tr ? 'Kilometre Tasi' : 'Milestones'}</span>
                  <span className="text-slate-600">
                    {selectedPath.milestones?.filter(m => m.completed || selectedPath.current_score >= m.target_score).length || 0}/{selectedPath.milestones?.length || 0}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main list view
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-500 to-teal-500 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Route className="w-7 h-7" />
              {tr ? 'Ogrenme Yollari' : 'Learning Paths'}
            </h1>
            <p className="text-emerald-100 mt-1 text-sm">
              {tr ? 'Yapilandirilmis ogrenme yolculuklariyla becerilerinizi gelistirin' : 'Develop your skills with structured learning journeys'}
            </p>
          </div>
          <button onClick={() => { resetForm(); setShowCreateModal(true); }} className="flex items-center gap-2 px-4 py-2.5 bg-white/20 hover:bg-white/30 text-white rounded-xl text-sm font-semibold transition-all">
            <Plus className="w-4 h-4" />
            {tr ? 'Yeni Yol' : 'New Path'}
          </button>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3 mt-5">
          {[
            { label: tr ? 'Aktif' : 'Active', value: stats.active, icon: Play },
            { label: tr ? 'Tamamlanan' : 'Completed', value: stats.completed, icon: Trophy },
            { label: tr ? 'Duraklatilan' : 'Paused', value: stats.paused, icon: Pause },
          ].map(s => (
            <div key={s.label} className="bg-white/10 rounded-xl p-3 text-center">
              <s.icon className="w-4 h-4 mx-auto mb-1 opacity-80" />
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-emerald-100">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        {(['all', 'active', 'completed', 'paused'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setFilterStatus(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${filterStatus === tab ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
          >
            {tab === 'all' ? (tr ? 'Tumunu' : 'All') : (tr ? STATUS_CONFIG[tab].tr : STATUS_CONFIG[tab].en)}
          </button>
        ))}
      </div>

      {/* Path cards */}
      {filteredPaths.length === 0 ? (
        <div className="text-center py-16">
          <Route className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">{tr ? 'Henuz ogrenme yolu yok' : 'No learning paths yet'}</p>
          <p className="text-slate-400 text-sm mt-1">{tr ? 'Yeni bir ogrenme yolu olusturarak baslayin' : 'Get started by creating a new learning path'}</p>
          <button onClick={() => { resetForm(); setShowCreateModal(true); }} className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-xl text-sm font-semibold hover:bg-emerald-600 transition-colors">
            <Plus className="w-4 h-4" />
            {tr ? 'Yol Olustur' : 'Create Path'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPaths.map(path => {
            const pct = progressPercent(path.current_score, path.target_score);
            const days = daysUntilDeadline(path.deadline);
            const statusCfg = STATUS_CONFIG[path.status];
            const StatusIcon = statusCfg.icon;
            const isPaused = path.status === 'paused';
            return (
              <div
                key={path.id}
                onClick={() => setSelectedPath(path)}
                className={`bg-white rounded-2xl shadow-sm border border-slate-100 p-5 cursor-pointer hover:shadow-md transition-all group ${isPaused ? 'opacity-70' : ''}`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${statusCfg.bg}`}>
                      <StatusIcon className="w-3 h-3" />
                      {tr ? statusCfg.tr : statusCfg.en}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getAreaStyle(path.target_area)}`}>
                      {getAreaLabel(path.target_area)}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-500 transition-colors shrink-0" />
                </div>
                <h3 className="font-semibold text-slate-900 text-sm mb-1 line-clamp-1">{path.title}</h3>
                {path.description && <p className="text-xs text-slate-400 mb-3 line-clamp-2">{path.description}</p>}
                {isAdmin && (
                  <p className="text-xs text-slate-400 mb-2 flex items-center gap-1">
                    <Users className="w-3 h-3" /> {getUserName(path.user_id)}
                  </p>
                )}

                {/* Progress */}
                <div className="mt-auto">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>{tr ? 'Ilerleme' : 'Progress'}</span>
                    <span className="font-medium">{pct}%</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div className={`rounded-full h-2 transition-all ${path.status === 'completed' ? 'bg-teal-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between mt-3 text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    {path.milestones?.filter(m => m.completed || path.current_score >= m.target_score).length || 0}/{path.milestones?.length || 0} {tr ? 'tasi' : 'milestones'}
                  </span>
                  {days !== null && (
                    <span className={`flex items-center gap-1 ${days < 0 ? 'text-red-400' : days <= 3 ? 'text-amber-500' : ''}`}>
                      <Clock className="w-3 h-3" />
                      {days > 0 ? `${days}d` : days === 0 ? (tr ? 'Bugun' : 'Today') : `${Math.abs(days)}d ${tr ? 'gecikme' : 'overdue'}`}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-900">
                {tr ? 'Yeni Ogrenme Yolu' : 'New Learning Path'}
              </h2>
              <button onClick={() => setShowCreateModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {/* Admin: User selector */}
              {isAdmin && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{tr ? 'Kullaniciya Ata' : 'Assign to User'}</label>
                  <select
                    value={form.assign_user_id}
                    onChange={e => setForm(f => ({ ...f, assign_user_id: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  >
                    <option value="">{tr ? 'Kendim (varsayilan)' : 'Myself (default)'}</option>
                    {allUsers.map(u => (
                      <option key={u.id} value={u.id}>{u.full_name || u.email}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{tr ? 'Baslik' : 'Title'} *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder={tr ? 'Ogrenme yolu basligi...' : 'Learning path title...'}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{tr ? 'Aciklama' : 'Description'}</label>
                <textarea
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  rows={2}
                  placeholder={tr ? 'Kisa bir aciklama...' : 'Brief description...'}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
                />
              </div>

              {/* Target Area */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{tr ? 'Hedef Alan' : 'Target Area'}</label>
                <select
                  value={form.target_area}
                  onChange={e => setForm(f => ({ ...f, target_area: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                >
                  {TARGET_AREAS.map(a => (
                    <option key={a.key} value={a.key}>{tr ? a.tr : a.en}</option>
                  ))}
                </select>
              </div>

              {/* Target Score Slider */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {tr ? 'Hedef Skor' : 'Target Score'}: <span className="text-emerald-600 font-semibold">{form.target_score}</span>
                </label>
                <input
                  type="range"
                  min={50}
                  max={100}
                  value={form.target_score}
                  onChange={e => setForm(f => ({ ...f, target_score: Number(e.target.value) }))}
                  className="w-full accent-emerald-500"
                />
                <div className="flex justify-between text-xs text-slate-400 mt-0.5">
                  <span>50</span>
                  <span>100</span>
                </div>
              </div>

              {/* Deadline */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{tr ? 'Son Tarih' : 'Deadline'}</label>
                <input
                  type="date"
                  value={form.deadline}
                  onChange={e => setForm(f => ({ ...f, deadline: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>

              {/* Milestones Builder */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">{tr ? 'Kilometre Taslari' : 'Milestones'} *</label>
                <div className="space-y-2">
                  {form.milestones.map((m, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 w-5 text-center shrink-0">{i + 1}</span>
                      <input
                        type="text"
                        value={m.title}
                        onChange={e => updateMilestone(i, 'title', e.target.value)}
                        placeholder={tr ? 'Kilometre tasi basligi...' : 'Milestone title...'}
                        className="flex-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                      />
                      <input
                        type="number"
                        value={m.target_score}
                        onChange={e => updateMilestone(i, 'target_score', Number(e.target.value))}
                        min={0}
                        max={100}
                        className="w-16 border border-slate-200 rounded-lg px-2 py-1.5 text-sm text-center focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                      />
                      <button
                        onClick={() => removeMilestone(i)}
                        disabled={form.milestones.length <= 1}
                        className="p-1 text-slate-300 hover:text-red-400 disabled:opacity-30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                {form.milestones.length < 10 && (
                  <button onClick={addMilestone} className="mt-2 flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium transition-colors">
                    <Plus className="w-3.5 h-3.5" />
                    {tr ? 'Kilometre Tasi Ekle' : 'Add Milestone'}
                  </button>
                )}
              </div>
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-end gap-2 p-5 border-t border-slate-100">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">
                {tr ? 'Iptal' : 'Cancel'}
              </button>
              <button
                onClick={handleCreate}
                disabled={saving || !form.title.trim() || form.milestones.every(m => !m.title.trim())}
                className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl text-sm font-semibold shadow-sm hover:shadow-md disabled:opacity-50 transition-all"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {tr ? 'Olustur' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}