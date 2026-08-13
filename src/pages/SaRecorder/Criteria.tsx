import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Target, Plus, Trash2, CreditCard as Edit3, ToggleLeft, ToggleRight, MessageCircle, Heart, Lightbulb, Ear, Briefcase, MoreHorizontal, X } from 'lucide-react';

interface Criterion {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  category: 'communication' | 'empathy' | 'solution' | 'listening' | 'professionalism' | 'other';
  max_score: number;
  weight: number;
  is_active: boolean;
  sort_order: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface FormData {
  name: string;
  description: string;
  category: 'communication' | 'empathy' | 'solution' | 'listening' | 'professionalism' | 'other';
  max_score: number;
  weight: number;
  is_active: boolean;
}

const DEFAULT_CRITERIA = [
  {
    name: 'İletişim Becerileri',
    description: 'Açık, net ve etkili iletişim kurma becerisi',
    category: 'communication' as const,
    max_score: 10,
    weight: 1.0,
    is_active: true,
  },
  {
    name: 'Empati ve Anlayış',
    description: 'Müşterinin duygu ve ihtiyaçlarını anlama ve takdir etme',
    category: 'empathy' as const,
    max_score: 10,
    weight: 1.5,
    is_active: true,
  },
  {
    name: 'Çözüm Önerileri',
    description: 'Sorunlara yönelik pratik ve etkili çözümler sunma',
    category: 'solution' as const,
    max_score: 10,
    weight: 1.5,
    is_active: true,
  },
  {
    name: 'Aktif Dinleme',
    description: 'Müşterinin söylediklerini tam olarak dinleme ve anlama',
    category: 'listening' as const,
    max_score: 10,
    weight: 1.0,
    is_active: true,
  },
  {
    name: 'Profesyonel Tutum',
    description: 'Tutarlı, saygılı ve profesyonel davranış sergileme',
    category: 'professionalism' as const,
    max_score: 10,
    weight: 0.75,
    is_active: true,
  },
];

const CATEGORY_LABELS: Record<string, string> = {
  communication: 'İletişim',
  empathy: 'Empati',
  solution: 'Çözüm Odaklılık',
  listening: 'Aktif Dinleme',
  professionalism: 'Profesyonellik',
  other: 'Diğer',
};

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  communication: <MessageCircle className="w-4 h-4" />,
  empathy: <Heart className="w-4 h-4" />,
  solution: <Lightbulb className="w-4 h-4" />,
  listening: <Ear className="w-4 h-4" />,
  professionalism: <Briefcase className="w-4 h-4" />,
  other: <MoreHorizontal className="w-4 h-4" />,
};

const CATEGORY_COLORS: Record<string, string> = {
  communication: 'bg-blue-500/10 text-blue-600',
  empathy: 'bg-rose-500/10 text-rose-600',
  solution: 'bg-amber-500/10 text-amber-600',
  listening: 'bg-purple-500/10 text-purple-600',
  professionalism: 'bg-slate-500/10 text-slate-600',
  other: 'bg-gray-500/10 text-gray-600',
};

export default function Criteria() {
  const { user, userProfile } = useAuth();
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEmpty, setIsEmpty] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    category: 'communication',
    max_score: 10,
    weight: 1.0,
    is_active: true,
  });

  const fetchCriteria = useCallback(async () => {
    try {
      setLoading(true);
      if (!userProfile?.tenant_id) return;

      const { data, error } = await supabase
        .from('recording_quality_criteria')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('sort_order', { ascending: true });

      if (error) throw error;

      if (data && data.length > 0) {
        setCriteria(data);
        setIsEmpty(false);
      } else {
        setIsEmpty(true);
      }
    } catch (error) {
      console.error('Error fetching criteria:', error);
    } finally {
      setLoading(false);
    }
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    fetchCriteria();
  }, [fetchCriteria]);

  const loadDefaultCriteria = async () => {
    try {
      setLoading(true);
      if (!user?.id || !userProfile?.tenant_id) return;

      const defaultCriteriaWithMetadata = DEFAULT_CRITERIA.map((criteria, index) => ({
        ...criteria,
        tenant_id: userProfile.tenant_id,
        created_by: user.id,
        sort_order: index,
      }));

      const { error } = await supabase
        .from('recording_quality_criteria')
        .insert(defaultCriteriaWithMetadata);

      if (error) throw error;

      await fetchCriteria();
      setIsEmpty(false);
    } catch (error) {
      console.error('Error loading default criteria:', error);
      alert('Varsayılan kriterler yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (criterion?: Criterion) => {
    if (criterion) {
      setEditingId(criterion.id);
      setFormData({
        name: criterion.name,
        description: criterion.description,
        category: criterion.category,
        max_score: criterion.max_score,
        weight: criterion.weight,
        is_active: criterion.is_active,
      });
    } else {
      setEditingId(null);
      setFormData({
        name: '',
        description: '',
        category: 'communication',
        max_score: 10,
        weight: 1.0,
        is_active: true,
      });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingId(null);
  };

  const handleSave = async () => {
    try {
      if (!userProfile?.tenant_id || !user?.id) return;

      if (!formData.name.trim()) {
        alert('Kriter adı zorunludur');
        return;
      }

      if (formData.max_score < 1 || formData.max_score > 100) {
        alert('Maksimum puan 1-100 arasında olmalıdır');
        return;
      }

      if (formData.weight < 0.5 || formData.weight > 5.0) {
        alert('Ağırlık 0.5-5.0 arasında olmalıdır');
        return;
      }

      if (editingId) {
        const { error } = await supabase
          .from('recording_quality_criteria')
          .update({
            ...formData,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingId);

        if (error) throw error;
      } else {
        const maxSortOrder = criteria.length > 0
          ? Math.max(...criteria.map(c => c.sort_order))
          : -1;

        const { error } = await supabase
          .from('recording_quality_criteria')
          .insert([
            {
              ...formData,
              tenant_id: userProfile.tenant_id,
              created_by: user.id,
              sort_order: maxSortOrder + 1,
            },
          ]);

        if (error) throw error;
      }

      await fetchCriteria();
      handleCloseModal();
    } catch (error) {
      console.error('Error saving criterion:', error);
      alert('Kriter kaydedilirken hata oluştu');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bu kriteri silmek istediğinizden emin misiniz?')) return;

    try {
      const { error } = await supabase
        .from('recording_quality_criteria')
        .delete()
        .eq('id', id);

      if (error) throw error;

      await fetchCriteria();
    } catch (error) {
      console.error('Error deleting criterion:', error);
      alert('Kriter silinirken hata oluştu');
    }
  };

  const handleToggleActive = async (criterion: Criterion) => {
    try {
      const { error } = await supabase
        .from('recording_quality_criteria')
        .update({
          is_active: !criterion.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq('id', criterion.id);

      if (error) throw error;

      await fetchCriteria();
    } catch (error) {
      console.error('Error toggling criterion status:', error);
      alert('Durum güncellenemedi');
    }
  };

  if (loading && !isEmpty) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-900 to-slate-950">
        <div className="text-slate-300">Yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-950 text-slate-100">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-slate-700/50 bg-slate-900/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg">
                <Target className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">Kalite Kriterleri</h1>
                <p className="text-sm text-slate-400 mt-1">
                  Görüşme kayıtlarını değerlendirmek için kalite kriterlerini yönetin
                </p>
              </div>
            </div>
            <button
              onClick={() => handleOpenModal()}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-medium rounded-lg transition-all duration-200"
            >
              <Plus className="w-5 h-5" />
              Yeni Kriter
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {isEmpty && (
          <div className="text-center py-20">
            <div className="inline-block p-4 bg-slate-800/50 rounded-full mb-6">
              <Target className="w-12 h-12 text-slate-600" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">Henüz Kriter Yok</h2>
            <p className="text-slate-400 mb-8 max-w-md mx-auto">
              Varsayılan kalite kriterlerini yükleyerek başlayın veya yeni bir kriter oluşturun.
            </p>
            <button
              onClick={loadDefaultCriteria}
              className="px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-medium rounded-lg transition-all duration-200 mb-4"
            >
              Varsayılan Kriterleri Yükle
            </button>
            <button
              onClick={() => handleOpenModal()}
              className="ml-4 px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white font-medium rounded-lg transition-all duration-200"
            >
              Yeni Kriter Oluştur
            </button>
          </div>
        )}

        {!isEmpty && criteria.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {criteria.map((criterion) => (
              <div
                key={criterion.id}
                className={`group relative p-6 rounded-lg border transition-all duration-200 ${
                  criterion.is_active
                    ? 'border-slate-700 bg-slate-800/50 hover:bg-slate-800'
                    : 'border-slate-700/50 bg-slate-900/50 hover:bg-slate-900 opacity-60'
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className={`font-semibold text-lg ${criterion.is_active ? 'text-white' : 'text-slate-400'}`}>
                      {criterion.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-2">
                      <div className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${CATEGORY_COLORS[criterion.category]}`}>
                        {CATEGORY_ICONS[criterion.category]}
                        {CATEGORY_LABELS[criterion.category]}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <p className="text-slate-400 text-sm mb-4 line-clamp-2">
                  {criterion.description}
                </p>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3 mb-4 p-3 bg-slate-700/20 rounded-lg">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wide">Maksimum Puan</p>
                    <p className="text-xl font-bold text-emerald-400">{criterion.max_score}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wide">Ağırlık</p>
                    <p className="text-xl font-bold text-amber-400">{criterion.weight.toFixed(2)}</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => handleToggleActive(criterion)}
                    className="flex items-center gap-1 px-3 py-2 rounded-lg transition-all duration-200"
                    title={criterion.is_active ? 'Deaktif Et' : 'Aktif Et'}
                  >
                    {criterion.is_active ? (
                      <ToggleRight className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-slate-600" />
                    )}
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenModal(criterion)}
                      className="p-2 hover:bg-slate-700/50 rounded-lg transition-all duration-200"
                      title="Düzenle"
                    >
                      <Edit3 className="w-4 h-4 text-blue-400" />
                    </button>
                    <button
                      onClick={() => handleDelete(criterion.id)}
                      className="p-2 hover:bg-red-500/10 rounded-lg transition-all duration-200"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-800 rounded-xl shadow-2xl border border-slate-700">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-700">
              <h2 className="text-xl font-bold text-white">
                {editingId ? 'Kriteri Düzenle' : 'Yeni Kriter'}
              </h2>
              <button
                onClick={handleCloseModal}
                className="p-1 hover:bg-slate-700 rounded-lg transition-all duration-200"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Kriter Adı *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all duration-200"
                  placeholder="Örn: İletişim Becerileri"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Açıklama
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all duration-200 resize-none"
                  rows={3}
                  placeholder="Kriter açıklaması..."
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Kategori
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-all duration-200"
                >
                  <option value="communication">İletişim</option>
                  <option value="empathy">Empati</option>
                  <option value="solution">Çözüm Odaklılık</option>
                  <option value="listening">Aktif Dinleme</option>
                  <option value="professionalism">Profesyonellik</option>
                  <option value="other">Diğer</option>
                </select>
              </div>

              {/* Max Score */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Maksimum Puan (1-100) *
                </label>
                <input
                  type="number"
                  value={formData.max_score}
                  onChange={(e) => setFormData({ ...formData, max_score: parseInt(e.target.value) || 10 })}
                  min="1"
                  max="100"
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all duration-200"
                />
              </div>

              {/* Weight */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Ağırlık (0.5-5.0) *
                </label>
                <input
                  type="number"
                  value={formData.weight}
                  onChange={(e) => setFormData({ ...formData, weight: parseFloat(e.target.value) || 1.0 })}
                  step="0.1"
                  min="0.5"
                  max="5.0"
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all duration-200"
                />
              </div>

              {/* Active Toggle */}
              <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                <label className="text-sm font-medium text-slate-300">
                  Aktif Durumu
                </label>
                <button
                  onClick={() => setFormData({ ...formData, is_active: !formData.is_active })}
                  className="flex items-center gap-1"
                >
                  {formData.is_active ? (
                    <ToggleRight className="w-6 h-6 text-emerald-500" />
                  ) : (
                    <ToggleLeft className="w-6 h-6 text-slate-600" />
                  )}
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 p-6 border-t border-slate-700">
              <button
                onClick={handleCloseModal}
                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white font-medium rounded-lg transition-all duration-200"
              >
                İptal
              </button>
              <button
                onClick={handleSave}
                className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-medium rounded-lg transition-all duration-200"
              >
                {editingId ? 'Güncelle' : 'Oluştur'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
