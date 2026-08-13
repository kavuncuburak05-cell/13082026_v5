import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Plus, Trash2, Calendar, AlertTriangle, User, X, Search, Filter, CreditCard as Edit2, TrendingUp, ChevronDown, ChevronUp, BarChart3, Users } from 'lucide-react';

interface RiskProfile {
  id: string;
  tenant_id: string;
  employee_name: string;
  employee_email: string;
  employee_department: string;
  employee_position: string;
  employee_start_date: string;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  risk_factors: string[];
  satisfaction_history: Array<{ date: string; score: number }>;
  interview_count: number;
  last_interview_date: string | null;
  last_outcome: 'stayed' | 'left' | 'pending' | 'probation' | null;
  notes: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface FormData {
  employee_name: string;
  employee_email: string;
  employee_department: string;
  employee_position: string;
  employee_start_date: string;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  risk_factors: string[];
  notes: string;
}

const RISK_LEVEL_COLORS = {
  low: 'bg-green-100 text-green-800 border-green-200',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  critical: 'bg-red-100 text-red-800 border-red-200',
};

const RISK_LEVEL_LABELS = {
  low: 'Düşük',
  medium: 'Orta',
  high: 'Yüksek',
  critical: 'Kritik',
};

const RISK_LEVEL_COLORS_BG = {
  low: 'bg-green-500',
  medium: 'bg-yellow-500',
  high: 'bg-orange-500',
  critical: 'bg-red-500',
};

const OUTCOME_LABELS = {
  stayed: 'Kaldı',
  left: 'Ayrıldı',
  pending: 'Beklemede',
  probation: 'Deneme Süresi',
};

const RISK_FACTORS = [
  'Düşük maaş',
  'Uzun çalışma saatleri',
  'Kariyer tıkanıklığı',
  'Yönetici sorunu',
  'Uzak konum',
  'İş-yaşam dengesi',
  'Takım uyumsuzluğu',
  'Monoton işler',
];

export default function RiskProfiles() {
  const { userProfile } = useAuth();
  const [profiles, setProfiles] = useState<RiskProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRiskLevel, setFilterRiskLevel] = useState<string>('all');
  const [filterDepartment, setFilterDepartment] = useState<string>('all');
  const [filterActive, setFilterActive] = useState<string>('all');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showSatisfactionModal, setShowSatisfactionModal] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [departments, setDepartments] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [satisfactionScore, setSatisfactionScore] = useState(5);
  const [formData, setFormData] = useState<FormData>({
    employee_name: '',
    employee_email: '',
    employee_department: '',
    employee_position: '',
    employee_start_date: '',
    risk_level: 'medium',
    risk_factors: [],
    notes: '',
  });

  useEffect(() => {
    fetchProfiles();
  }, [userProfile]);

  const fetchProfiles = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('employee_risk_profiles')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProfiles(data || []);

      // Extract unique departments
      const uniqueDepts = Array.from(
        new Set((data || []).map(p => p.employee_department).filter(Boolean))
      ) as string[];
      setDepartments(uniqueDepts.sort());
    } catch (error) {
      console.error('Error fetching profiles:', error);
      showToast('Profiller yüklenirken hata oluştu', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.tenant_id) return;

    if (!formData.employee_name || !formData.employee_email || !formData.employee_start_date) {
      showToast('Lütfen tüm gerekli alanları doldurun', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('employee_risk_profiles')
        .insert([
          {
            employee_name: formData.employee_name,
            employee_email: formData.employee_email,
            employee_department: formData.employee_department,
            employee_position: formData.employee_position,
            employee_start_date: formData.employee_start_date,
            risk_level: formData.risk_level,
            risk_factors: formData.risk_factors,
            satisfaction_history: [],
            interview_count: 0,
            last_interview_date: null,
            last_outcome: null,
            notes: formData.notes,
            is_active: true,
            tenant_id: userProfile.tenant_id,
            created_by: userProfile.id,
          },
        ]);

      if (error) throw error;

      showToast('Profil başarıyla oluşturuldu', 'success');
      resetForm();
      setShowNewModal(false);
      fetchProfiles();
    } catch (error) {
      console.error('Error creating profile:', error);
      showToast('Profil oluşturulurken hata oluştu', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.tenant_id || !editingId) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('employee_risk_profiles')
        .update({
          risk_level: formData.risk_level,
          risk_factors: formData.risk_factors,
          notes: formData.notes,
        })
        .eq('id', editingId)
        .eq('tenant_id', userProfile.tenant_id);

      if (error) throw error;

      showToast('Profil başarıyla güncellendi', 'success');
      resetForm();
      setShowEditModal(false);
      setEditingId(null);
      fetchProfiles();
    } catch (error) {
      console.error('Error updating profile:', error);
      showToast('Profil güncellenirken hata oluştu', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProfile = async (id: string) => {
    try {
      const { error } = await supabase
        .from('employee_risk_profiles')
        .delete()
        .eq('id', id);

      if (error) throw error;

      showToast('Profil başarıyla silindi', 'success');
      setShowDeleteConfirm(null);
      fetchProfiles();
    } catch (error) {
      console.error('Error deleting profile:', error);
      showToast('Profil silinirken hata oluştu', 'error');
    }
  };

  const handleAddSatisfactionScore = async (profileId: string) => {
    if (!userProfile?.tenant_id) return;

    try {
      const profile = profiles.find(p => p.id === profileId);
      if (!profile) return;

      const newHistory = [
        ...profile.satisfaction_history,
        {
          date: new Date().toISOString().split('T')[0],
          score: satisfactionScore,
        },
      ];

      const { error } = await supabase
        .from('employee_risk_profiles')
        .update({ satisfaction_history: newHistory })
        .eq('id', profileId)
        .eq('tenant_id', userProfile.tenant_id);

      if (error) throw error;

      showToast('Memnuniyet puanı eklendi', 'success');
      setSatisfactionScore(5);
      setShowSatisfactionModal(null);
      fetchProfiles();
    } catch (error) {
      console.error('Error adding satisfaction score:', error);
      showToast('Memnuniyet puanı eklenirken hata oluştu', 'error');
    }
  };

  const handleEditClick = (profile: RiskProfile) => {
    setFormData({
      employee_name: profile.employee_name,
      employee_email: profile.employee_email,
      employee_department: profile.employee_department,
      employee_position: profile.employee_position,
      employee_start_date: profile.employee_start_date,
      risk_level: profile.risk_level,
      risk_factors: profile.risk_factors,
      notes: profile.notes || '',
    });
    setEditingId(profile.id);
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormData({
      employee_name: '',
      employee_email: '',
      employee_department: '',
      employee_position: '',
      employee_start_date: '',
      risk_level: 'medium',
      risk_factors: [],
      notes: '',
    });
  };

  const toggleRiskFactor = (factor: string) => {
    setFormData(prev => ({
      ...prev,
      risk_factors: prev.risk_factors.includes(factor)
        ? prev.risk_factors.filter(f => f !== factor)
        : [...prev.risk_factors, factor],
    }));
  };

  const filteredProfiles = profiles.filter(profile => {
    const matchesSearch =
      profile.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      profile.employee_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      profile.employee_department.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRisk = filterRiskLevel === 'all' || profile.risk_level === filterRiskLevel;
    const matchesDept = filterDepartment === 'all' || profile.employee_department === filterDepartment;
    const matchesActive = filterActive === 'all' || (filterActive === 'active' ? profile.is_active : !profile.is_active);

    return matchesSearch && matchesRisk && matchesDept && matchesActive;
  });

  // Calculate risk distribution
  const riskDistribution = {
    low: profiles.filter(p => p.risk_level === 'low').length,
    medium: profiles.filter(p => p.risk_level === 'medium').length,
    high: profiles.filter(p => p.risk_level === 'high').length,
    critical: profiles.filter(p => p.risk_level === 'critical').length,
  };

  const totalRisk = Object.values(riskDistribution).reduce((a, b) => a + b, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Profiller yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Users className="w-8 h-8 text-slate-900" />
            <h1 className="text-3xl font-bold text-slate-900">Çalışan Risk Profilleri</h1>
          </div>
          <button
            onClick={() => {
              resetForm();
              setShowNewModal(true);
            }}
            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Yeni Profil
          </button>
        </div>

        {/* Risk Distribution Summary */}
        {totalRisk > 0 && (
          <div className="bg-white rounded-lg shadow p-6 mb-8">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Risk Seviyesi Dağılımı</h2>
            <div className="flex items-center gap-2 h-8 rounded-full overflow-hidden bg-gray-100">
              {riskDistribution.low > 0 && (
                <div
                  className="bg-green-500 h-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ width: `${(riskDistribution.low / totalRisk) * 100}%` }}
                  title={`Düşük: ${riskDistribution.low}`}
                >
                  {riskDistribution.low > 0 && riskDistribution.low}
                </div>
              )}
              {riskDistribution.medium > 0 && (
                <div
                  className="bg-yellow-500 h-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ width: `${(riskDistribution.medium / totalRisk) * 100}%` }}
                  title={`Orta: ${riskDistribution.medium}`}
                >
                  {riskDistribution.medium > 0 && riskDistribution.medium}
                </div>
              )}
              {riskDistribution.high > 0 && (
                <div
                  className="bg-orange-500 h-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ width: `${(riskDistribution.high / totalRisk) * 100}%` }}
                  title={`Yüksek: ${riskDistribution.high}`}
                >
                  {riskDistribution.high > 0 && riskDistribution.high}
                </div>
              )}
              {riskDistribution.critical > 0 && (
                <div
                  className="bg-red-500 h-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ width: `${(riskDistribution.critical / totalRisk) * 100}%` }}
                  title={`Kritik: ${riskDistribution.critical}`}
                >
                  {riskDistribution.critical > 0 && riskDistribution.critical}
                </div>
              )}
            </div>
            <div className="grid grid-cols-4 gap-4 mt-4">
              <div>
                <p className="text-sm text-gray-600">Düşük</p>
                <p className="text-2xl font-bold text-green-600">{riskDistribution.low}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Orta</p>
                <p className="text-2xl font-bold text-yellow-600">{riskDistribution.medium}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Yüksek</p>
                <p className="text-2xl font-bold text-orange-600">{riskDistribution.high}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Kritik</p>
                <p className="text-2xl font-bold text-red-600">{riskDistribution.critical}</p>
              </div>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Çalışan adı, email ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            />
          </div>
          <div>
            <select
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            >
              <option value="all">Tüm Departmanlar</option>
              {departments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>
          <div>
            <select
              value={filterRiskLevel}
              onChange={(e) => setFilterRiskLevel(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            >
              <option value="all">Tüm Risk Seviyeleri</option>
              <option value="low">Düşük</option>
              <option value="medium">Orta</option>
              <option value="high">Yüksek</option>
              <option value="critical">Kritik</option>
            </select>
          </div>
          <div>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="active">Aktif</option>
              <option value="inactive">İnaktif</option>
            </select>
          </div>
        </div>

        {/* Profiles Grid */}
        <div>
          {filteredProfiles.length === 0 ? (
            <div className="bg-white rounded-lg shadow flex flex-col items-center justify-center py-12 px-4">
              <Users className="w-12 h-12 text-gray-300 mb-4" />
              <p className="text-gray-500 text-lg">Henüz profil yok</p>
              <p className="text-gray-400 text-sm">Yeni bir profil oluşturmak için "Yeni Profil" düğmesine tıklayın</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProfiles.map((profile) => (
                <div key={profile.id} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow overflow-hidden">
                  {/* Card Header */}
                  <div className={`h-2 ${RISK_LEVEL_COLORS_BG[profile.risk_level]}`}></div>

                  <div className="p-6">
                    {/* Profile Info */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <User className="w-5 h-5 text-gray-400" />
                          <h3 className="text-lg font-bold text-slate-900">{profile.employee_name}</h3>
                        </div>
                        <p className="text-sm text-gray-600 mb-1">{profile.employee_email}</p>
                        <p className="text-sm text-gray-600">{profile.employee_position} - {profile.employee_department}</p>
                      </div>
                      <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full border ${RISK_LEVEL_COLORS[profile.risk_level]}`}>
                        {RISK_LEVEL_LABELS[profile.risk_level]}
                      </span>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 gap-3 mb-4 py-4 border-y border-gray-200">
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Mülakatlar</p>
                        <p className="text-2xl font-bold text-slate-900">{profile.interview_count}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Son Sonuç</p>
                        <p className="text-sm font-semibold text-gray-700">
                          {profile.last_outcome ? OUTCOME_LABELS[profile.last_outcome] : '-'}
                        </p>
                      </div>
                    </div>

                    {/* Last Interview Date */}
                    {profile.last_interview_date && (
                      <div className="flex items-center gap-2 text-sm text-gray-600 mb-4">
                        <Calendar className="w-4 h-4" />
                        <span>Son mülakat: {new Date(profile.last_interview_date).toLocaleDateString('tr-TR')}</span>
                      </div>
                    )}

                    {/* Risk Factors Preview */}
                    {profile.risk_factors.length > 0 && (
                      <div className="mb-4">
                        <p className="text-xs text-gray-600 font-medium mb-2">Risk Faktörleri:</p>
                        <div className="flex flex-wrap gap-2">
                          {profile.risk_factors.slice(0, 2).map((factor, idx) => (
                            <span key={idx} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                              {factor}
                            </span>
                          ))}
                          {profile.risk_factors.length > 2 && (
                            <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                              +{profile.risk_factors.length - 2}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 mb-4">
                      <button
                        onClick={() => setShowSatisfactionModal(profile.id)}
                        className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors text-sm font-medium"
                      >
                        <TrendingUp className="w-4 h-4" />
                        Memnuniyet
                      </button>
                      <button
                        onClick={() => handleEditClick(profile)}
                        className="p-2 hover:bg-blue-100 rounded-lg transition-colors"
                        title="Düzenle"
                      >
                        <Edit2 className="w-5 h-5 text-blue-600" />
                      </button>
                      <button
                        onClick={() => setShowDeleteConfirm(profile.id)}
                        className="p-2 hover:bg-red-100 rounded-lg transition-colors"
                        title="Sil"
                      >
                        <Trash2 className="w-5 h-5 text-red-600" />
                      </button>
                    </div>

                    {/* Expand/Collapse Button */}
                    <button
                      onClick={() => setExpandedId(expandedId === profile.id ? null : profile.id)}
                      className="w-full flex items-center justify-center gap-2 text-slate-900 hover:bg-gray-50 py-2 rounded-lg transition-colors text-sm font-medium"
                    >
                      {expandedId === profile.id ? (
                        <>
                          <ChevronUp className="w-4 h-4" />
                          Detayları Gizle
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" />
                          Detayları Göster
                        </>
                      )}
                    </button>

                    {/* Expanded Details */}
                    {expandedId === profile.id && (
                      <div className="mt-4 pt-4 border-t border-gray-200 space-y-4">
                        {/* All Risk Factors */}
                        {profile.risk_factors.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold text-gray-700 mb-2">Tüm Risk Faktörleri:</p>
                            <div className="flex flex-wrap gap-2">
                              {profile.risk_factors.map((factor, idx) => (
                                <span key={idx} className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded">
                                  {factor}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Satisfaction History Chart */}
                        {profile.satisfaction_history.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold text-gray-700 mb-2">Memnuniyet Tarihi:</p>
                            <div className="space-y-2">
                              {profile.satisfaction_history.map((entry, idx) => (
                                <div key={idx} className="flex items-center gap-2">
                                  <span className="text-xs text-gray-600 w-20">{new Date(entry.date).toLocaleDateString('tr-TR')}</span>
                                  <div className="flex-1 flex items-center gap-1">
                                    <div className="flex-1 bg-gray-200 rounded h-6 overflow-hidden">
                                      <div
                                        className="bg-gradient-to-r from-blue-400 to-blue-600 h-full flex items-center justify-end pr-1"
                                        style={{ width: `${(entry.score / 10) * 100}%` }}
                                      >
                                        {(entry.score / 10) * 100 > 20 && (
                                          <span className="text-xs font-bold text-white">{entry.score}/10</span>
                                        )}
                                      </div>
                                    </div>
                                    {(entry.score / 10) * 100 <= 20 && (
                                      <span className="text-xs font-bold text-gray-700 w-12">{entry.score}/10</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Notes */}
                        {profile.notes && (
                          <div>
                            <p className="text-sm font-semibold text-gray-700 mb-2">Notlar:</p>
                            <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded">{profile.notes}</p>
                          </div>
                        )}

                        {/* Employee Info */}
                        <div className="text-xs text-gray-500 space-y-1">
                          <p>İşe Başlama: {new Date(profile.employee_start_date).toLocaleDateString('tr-TR')}</p>
                          <p>Durum: {profile.is_active ? 'Aktif' : 'İnaktif'}</p>
                          <p>Oluşturulma: {new Date(profile.created_at).toLocaleDateString('tr-TR')}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* New/Edit Profile Modal */}
      {(showNewModal || showEditModal) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
              <h2 className="text-xl font-bold text-slate-900">
                {showEditModal ? 'Profili Düzenle' : 'Yeni Çalışan Profili'}
              </h2>
              <button
                onClick={() => {
                  setShowNewModal(false);
                  setShowEditModal(false);
                  setEditingId(null);
                  resetForm();
                }}
                className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-6 h-6 text-gray-500" />
              </button>
            </div>

            <form onSubmit={showEditModal ? handleUpdateProfile : handleCreateProfile} className="p-6 space-y-4">
              {!showEditModal && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Çalışan Adı *</label>
                      <input
                        type="text"
                        value={formData.employee_name}
                        onChange={(e) => setFormData({ ...formData, employee_name: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                        placeholder="Adı soyadı"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                      <input
                        type="email"
                        value={formData.employee_email}
                        onChange={(e) => setFormData({ ...formData, employee_email: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                        placeholder="email@ornek.com"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Departman</label>
                      <input
                        type="text"
                        value={formData.employee_department}
                        onChange={(e) => setFormData({ ...formData, employee_department: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                        placeholder="İnsan Kaynakları"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Pozisyon</label>
                      <input
                        type="text"
                        value={formData.employee_position}
                        onChange={(e) => setFormData({ ...formData, employee_position: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                        placeholder="Üst Yönetici"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">İşe Başlama Tarihi *</label>
                      <input
                        type="date"
                        value={formData.employee_start_date}
                        onChange={(e) => setFormData({ ...formData, employee_start_date: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Risk Seviyesi *</label>
                <select
                  value={formData.risk_level}
                  onChange={(e) => setFormData({ ...formData, risk_level: e.target.value as any })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                >
                  <option value="low">Düşük</option>
                  <option value="medium">Orta</option>
                  <option value="high">Yüksek</option>
                  <option value="critical">Kritik</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Risk Faktörleri</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {RISK_FACTORS.map((factor) => (
                    <label key={factor} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.risk_factors.includes(factor)}
                        onChange={() => toggleRiskFactor(factor)}
                        className="w-4 h-4 text-slate-900 border-gray-300 rounded focus:ring-slate-900"
                      />
                      <span className="text-sm text-gray-700">{factor}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notlar</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  rows={3}
                  placeholder="Ek notlar..."
                />
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewModal(false);
                    setShowEditModal(false);
                    setEditingId(null);
                    resetForm();
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Kaydediliyor...' : (showEditModal ? 'Güncelle' : 'Profil Oluştur')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Satisfaction Score Modal */}
      {showSatisfactionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-lg font-bold text-slate-900">Memnuniyet Puanı Ekle</h2>
              <button
                onClick={() => {
                  setShowSatisfactionModal(null);
                  setSatisfactionScore(5);
                }}
                className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-6 h-6 text-gray-500" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Puan (1-10)</label>
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={satisfactionScore}
                    onChange={(e) => setSatisfactionScore(parseInt(e.target.value))}
                    className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                  />
                  <span className="text-2xl font-bold text-slate-900 w-8 text-center">{satisfactionScore}</span>
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowSatisfactionModal(null);
                    setSatisfactionScore(5);
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={() => handleAddSatisfactionScore(showSatisfactionModal)}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  Kaydet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <AlertTriangle className="w-6 h-6 text-red-600" />
                <h3 className="text-lg font-bold text-slate-900">Profili Sil</h3>
              </div>
              <p className="text-gray-600 mb-6">Bu işlem geri alınamaz. Profili silmek istediğinizden emin misiniz?</p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteConfirm(null)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={() => handleDeleteProfile(showDeleteConfirm)}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Sil
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 space-y-2 z-40">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-lg text-sm font-medium text-white shadow-lg animate-fade-in ${
              toast.type === 'success' ? 'bg-green-600' :
              toast.type === 'error' ? 'bg-red-600' :
              'bg-blue-600'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
