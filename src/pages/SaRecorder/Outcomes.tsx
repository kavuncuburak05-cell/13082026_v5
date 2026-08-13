import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { BarChart3, Plus, Trash2, Calendar, AlertTriangle, User, CheckCircle, Clock, X, Search, Filter, CreditCard as Edit2, TrendingUp } from 'lucide-react';

interface Outcome {
  id: string;
  tenant_id: string;
  recording_id?: string | null;
  assignment_id?: string | null;
  employee_name: string;
  employee_department: string;
  employee_email: string;
  interview_date: string;
  interviewer_id?: string | null;
  outcome: 'stayed' | 'left' | 'pending' | 'probation';
  outcome_date?: string | null;
  retention_days?: number | null;
  satisfaction_score?: number | null;
  notes?: string | null;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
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
  employee_department: string;
  employee_email: string;
  interview_date: string;
  outcome: 'stayed' | 'left' | 'pending' | 'probation';
  outcome_date: string;
  satisfaction_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  notes: string;
}

const OUTCOME_COLORS = {
  stayed: 'bg-green-100 text-green-800 border-green-200',
  left: 'bg-red-100 text-red-800 border-red-200',
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  probation: 'bg-blue-100 text-blue-800 border-blue-200',
};

const OUTCOME_LABELS = {
  stayed: 'Kaldı',
  left: 'Ayrıldı',
  pending: 'Beklemede',
  probation: 'Deneme Süresi',
};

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

const OUTCOME_ICONS = {
  stayed: <CheckCircle className="w-4 h-4" />,
  left: <AlertTriangle className="w-4 h-4" />,
  pending: <Clock className="w-4 h-4" />,
  probation: <TrendingUp className="w-4 h-4" />,
};

export default function Outcomes() {
  const { userProfile } = useAuth();
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterOutcome, setFilterOutcome] = useState<string>('all');
  const [filterRiskLevel, setFilterRiskLevel] = useState<string>('all');
  const [filterDepartment, setFilterDepartment] = useState<string>('all');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [departments, setDepartments] = useState<string[]>([]);
  const [formData, setFormData] = useState<FormData>({
    employee_name: '',
    employee_department: '',
    employee_email: '',
    interview_date: '',
    outcome: 'pending',
    outcome_date: '',
    satisfaction_score: 5,
    risk_level: 'medium',
    notes: '',
  });

  useEffect(() => {
    fetchOutcomes();
  }, [userProfile]);

  const fetchOutcomes = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('interview_outcomes')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOutcomes(data || []);

      // Extract unique departments
      const uniqueDepts = Array.from(
        new Set((data || []).map(o => o.employee_department).filter(Boolean))
      ) as string[];
      setDepartments(uniqueDepts.sort());
    } catch (error) {
      console.error('Error fetching outcomes:', error);
      showToast('Sonuçlar yüklenirken hata oluştu', 'error');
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

  const calculateRetentionDays = (interviewDate: string, outcomeDate: string) => {
    if (!interviewDate || !outcomeDate) return null;
    const interview = new Date(interviewDate);
    const outcome = new Date(outcomeDate);
    const days = Math.floor((outcome.getTime() - interview.getTime()) / (1000 * 60 * 60 * 24));
    return days >= 0 ? days : null;
  };

  const handleCreateOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.tenant_id) return;

    if (!formData.employee_name || !formData.employee_email || !formData.interview_date) {
      showToast('Lütfen tüm gerekli alanları doldurun', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      let retentionDays = null;
      if (formData.outcome !== 'pending' && formData.outcome_date) {
        retentionDays = calculateRetentionDays(formData.interview_date, formData.outcome_date);
      }

      const { error } = await supabase
        .from('interview_outcomes')
        .insert([
          {
            employee_name: formData.employee_name,
            employee_department: formData.employee_department,
            employee_email: formData.employee_email,
            interview_date: formData.interview_date,
            outcome: formData.outcome,
            outcome_date: formData.outcome !== 'pending' ? formData.outcome_date : null,
            retention_days: retentionDays,
            satisfaction_score: formData.satisfaction_score,
            risk_level: formData.risk_level,
            notes: formData.notes,
            tenant_id: userProfile.tenant_id,
          },
        ]);

      if (error) throw error;

      showToast('Sonuç başarıyla oluşturuldu', 'success');
      resetForm();
      setShowNewModal(false);
      fetchOutcomes();
    } catch (error) {
      console.error('Error creating outcome:', error);
      showToast('Sonuç oluşturulurken hata oluştu', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.tenant_id || !editingId) return;

    setIsSubmitting(true);
    try {
      let retentionDays = null;
      if (formData.outcome !== 'pending' && formData.outcome_date) {
        retentionDays = calculateRetentionDays(formData.interview_date, formData.outcome_date);
      }

      const { error } = await supabase
        .from('interview_outcomes')
        .update({
          employee_name: formData.employee_name,
          employee_department: formData.employee_department,
          employee_email: formData.employee_email,
          interview_date: formData.interview_date,
          outcome: formData.outcome,
          outcome_date: formData.outcome !== 'pending' ? formData.outcome_date : null,
          retention_days: retentionDays,
          satisfaction_score: formData.satisfaction_score,
          risk_level: formData.risk_level,
          notes: formData.notes,
        })
        .eq('id', editingId)
        .eq('tenant_id', userProfile.tenant_id);

      if (error) throw error;

      showToast('Sonuç başarıyla güncellendi', 'success');
      resetForm();
      setShowEditModal(false);
      setEditingId(null);
      fetchOutcomes();
    } catch (error) {
      console.error('Error updating outcome:', error);
      showToast('Sonuç güncellenirken hata oluştu', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteOutcome = async (id: string) => {
    try {
      const { error } = await supabase
        .from('interview_outcomes')
        .delete()
        .eq('id', id);

      if (error) throw error;

      showToast('Sonuç başarıyla silindi', 'success');
      setShowDeleteConfirm(null);
      fetchOutcomes();
    } catch (error) {
      console.error('Error deleting outcome:', error);
      showToast('Sonuç silinirken hata oluştu', 'error');
    }
  };

  const handleEditClick = (outcome: Outcome) => {
    setFormData({
      employee_name: outcome.employee_name,
      employee_department: outcome.employee_department,
      employee_email: outcome.employee_email,
      interview_date: outcome.interview_date,
      outcome: outcome.outcome,
      outcome_date: outcome.outcome_date || '',
      satisfaction_score: outcome.satisfaction_score || 5,
      risk_level: outcome.risk_level,
      notes: outcome.notes || '',
    });
    setEditingId(outcome.id);
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormData({
      employee_name: '',
      employee_department: '',
      employee_email: '',
      interview_date: '',
      outcome: 'pending',
      outcome_date: '',
      satisfaction_score: 5,
      risk_level: 'medium',
      notes: '',
    });
  };

  const filteredOutcomes = outcomes.filter(outcome => {
    const matchesSearch =
      outcome.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      outcome.employee_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      outcome.employee_department.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesOutcome = filterOutcome === 'all' || outcome.outcome === filterOutcome;
    const matchesRisk = filterRiskLevel === 'all' || outcome.risk_level === filterRiskLevel;
    const matchesDept = filterDepartment === 'all' || outcome.employee_department === filterDepartment;

    return matchesSearch && matchesOutcome && matchesRisk && matchesDept;
  });

  // Calculate stats
  const stats = {
    total: outcomes.length,
    stayed: outcomes.filter(o => o.outcome === 'stayed').length,
    left: outcomes.filter(o => o.outcome === 'left').length,
    pending: outcomes.filter(o => o.outcome === 'pending').length,
    completed: outcomes.filter(o => o.outcome !== 'pending').length,
  };

  const successRate = stats.completed > 0
    ? Math.round((stats.stayed / stats.completed) * 100)
    : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Sonuçlar yükleniyor...</p>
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
            <BarChart3 className="w-8 h-8 text-slate-900" />
            <h1 className="text-3xl font-bold text-slate-900">Mülakat Sonuçları</h1>
          </div>
          <button
            onClick={() => {
              resetForm();
              setShowNewModal(true);
            }}
            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Yeni Sonuç
          </button>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-slate-900">
            <p className="text-gray-600 text-sm font-medium">Toplam Sonuç</p>
            <p className="text-3xl font-bold text-slate-900 mt-2">{stats.total}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-green-500">
            <p className="text-gray-600 text-sm font-medium">Kaldı</p>
            <p className="text-3xl font-bold text-green-600 mt-2">{stats.stayed}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-red-500">
            <p className="text-gray-600 text-sm font-medium">Ayrıldı</p>
            <p className="text-3xl font-bold text-red-600 mt-2">{stats.left}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-yellow-500">
            <p className="text-gray-600 text-sm font-medium">Beklemede</p>
            <p className="text-3xl font-bold text-yellow-600 mt-2">{stats.pending}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-blue-500">
            <p className="text-gray-600 text-sm font-medium">Başarı Oranı</p>
            <p className="text-3xl font-bold text-blue-600 mt-2">{successRate}%</p>
          </div>
        </div>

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
              value={filterOutcome}
              onChange={(e) => setFilterOutcome(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            >
              <option value="all">Tüm Sonuçlar</option>
              <option value="stayed">Kaldı</option>
              <option value="left">Ayrıldı</option>
              <option value="pending">Beklemede</option>
              <option value="probation">Deneme Süresi</option>
            </select>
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
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {filteredOutcomes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4">
              <BarChart3 className="w-12 h-12 text-gray-300 mb-4" />
              <p className="text-gray-500 text-lg">Henüz sonuç yok</p>
              <p className="text-gray-400 text-sm">Yeni bir sonuç oluşturmak için "Yeni Sonuç" düğmesine tıklayın</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Çalışan</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Departman</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Mülakat Tarihi</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Sonuç</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Risk</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Memnuniyet</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Kalış (Gün)</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredOutcomes.map((outcome) => (
                    <tr key={outcome.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <div>
                            <p className="text-sm font-medium text-gray-900">{outcome.employee_name}</p>
                            <p className="text-xs text-gray-500">{outcome.employee_email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{outcome.employee_department}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-sm text-gray-600">
                          <Calendar className="w-4 h-4" />
                          {new Date(outcome.interview_date).toLocaleDateString('tr-TR')}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full border ${OUTCOME_COLORS[outcome.outcome]}`}>
                          <span className="flex items-center gap-1">
                            {OUTCOME_ICONS[outcome.outcome]}
                            {OUTCOME_LABELS[outcome.outcome]}
                          </span>
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full border ${RISK_LEVEL_COLORS[outcome.risk_level]}`}>
                          {RISK_LEVEL_LABELS[outcome.risk_level]}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm">
                          {outcome.satisfaction_score ? (
                            <div className="flex items-center gap-1">
                              <span className="font-semibold text-gray-900">{outcome.satisfaction_score}</span>
                              <span className="text-gray-500">/10</span>
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {outcome.retention_days !== null ? (
                          <span className="font-semibold">{outcome.retention_days} gün</span>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEditClick(outcome)}
                            className="p-2 hover:bg-blue-100 rounded-lg transition-colors"
                            title="Düzenle"
                          >
                            <Edit2 className="w-4 h-4 text-blue-600" />
                          </button>
                          <button
                            onClick={() => setShowDeleteConfirm(outcome.id)}
                            className="p-2 hover:bg-red-100 rounded-lg transition-colors"
                            title="Sil"
                          >
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* New/Edit Outcome Modal */}
      {(showNewModal || showEditModal) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
              <h2 className="text-xl font-bold text-slate-900">
                {showEditModal ? 'Sonucu Düzenle' : 'Yeni Mülakat Sonucu'}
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

            <form onSubmit={showEditModal ? handleUpdateOutcome : handleCreateOutcome} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Çalışan Adı *</label>
                  <input
                    type="text"
                    value={formData.employee_name}
                    onChange={(e) => setFormData({ ...formData, employee_name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="Çalışan adı giriniz"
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mülakat Tarihi *</label>
                  <input
                    type="date"
                    value={formData.interview_date}
                    onChange={(e) => setFormData({ ...formData, interview_date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sonuç *</label>
                  <select
                    value={formData.outcome}
                    onChange={(e) => setFormData({ ...formData, outcome: e.target.value as any })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  >
                    <option value="pending">Beklemede</option>
                    <option value="stayed">Kaldı</option>
                    <option value="left">Ayrıldı</option>
                    <option value="probation">Deneme Süresi</option>
                  </select>
                </div>
                {formData.outcome !== 'pending' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Sonuç Tarihi *</label>
                    <input
                      type="date"
                      value={formData.outcome_date}
                      onChange={(e) => setFormData({ ...formData, outcome_date: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    />
                  </div>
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Memnuniyet Puanı (1-10)</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={formData.satisfaction_score}
                    onChange={(e) => setFormData({ ...formData, satisfaction_score: parseInt(e.target.value) || 5 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  />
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
                  {isSubmitting ? 'Kaydediliyor...' : (showEditModal ? 'Güncelle' : 'Sonuç Oluştur')}
                </button>
              </div>
            </form>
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
                <h3 className="text-lg font-bold text-slate-900">Sonucu Sil</h3>
              </div>
              <p className="text-gray-600 mb-6">Bu işlem geri alınamaz. Sonucu silmek istediğinizden emin misiniz?</p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteConfirm(null)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={() => handleDeleteOutcome(showDeleteConfirm)}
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
