import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { ClipboardList, Plus, Trash2, Calendar, AlertTriangle, User, CheckCircle, Clock, X, Search, Filter, ChevronDown } from 'lucide-react';

interface Assignment {
  id: string;
  title: string;
  description: string;
  employee_name: string;
  employee_department: string;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  assigned_to: string;
  due_date: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue' | 'cancelled';
  recording_id?: string | null;
  tenant_id: string;
  created_at: string;
  assigned_user?: {
    full_name: string;
    email: string;
  };
}

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface FormData {
  title: string;
  description: string;
  employee_name: string;
  employee_department: string;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  assigned_to: string;
  due_date: string;
}

const RISK_LEVEL_COLORS = {
  low: 'bg-green-100 text-green-800 border-green-200',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  critical: 'bg-red-100 text-red-800 border-red-200',
};

const STATUS_COLORS = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  in_progress: 'bg-blue-100 text-blue-800 border-blue-200',
  completed: 'bg-green-100 text-green-800 border-green-200',
  overdue: 'bg-red-100 text-red-800 border-red-200',
  cancelled: 'bg-gray-100 text-gray-800 border-gray-200',
};

const STATUS_ICONS = {
  pending: <Clock className="w-4 h-4" />,
  in_progress: <Clock className="w-4 h-4" />,
  completed: <CheckCircle className="w-4 h-4" />,
  overdue: <AlertTriangle className="w-4 h-4" />,
  cancelled: <X className="w-4 h-4" />,
};

const STATUS_LABELS = {
  pending: 'Beklemede',
  in_progress: 'Devam Ediyor',
  completed: 'Tamamlandı',
  overdue: 'Geçti',
  cancelled: 'İptal Edildi',
};

const RISK_LEVEL_LABELS = {
  low: 'Düşük',
  medium: 'Orta',
  high: 'Yüksek',
  critical: 'Kritik',
};

export default function Assignments() {
  const { user, userProfile, hasPermission } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterRiskLevel, setFilterRiskLevel] = useState<string>('all');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    title: '',
    description: '',
    employee_name: '',
    employee_department: '',
    risk_level: 'medium',
    assigned_to: '',
    due_date: '',
  });

  useEffect(() => {
    fetchAssignments();
    fetchUsers();
  }, [userProfile]);

  const fetchAssignments = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('recording_assignments')
        .select('*, assigned_user:user_profiles!recording_assignments_assigned_to_fkey(full_name, email)')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAssignments(data || []);
    } catch (error) {
      console.error('Error fetching assignments:', error);
      showToast('Görevler yüklenirken hata oluştu', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id, full_name, email')
        .eq('tenant_id', userProfile.tenant_id)
        .order('full_name');

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.tenant_id) {
      showToast('Tenant bilgisi bulunamadı', 'error');
      return;
    }
    if (!user?.id) {
      showToast('Oturum bilgisi bulunamadı, lütfen tekrar giriş yapın', 'error');
      return;
    }

    if (!formData.title || !formData.employee_name || !formData.assigned_to || !formData.due_date) {
      showToast('Lütfen tüm gerekli alanları doldurun', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('recording_assignments')
        .insert([
          {
            title: formData.title,
            description: formData.description || null,
            employee_name: formData.employee_name,
            employee_department: formData.employee_department || null,
            risk_level: formData.risk_level,
            assigned_to: formData.assigned_to,
            assigned_by: user.id,
            due_date: formData.due_date,
            status: 'pending',
            tenant_id: userProfile.tenant_id,
          },
        ]);

      if (error) throw error;

      showToast('Görev başarıyla oluşturuldu', 'success');
      setFormData({
        title: '',
        description: '',
        employee_name: '',
        employee_department: '',
        risk_level: 'medium',
        assigned_to: '',
        due_date: '',
      });
      setShowNewModal(false);
      fetchAssignments();
    } catch (error) {
      console.error('Error creating assignment:', error);
      const message = error instanceof Error ? error.message : String(error);
      showToast(`Görev oluşturulamadı: ${message}`, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    try {
      const { error } = await supabase
        .from('recording_assignments')
        .delete()
        .eq('id', id);

      if (error) throw error;

      showToast('Görev başarıyla silindi', 'success');
      setShowDeleteConfirm(null);
      fetchAssignments();
    } catch (error) {
      console.error('Error deleting assignment:', error);
      showToast('Görev silinirken hata oluştu', 'error');
    }
  };

  const handleMarkComplete = async (id: string, recordingId?: string | null) => {
    try {
      const updateData: Record<string, unknown> = { status: 'completed' };
      if (recordingId) {
        updateData.recording_id = recordingId;
      }

      const { error } = await supabase
        .from('recording_assignments')
        .update(updateData)
        .eq('id', id);

      if (error) throw error;

      showToast('Görev tamamlandı olarak işaretlendi', 'success');
      fetchAssignments();
    } catch (error) {
      console.error('Error updating assignment:', error);
      showToast('Görev güncellenirken hata oluştu', 'error');
    }
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('recording_assignments')
        .update({ status: newStatus })
        .eq('id', id);

      if (error) throw error;

      showToast('Durum başarıyla güncellendi', 'success');
      fetchAssignments();
    } catch (error) {
      console.error('Error updating status:', error);
      showToast('Durum güncellenirken hata oluştu', 'error');
    }
  };

  const filteredAssignments = assignments.filter(assignment => {
    const matchesSearch =
      assignment.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      assignment.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      assignment.employee_department.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = filterStatus === 'all' || assignment.status === filterStatus;
    const matchesRisk = filterRiskLevel === 'all' || assignment.risk_level === filterRiskLevel;

    return matchesSearch && matchesStatus && matchesRisk;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Görevler yükleniyor...</p>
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
            <ClipboardList className="w-8 h-8 text-slate-900" />
            <h1 className="text-3xl font-bold text-slate-900">Mülakat Kaydı Görevleri</h1>
          </div>
          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Yeni Görev
          </button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Çalışan adı, başlık ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            />
          </div>
          <div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="pending">Beklemede</option>
              <option value="in_progress">Devam Ediyor</option>
              <option value="completed">Tamamlandı</option>
              <option value="overdue">Geçti</option>
              <option value="cancelled">İptal Edildi</option>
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
          {filteredAssignments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4">
              <ClipboardList className="w-12 h-12 text-gray-300 mb-4" />
              <p className="text-gray-500 text-lg">Henüz görev yok</p>
              <p className="text-gray-400 text-sm">Yeni bir görev oluşturmak için "Yeni Görev" düğmesine tıklayın</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Çalışan</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Departman</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Risk Seviyesi</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Görev</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Atanan</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Son Tarih</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Durum</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredAssignments.map((assignment) => (
                    <tr key={assignment.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="text-sm font-medium text-gray-900">{assignment.employee_name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{assignment.employee_department}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full border ${RISK_LEVEL_COLORS[assignment.risk_level]}`}>
                          {RISK_LEVEL_LABELS[assignment.risk_level]}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm">
                          <p className="font-medium text-gray-900">{assignment.title}</p>
                          <p className="text-gray-500 truncate max-w-xs">{assignment.description}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{assignment.assigned_user?.full_name}</div>
                        <div className="text-xs text-gray-500">{assignment.assigned_user?.email}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-sm text-gray-600">
                          <Calendar className="w-4 h-4" />
                          {new Date(assignment.due_date).toLocaleDateString('tr-TR')}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <select
                          value={assignment.status}
                          onChange={(e) => handleStatusChange(assignment.id, e.target.value)}
                          className={`px-3 py-1 text-xs font-semibold rounded-full border cursor-pointer ${STATUS_COLORS[assignment.status]}`}
                        >
                          <option value="pending">{STATUS_LABELS.pending}</option>
                          <option value="in_progress">{STATUS_LABELS.in_progress}</option>
                          <option value="completed">{STATUS_LABELS.completed}</option>
                          <option value="overdue">{STATUS_LABELS.overdue}</option>
                          <option value="cancelled">{STATUS_LABELS.cancelled}</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {assignment.status !== 'completed' && (
                            <button
                              onClick={() => handleMarkComplete(assignment.id, assignment.recording_id)}
                              className="p-2 hover:bg-green-100 rounded-lg transition-colors"
                              title="Tamamla"
                            >
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            </button>
                          )}
                          <button
                            onClick={() => setShowDeleteConfirm(assignment.id)}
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

      {/* New Assignment Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-slate-900">Yeni Mülakat Kaydı Görevi</h2>
              <button
                onClick={() => setShowNewModal(false)}
                className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-6 h-6 text-gray-500" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Görev Başlığı *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="Mülakat kaydı çek"
                  />
                </div>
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Atanan Kişi *</label>
                  <select
                    value={formData.assigned_to}
                    onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  >
                    <option value="">Kişi seçiniz</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Son Tarih *</label>
                  <input
                    type="date"
                    value={formData.due_date}
                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Açıklama</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  rows={3}
                  placeholder="Görev hakkında ek bilgi..."
                />
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Oluşturuluyor...' : 'Görev Oluştur'}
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
                <h3 className="text-lg font-bold text-slate-900">Görevi Sil</h3>
              </div>
              <p className="text-gray-600 mb-6">Bu işlem geri alınamaz. Görevi silmek istediğinizden emin misiniz?</p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteConfirm(null)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={() => handleDeleteAssignment(showDeleteConfirm)}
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
