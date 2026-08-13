import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Plus, X, CreditCard as Edit2, Trash2, ChevronDown, ChevronUp, CheckCircle2, Circle, BookOpen, Zap, Eye, EyeOff } from 'lucide-react';

interface Question {
  id: string;
  text: string;
  order: number;
}

interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

interface Playbook {
  id: string;
  tenant_id: string;
  title: string;
  description: string;
  category: string;
  questions: string[];
  checklist: Array<{ text: string; checked: boolean }>;
  tips: string;
  is_active: boolean;
  usage_count: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

const CATEGORIES = [
  { key: 'general', label: 'Genel' },
  { key: 'salary', label: 'Maas/Ucret' },
  { key: 'career', label: 'Kariyer Gelisimi' },
  { key: 'environment', label: 'Calisma Ortami' },
  { key: 'management', label: 'Yonetim Iliskileri' },
  { key: 'burnout', label: 'Tukenmislik' },
  { key: 'relocation', label: 'Tasinma/Uzaklik' },
];

const CATEGORY_COLORS: Record<string, string> = {
  general: 'bg-blue-50 text-blue-700 border-blue-200',
  salary: 'bg-green-50 text-green-700 border-green-200',
  career: 'bg-purple-50 text-purple-700 border-purple-200',
  environment: 'bg-orange-50 text-orange-700 border-orange-200',
  management: 'bg-red-50 text-red-700 border-red-200',
  burnout: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  relocation: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

const DEFAULT_PLAYBOOKS = [
  {
    title: 'Maaş ve Ücret Görüşmesi',
    description: 'Çalışanların maaş ve ücret konusundaki kaygılarını anlamak',
    category: 'salary',
    questions: [
      'Şu anki maaş paketinizden memnun musunuz?',
      'Sektördeki karşılaştırma yapıyor musunuz?',
      'Performans artışına bağlı maaş iyileştirmesini nasıl görüyorsunuz?',
      'Sosyal haklar konusunda neler önerisiniz?',
    ],
    checklist: [
      { text: 'Mevcut maaş ve faydaları gözden geçir', checked: false },
      { text: 'Piyasa araştırması sonuçlarını sunmak', checked: false },
      { text: 'Performans iyileştirmelerine ilişkin olasılıkları tartış', checked: false },
    ],
    tips: 'Dinleme ve empati gösterme önemlidir. Çalışanın kaygılarını anladığınızı gösterin.',
  },
  {
    title: 'Kariyer Gelişimi Planlaması',
    description: 'Çalışanın kariyer hedefleri ve gelişim ihtiyaçlarını keşfetmek',
    category: 'career',
    questions: [
      '5 yıl sonra nerede olmanız gerektiğini görüyorsunuz?',
      'Kariyer yolunda hangi zorlukları yaşıyorsunuz?',
      'İhtiyaç duyduğunuz beceriler nelerdir?',
      'Mentorluğa ilgi duyuyor musunuz?',
      'Eğitim veya sertifikasyon hedefleriniz var mı?',
    ],
    checklist: [
      { text: 'Kariyer beklentilerini dinle', checked: false },
      { text: 'Gerekli beceriler ve eğitimi belirle', checked: false },
      { text: 'Gelişim planı taslağını hazırla', checked: false },
      { text: 'Sonraki adımları ve zaman çizelgesini belirle', checked: false },
    ],
    tips: 'Yaşanan zorlukların çözüm odaklı tartışmasını yapın. Gerçekçi beklentiler belirleyin.',
  },
  {
    title: 'Çalışma Ortamı Değerlendirmesi',
    description: 'Fiziksel ve sosyal çalışma ortamı hakkında geri bildirim almak',
    category: 'environment',
    questions: [
      'Çalışma ortamınızdan memnun musunuz?',
      'Ekip dinamiği nasıl?',
      'İletişim kanalları yeterli mi?',
      'Teknoloji ve araçlar sizi destekliyor mu?',
      'Iyileştirilmesi gereken alanlar nelerdir?',
    ],
    checklist: [
      { text: 'Fiziksel koşulları değerlendir', checked: false },
      { text: 'Ekip uyumunu ve işbirliğini incele', checked: false },
      { text: 'Teknoloji ihtiyaçlarını kontrol et', checked: false },
      { text: 'Alınan geri bildirimi dokumente et', checked: false },
    ],
    tips: 'Çalışma ortamı önemli bir motivasyon faktörüdür. Somut iyileştirmeler önerebilir misiniz?',
  },
  {
    title: 'Tükenmişlik Belirtileri Tespiti',
    description: 'Çalışanın tükenmişlik seviyeleri ve kaynakları hakkında bilgi toplamak',
    category: 'burnout',
    questions: [
      'Son zamanlarda iş yükü nasıl?',
      'Stres seviyeleri hakkında nasıl hissediyorsunuz?',
      'İş-yaşam dengesi sağlayabiliyor musunuz?',
      'Destekçi hissediliyor musunuz?',
      'Verilen görevleri kontrol altında hissediyor musunuz?',
    ],
    checklist: [
      { text: 'Stres seviyeleri ve kaynakları tanımla', checked: false },
      { text: 'İş yükü dağılımını gözden geçir', checked: false },
      { text: 'Destek sistemleri ve kaynakları sunmayı düşün', checked: false },
      { text: 'Takip etmek için bir plan oluştur', checked: false },
    ],
    tips: 'Tükenmişlik işletme dışı etkenleri de içerebilir. Duyarlı ve yapıcı olun.',
  },
];

export default function Playbooks() {
  const { userProfile } = useAuth();
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [expandedPlaybook, setExpandedPlaybook] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'general',
    questions: [''],
    checklist: [{ text: '', checked: false }],
    tips: '',
  });
  const [savingPlaybook, setSavingPlaybook] = useState(false);
  const [seedingPlaybooks, setSeedingPlaybooks] = useState(false);

  useEffect(() => {
    loadPlaybooks();
  }, [userProfile]);

  const loadPlaybooks = async () => {
    if (!userProfile) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('interview_playbooks')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPlaybooks(data || []);
    } catch (error) {
      console.error('Error loading playbooks:', error);
    } finally {
      setLoading(false);
    }
  };

  const getCategoryLabel = (key: string) => {
    return CATEGORIES.find(c => c.key === key)?.label || key;
  };

  const filteredPlaybooks = selectedCategory === 'all'
    ? playbooks
    : playbooks.filter(p => p.category === selectedCategory);

  const handleCreatePlaybook = async () => {
    if (!userProfile || !formData.title.trim()) return;

    try {
      setSavingPlaybook(true);
      const { data, error } = await supabase
        .from('interview_playbooks')
        .insert([
          {
            tenant_id: userProfile.tenant_id,
            title: formData.title,
            description: formData.description,
            category: formData.category,
            questions: formData.questions.filter(q => q.trim()),
            checklist: formData.checklist.filter(c => c.text.trim()),
            tips: formData.tips,
            is_active: true,
            usage_count: 0,
            created_by: userProfile.id,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setPlaybooks([data, ...playbooks]);
      setShowCreateModal(false);
      resetForm();
    } catch (error) {
      console.error('Error creating playbook:', error);
    } finally {
      setSavingPlaybook(false);
    }
  };

  const handleDeletePlaybook = async (id: string) => {
    try {
      const { error } = await supabase
        .from('interview_playbooks')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setPlaybooks(playbooks.filter(p => p.id !== id));
      setExpandedPlaybook(null);
    } catch (error) {
      console.error('Error deleting playbook:', error);
    }
  };

  const handleToggleActive = async (playbook: Playbook) => {
    try {
      const { error } = await supabase
        .from('interview_playbooks')
        .update({ is_active: !playbook.is_active })
        .eq('id', playbook.id);

      if (error) throw error;

      setPlaybooks(
        playbooks.map(p =>
          p.id === playbook.id ? { ...p, is_active: !p.is_active } : p
        )
      );
    } catch (error) {
      console.error('Error toggling playbook status:', error);
    }
  };

  const handleIncrementUsage = async (id: string, currentCount: number) => {
    try {
      const { error } = await supabase
        .from('interview_playbooks')
        .update({ usage_count: currentCount + 1 })
        .eq('id', id);

      if (error) throw error;

      setPlaybooks(
        playbooks.map(p =>
          p.id === id ? { ...p, usage_count: p.usage_count + 1 } : p
        )
      );
    } catch (error) {
      console.error('Error incrementing usage count:', error);
    }
  };

  const handleSeedPlaybooks = async () => {
    if (!userProfile) return;

    try {
      setSeedingPlaybooks(true);
      const playbooksToInsert = DEFAULT_PLAYBOOKS.map(pb => ({
        tenant_id: userProfile.tenant_id,
        title: pb.title,
        description: pb.description,
        category: pb.category,
        questions: pb.questions,
        checklist: pb.checklist,
        tips: pb.tips,
        is_active: true,
        usage_count: 0,
        created_by: userProfile.id,
      }));

      const { data, error } = await supabase
        .from('interview_playbooks')
        .insert(playbooksToInsert)
        .select();

      if (error) throw error;

      setPlaybooks([...data, ...playbooks]);
    } catch (error) {
      console.error('Error seeding playbooks:', error);
    } finally {
      setSeedingPlaybooks(false);
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      category: 'general',
      questions: [''],
      checklist: [{ text: '', checked: false }],
      tips: '',
    });
  };

  const handleAddQuestion = () => {
    setFormData({
      ...formData,
      questions: [...formData.questions, ''],
    });
  };

  const handleRemoveQuestion = (index: number) => {
    setFormData({
      ...formData,
      questions: formData.questions.filter((_, i) => i !== index),
    });
  };

  const handleAddChecklistItem = () => {
    setFormData({
      ...formData,
      checklist: [...formData.checklist, { text: '', checked: false }],
    });
  };

  const handleRemoveChecklistItem = (index: number) => {
    setFormData({
      ...formData,
      checklist: formData.checklist.filter((_, i) => i !== index),
    });
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Sablonlar yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <BookOpen className="w-7 h-7 text-blue-600" />
              Görüşme Sablonları
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Farklı senaryolar için hazır sablonlar oluşturun ve kullanın
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSeedPlaybooks}
              disabled={seedingPlaybooks}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              <Zap className="w-4 h-4" />
              Varsayılan Şablonları Yükle
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Yeni Şablon
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-4 mb-6">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              selectedCategory === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            Tümü
          </button>
          {CATEGORIES.map(category => (
            <button
              key={category.key}
              onClick={() => setSelectedCategory(category.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                selectedCategory === category.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              {category.label}
            </button>
          ))}
        </div>

        {/* Playbooks Grid */}
        {filteredPlaybooks.length === 0 ? (
          <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
            <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Henüz şablon yok</h3>
            <p className="text-gray-600 mb-6">
              {selectedCategory === 'all'
                ? 'Yeni bir şablon oluşturmaya başlayın veya varsayılan şablonları yükleyin'
                : 'Bu kategoride henüz şablon yok'}
            </p>
            {selectedCategory === 'all' && (
              <div className="flex gap-2 justify-center">
                <button
                  onClick={handleSeedPlaybooks}
                  disabled={seedingPlaybooks}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2 mx-auto"
                >
                  <Zap className="w-4 h-4" />
                  Varsayılan Şablonları Yükle
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPlaybooks.map(playbook => (
              <div
                key={playbook.id}
                className="bg-white rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-all overflow-hidden"
              >
                {/* Card Header */}
                <div className={`p-4 border-b border-gray-100 ${CATEGORY_COLORS[playbook.category]}`}>
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-gray-900 flex-1">{playbook.title}</h3>
                    <button
                      onClick={() => handleToggleActive(playbook)}
                      className="ml-2 p-1 hover:bg-white/50 rounded transition-colors"
                      title={playbook.is_active ? 'Deaktif et' : 'Aktif et'}
                    >
                      {playbook.is_active ? (
                        <Eye className="w-4 h-4" />
                      ) : (
                        <EyeOff className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <span className="inline-block px-2 py-0.5 bg-white/80 text-xs font-medium rounded">
                    {getCategoryLabel(playbook.category)}
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-4">
                  <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                    {playbook.description}
                  </p>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
                    <div className="bg-gray-50 rounded p-2">
                      <span className="text-gray-600">Sorular</span>
                      <p className="font-semibold text-gray-900">
                        {playbook.questions?.length || 0}
                      </p>
                    </div>
                    <div className="bg-gray-50 rounded p-2">
                      <span className="text-gray-600">Kullanım</span>
                      <p className="font-semibold text-gray-900">
                        {playbook.usage_count}
                      </p>
                    </div>
                  </div>

                  {/* Status Badge */}
                  {!playbook.is_active && (
                    <div className="mb-4 px-2 py-1 bg-gray-100 text-xs font-medium text-gray-600 rounded text-center">
                      Pasif
                    </div>
                  )}

                  {/* Expand/Collapse Button */}
                  <button
                    onClick={() =>
                      setExpandedPlaybook(expandedPlaybook === playbook.id ? null : playbook.id)
                    }
                    className="w-full px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors mb-3 flex items-center justify-center gap-2"
                  >
                    {expandedPlaybook === playbook.id ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        Gizle
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        Detayları Göster
                      </>
                    )}
                  </button>

                  {/* Expanded Details */}
                  {expandedPlaybook === playbook.id && (
                    <div className="mb-4 pt-4 border-t border-gray-200 space-y-3">
                      {/* Questions */}
                      {playbook.questions && playbook.questions.length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold text-gray-900 mb-2">Sorular</h4>
                          <ul className="space-y-1">
                            {playbook.questions.map((q, idx) => (
                              <li key={idx} className="text-xs text-gray-700 flex gap-2">
                                <span className="text-blue-600 font-semibold flex-shrink-0">
                                  {idx + 1}.
                                </span>
                                <span>{q}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Checklist */}
                      {playbook.checklist && playbook.checklist.length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold text-gray-900 mb-2">Kontrol Listesi</h4>
                          <ul className="space-y-1">
                            {playbook.checklist.map((item, idx) => (
                              <li key={idx} className="text-xs text-gray-700 flex gap-2">
                                <Circle className="w-3 h-3 flex-shrink-0 mt-0.5 text-gray-400" />
                                <span>{item.text}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Tips */}
                      {playbook.tips && (
                        <div>
                          <h4 className="text-xs font-semibold text-gray-900 mb-2">İpuçları</h4>
                          <p className="text-xs text-gray-700 bg-yellow-50 p-2 rounded border border-yellow-200">
                            {playbook.tips}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleIncrementUsage(playbook.id, playbook.usage_count)}
                      disabled={!playbook.is_active}
                      className="flex-1 px-3 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Kullan
                    </button>
                    <button
                      onClick={() => handleDeletePlaybook(playbook.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Yeni Şablon Oluştur</h2>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  resetForm();
                }}
                className="p-1 text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Şablon Adı
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Örn: Kariyer Gelişimi Görüşmesi"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Açıklama
                </label>
                <textarea
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Bu şablon ne için kullanılır?"
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Kategori
                </label>
                <select
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                >
                  {CATEGORIES.map(cat => (
                    <option key={cat.key} value={cat.key}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Questions */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Sorular
                  </label>
                  <button
                    onClick={handleAddQuestion}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                  >
                    + Soru Ekle
                  </button>
                </div>
                <div className="space-y-2">
                  {formData.questions.map((q, idx) => (
                    <div key={idx} className="flex gap-2">
                      <span className="text-gray-600 font-medium flex-shrink-0 mt-2">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={q}
                        onChange={e => {
                          const newQuestions = [...formData.questions];
                          newQuestions[idx] = e.target.value;
                          setFormData({ ...formData, questions: newQuestions });
                        }}
                        placeholder="Soru yazın..."
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent text-sm"
                      />
                      {formData.questions.length > 1 && (
                        <button
                          onClick={() => handleRemoveQuestion(idx)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Checklist */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Kontrol Listesi
                  </label>
                  <button
                    onClick={handleAddChecklistItem}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                  >
                    + Öğe Ekle
                  </button>
                </div>
                <div className="space-y-2">
                  {formData.checklist.map((item, idx) => (
                    <div key={idx} className="flex gap-2">
                      <CheckCircle2 className="w-5 h-5 text-gray-400 flex-shrink-0 mt-1" />
                      <input
                        type="text"
                        value={item.text}
                        onChange={e => {
                          const newChecklist = [...formData.checklist];
                          newChecklist[idx] = { ...item, text: e.target.value };
                          setFormData({ ...formData, checklist: newChecklist });
                        }}
                        placeholder="Kontrol edebilecek bir öğe yazın..."
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent text-sm"
                      />
                      {formData.checklist.length > 1 && (
                        <button
                          onClick={() => handleRemoveChecklistItem(idx)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Tips */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  İpuçları ve Notlar
                </label>
                <textarea
                  value={formData.tips}
                  onChange={e => setFormData({ ...formData, tips: e.target.value })}
                  placeholder="Bu görüşme sırasında hatırlanması gereken ipuçları yazın..."
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={handleCreatePlaybook}
                  disabled={savingPlaybook || !formData.title.trim()}
                  className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {savingPlaybook ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Kaydediliyor...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Şablon Oluştur
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
