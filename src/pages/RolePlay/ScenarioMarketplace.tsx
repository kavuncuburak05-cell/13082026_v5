import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Store, Plus, Loader2, Search, Star, Tag, Filter, X, BookOpen, Headphones, Briefcase, Code, Settings, Globe, Copy, ChevronDown, Eye, Trash2, CreditCard as Edit3, PhoneCall, Target, Users, Heart, TrendingUp, Shield, GraduationCap, CheckCircle2 } from 'lucide-react';

interface ScenarioTemplate {
  id: string;
  tenant_id: string | null;
  created_by: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  persona_template: string;
  task_properties_template: string;
  tags: string[];
  usage_count: number;
  rating: number;
  is_public: boolean;
  created_at: string;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

export default function ScenarioMarketplace() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const canCreate = hasPermission('roleplay.marketplace.create');
  const canDelete = hasPermission('roleplay.marketplace.delete');

  const [templates, setTemplates] = useState<ScenarioTemplate[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState<ScenarioTemplate | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'mine' | 'public'>('all');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '', description: '', category: 'custom', difficulty: 'medium',
    persona_template: '', task_properties_template: '', tags: '',
    is_public: false,
  });

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [templatesRes, usersRes] = await Promise.all([
        supabase.from('roleplay_scenario_templates').select('*').order('usage_count', { ascending: false }),
        supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id),
      ]);
      setTemplates(templatesRes.data || []);
      setAllUsers(usersRes.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (userId: string) => {
    const u = allUsers.find(usr => usr.id === userId);
    return u?.full_name || u?.email || '-';
  };

  const categoryConfig: Record<string, { label: string; icon: typeof BookOpen; color: string; bg: string }> = {
    sales: { label: tr ? 'Satis' : 'Sales', icon: Briefcase, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    support: { label: tr ? 'Destek' : 'Support', icon: Headphones, color: 'text-sky-600', bg: 'bg-sky-100' },
    interview: { label: tr ? 'Mulakat' : 'Interview', icon: BookOpen, color: 'text-amber-600', bg: 'bg-amber-100' },
    technical: { label: tr ? 'Teknik' : 'Technical', icon: Code, color: 'text-rose-600', bg: 'bg-rose-100' },
    call_center: { label: tr ? 'Cagri Merkezi' : 'Call Center', icon: PhoneCall, color: 'text-teal-600', bg: 'bg-teal-100' },
    coaching: { label: tr ? 'Kocluk' : 'Coaching', icon: GraduationCap, color: 'text-orange-600', bg: 'bg-orange-100' },
    calibration: { label: tr ? 'Kalibrasyon' : 'Calibration', icon: Target, color: 'text-cyan-600', bg: 'bg-cyan-100' },
    hr: { label: tr ? 'Insan Kaynaklari' : 'HR', icon: Users, color: 'text-pink-600', bg: 'bg-pink-100' },
    retention: { label: tr ? 'Elde Tutma' : 'Retention', icon: Heart, color: 'text-red-600', bg: 'bg-red-100' },
    custom: { label: tr ? 'Ozel' : 'Custom', icon: Settings, color: 'text-slate-600', bg: 'bg-slate-100' },
  };

  const difficultyConfig: Record<string, { label: string; color: string; bg: string }> = {
    easy: { label: tr ? 'Kolay' : 'Easy', color: 'text-emerald-700', bg: 'bg-emerald-100' },
    medium: { label: tr ? 'Orta' : 'Medium', color: 'text-amber-700', bg: 'bg-amber-100' },
    hard: { label: tr ? 'Zor' : 'Hard', color: 'text-red-700', bg: 'bg-red-100' },
  };

  const handleCreate = async () => {
    if (!userProfile?.tenant_id || !formData.title.trim()) return;
    try {
      setSaving(true);
      const tags = formData.tags.split(',').map(t => t.trim()).filter(Boolean);
      const { error } = await supabase.from('roleplay_scenario_templates').insert({
        tenant_id: userProfile.tenant_id,
        created_by: user?.id,
        title: formData.title,
        description: formData.description,
        category: formData.category,
        difficulty: formData.difficulty,
        persona_template: formData.persona_template,
        task_properties_template: formData.task_properties_template,
        tags,
        is_public: formData.is_public,
      });
      if (error) throw error;
      setShowCreateModal(false);
      setFormData({ title: '', description: '', category: 'custom', difficulty: 'medium', persona_template: '', task_properties_template: '', tags: '', is_public: false });
      fetchData();
    } catch {
      // silent
    } finally {
      setSaving(false);
    }
  };

  const handleUseTemplate = async (template: ScenarioTemplate) => {
    try {
      await supabase.from('roleplay_scenario_templates').update({ usage_count: template.usage_count + 1 }).eq('id', template.id);
      const content = `${tr ? 'Persona' : 'Persona'}:\n${template.persona_template}\n\n${tr ? 'Gorev Ozellikleri' : 'Task Properties'}:\n${template.task_properties_template}`;
      await navigator.clipboard.writeText(content);
      setCopiedId(template.id);
      setTimeout(() => setCopiedId(null), 2500);
      fetchData();
    } catch {
      const content = `${tr ? 'Persona' : 'Persona'}:\n${template.persona_template}\n\n${tr ? 'Gorev Ozellikleri' : 'Task Properties'}:\n${template.task_properties_template}`;
      const textarea = document.createElement('textarea');
      textarea.value = content;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(template.id);
      setTimeout(() => setCopiedId(null), 2500);
    }
  };

  const handleDelete = async (templateId: string) => {
    if (!confirm(tr ? 'Bu sablonu silmek istediginize emin misiniz?' : 'Are you sure you want to delete this template?')) return;
    await supabase.from('roleplay_scenario_templates').delete().eq('id', templateId);
    fetchData();
  };

  const filteredTemplates = templates
    .filter(t => {
      if (activeTab === 'mine') return t.created_by === user?.id;
      if (activeTab === 'public') return t.is_public;
      return t.tenant_id === userProfile?.tenant_id || t.is_public;
    })
    .filter(t => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && t.difficulty !== difficultyFilter) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        return t.title.toLowerCase().includes(term) || t.description.toLowerCase().includes(term) || (t.tags || []).some(tag => tag.toLowerCase().includes(term));
      }
      return true;
    });

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Veriler yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Senaryo Marketi' : 'Scenario Marketplace'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr ? 'Hazir senaryo sablonlarini kullanin veya kendi sablonlarinizi olusturun' : 'Use ready-made scenario templates or create your own'}
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-sky-500 to-cyan-500 rounded-xl hover:from-sky-600 hover:to-cyan-600 transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            {tr ? 'Sablon Olustur' : 'Create Template'}
          </button>
        )}
      </div>

      <div className="flex items-center gap-4 border-b border-slate-200 pb-0.5">
        {[
          { key: 'all' as const, label: tr ? 'Tumunu Gor' : 'All', icon: Store },
          { key: 'mine' as const, label: tr ? 'Benimkiler' : 'Mine', icon: BookOpen },
          { key: 'public' as const, label: tr ? 'Herkese Acik' : 'Public', icon: Globe },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-[2.5px] ${
              activeTab === tab.key
                ? 'text-sky-600 border-sky-600'
                : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={tr ? 'Sablon ara...' : 'Search templates...'}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
          />
        </div>
        <div className="relative">
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
            className="appearance-none bg-white border border-slate-200 rounded-xl px-4 py-2.5 pr-10 text-sm text-slate-700 focus:ring-2 focus:ring-sky-500 outline-none">
            <option value="all">{tr ? 'Tum Kategoriler' : 'All Categories'}</option>
            {Object.entries(categoryConfig).map(([key, cfg]) => <option key={key} value={key}>{cfg.label}</option>)}
          </select>
          <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        <div className="relative">
          <select value={difficultyFilter} onChange={e => setDifficultyFilter(e.target.value)}
            className="appearance-none bg-white border border-slate-200 rounded-xl px-4 py-2.5 pr-10 text-sm text-slate-700 focus:ring-2 focus:ring-sky-500 outline-none">
            <option value="all">{tr ? 'Tum Zorluklar' : 'All Difficulties'}</option>
            {Object.entries(difficultyConfig).map(([key, cfg]) => <option key={key} value={key}>{cfg.label}</option>)}
          </select>
          <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {filteredTemplates.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-16 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Store className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-700 mb-1">
            {tr ? 'Sablon bulunamadi' : 'No templates found'}
          </h3>
          <p className="text-sm text-slate-400">
            {tr ? 'Filtrelerinizi degistirin veya yeni sablon olusturun' : 'Change your filters or create a new template'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map(template => {
            const catConfig = categoryConfig[template.category] || categoryConfig.custom;
            const diffConfig = difficultyConfig[template.difficulty] || difficultyConfig.medium;
            const CatIcon = catConfig.icon;

            return (
              <div key={template.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden group">
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-10 h-10 ${catConfig.bg} rounded-xl flex items-center justify-center`}>
                      <CatIcon className={`w-5 h-5 ${catConfig.color}`} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${diffConfig.bg} ${diffConfig.color}`}>
                        {diffConfig.label}
                      </span>
                      {template.is_public && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-700">
                          <Globe className="w-3 h-3 inline-block mr-0.5" />
                          {tr ? 'Herkese Acik' : 'Public'}
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 mb-1 line-clamp-1">{template.title}</h3>
                  <p className="text-xs text-slate-500 mb-3 line-clamp-2">{template.description || (tr ? 'Aciklama yok' : 'No description')}</p>

                  {template.tags && template.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {(template.tags as string[]).slice(0, 3).map((tag, i) => (
                        <span key={i} className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">{tag}</span>
                      ))}
                      {(template.tags as string[]).length > 3 && (
                        <span className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-400 rounded-full">+{(template.tags as string[]).length - 3}</span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-4">
                    <span>{catConfig.label}</span>
                    <span className="flex items-center gap-1">
                      <Copy className="w-3 h-3" />
                      {template.usage_count}x {tr ? 'kullanildi' : 'used'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowDetailModal(template)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-medium text-slate-700 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {tr ? 'Detay' : 'Details'}
                    </button>
                    <button
                      onClick={() => handleUseTemplate(template)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium text-white transition-all ${
                        copiedId === template.id
                          ? 'bg-emerald-500'
                          : 'bg-sky-500 hover:bg-sky-600'
                      }`}
                    >
                      {copiedId === template.id ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {tr ? 'Kopyalandi!' : 'Copied!'}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          {tr ? 'Kullan' : 'Use'}
                        </>
                      )}
                    </button>
                    {canDelete && template.created_by === user?.id && (
                      <button onClick={() => handleDelete(template.id)}
                        className="p-2 hover:bg-red-50 rounded-xl transition-colors">
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Yeni Senaryo Sablonu' : 'New Scenario Template'}</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Baslik' : 'Title'} *</label>
                <input type="text" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  placeholder={tr ? 'Senaryo basligi...' : 'Scenario title...'} />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Aciklama' : 'Description'}</label>
                <textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none" rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Kategori' : 'Category'}</label>
                  <select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none">
                    {Object.entries(categoryConfig).map(([key, cfg]) => <option key={key} value={key}>{cfg.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Zorluk' : 'Difficulty'}</label>
                  <select value={formData.difficulty} onChange={e => setFormData({ ...formData, difficulty: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none">
                    {Object.entries(difficultyConfig).map(([key, cfg]) => <option key={key} value={key}>{cfg.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">Prompt</label>
                <textarea value={formData.persona_template} onChange={e => setFormData({ ...formData, persona_template: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none" rows={3}
                  placeholder={tr ? 'AI asistanin karakteri ve davranis kaliplari...' : 'AI assistant character and behavior patterns...'} />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Gorev Ozellikleri Sablonu' : 'Task Properties Template'}</label>
                <textarea value={formData.task_properties_template} onChange={e => setFormData({ ...formData, task_properties_template: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none" rows={3}
                  placeholder={tr ? 'Gorev gereksinimleri ve degerlendirme kriterleri...' : 'Task requirements and evaluation criteria...'} />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{tr ? 'Etiketler (virgul ile ayirin)' : 'Tags (comma separated)'}</label>
                <input type="text" value={formData.tags} onChange={e => setFormData({ ...formData, tags: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  placeholder={tr ? 'satis, ileri, B2B' : 'sales, advanced, B2B'} />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={formData.is_public} onChange={e => setFormData({ ...formData, is_public: e.target.checked })}
                  className="rounded border-slate-300 text-sky-500 focus:ring-sky-500" />
                <span className="text-sm text-slate-700">{tr ? 'Herkese acik yap (diger tenant\'lar da gorebilsin)' : 'Make public (visible to other tenants)'}</span>
              </label>
              <button onClick={handleCreate} disabled={!formData.title.trim() || saving}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-medium disabled:opacity-50 hover:from-sky-600 hover:to-cyan-600 transition-all">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {tr ? 'Sablon Olustur' : 'Create Template'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDetailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">{showDetailModal.title}</h3>
              <button onClick={() => setShowDetailModal(null)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${(categoryConfig[showDetailModal.category] || categoryConfig.custom).bg} ${(categoryConfig[showDetailModal.category] || categoryConfig.custom).color}`}>
                  {(categoryConfig[showDetailModal.category] || categoryConfig.custom).label}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${(difficultyConfig[showDetailModal.difficulty] || difficultyConfig.medium).bg} ${(difficultyConfig[showDetailModal.difficulty] || difficultyConfig.medium).color}`}>
                  {(difficultyConfig[showDetailModal.difficulty] || difficultyConfig.medium).label}
                </span>
                {showDetailModal.is_public && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-700">{tr ? 'Herkese Acik' : 'Public'}</span>
                )}
              </div>
              <p className="text-sm text-slate-600">{showDetailModal.description}</p>
              {showDetailModal.persona_template && (
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-1">Prompt</p>
                  <div className="bg-slate-50 rounded-xl p-4 text-xs text-slate-600 whitespace-pre-wrap border border-slate-200">{showDetailModal.persona_template}</div>
                </div>
              )}
              {showDetailModal.task_properties_template && (
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-1">{tr ? 'Gorev Ozellikleri' : 'Task Properties'}</p>
                  <div className="bg-slate-50 rounded-xl p-4 text-xs text-slate-600 whitespace-pre-wrap border border-slate-200">{showDetailModal.task_properties_template}</div>
                </div>
              )}
              {showDetailModal.tags && (showDetailModal.tags as string[]).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {(showDetailModal.tags as string[]).map((tag, i) => (
                    <span key={i} className="text-xs px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full">{tag}</span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100">
                <span>{tr ? 'Olusturan' : 'Created by'}: {getUserName(showDetailModal.created_by)}</span>
                <span>{formatDate(showDetailModal.created_at)}</span>
              </div>
              <button
                onClick={async () => { await handleUseTemplate(showDetailModal); setShowDetailModal(null); }}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-medium hover:from-sky-600 hover:to-cyan-600 transition-all"
              >
                <Copy className="w-4 h-4" />
                {tr ? 'Sablonu Kullan (Panoya Kopyala)' : 'Use Template (Copy to Clipboard)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
