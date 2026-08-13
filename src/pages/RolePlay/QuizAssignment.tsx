import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Send, Search, Loader2, Trash2, Calendar, Users, HelpCircle,
  CheckCircle, Clock, XCircle, AlertCircle, Filter, User, ChevronDown
} from 'lucide-react';

interface Quiz {
  id: string;
  title: string;
  question_count: number;
  passing_score: number;
  is_active: boolean;
}

interface UserOption {
  id: string;
  email: string;
  full_name: string | null;
}

interface Assignment {
  id: string;
  quiz_id: string;
  assigned_to: string;
  assigned_by: string;
  start_date: string;
  due_date: string | null;
  status: string;
  created_at: string;
}

export default function QuizAssignment() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const { user, userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [allUsers, setAllUsers] = useState<UserOption[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [selectedQuizId, setSelectedQuizId] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterQuiz, setFilterQuiz] = useState('all');

  useEffect(() => {
    if (userProfile?.tenant_id) loadData();
  }, [userProfile?.tenant_id]);

  const loadData = async () => {
    setLoading(true);
    const [quizRes, userRes, assignRes] = await Promise.all([
      supabase.from('quizzes').select('id, title, question_count, passing_score, is_active').eq('tenant_id', userProfile!.tenant_id).eq('is_active', true).order('title'),
      supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile!.tenant_id).order('full_name'),
      supabase.from('quiz_assignments').select('*').eq('tenant_id', userProfile!.tenant_id).order('created_at', { ascending: false }),
    ]);
    setQuizzes(quizRes.data || []);
    setAllUsers(userRes.data || []);
    setAssignments(assignRes.data || []);
    setLoading(false);
  };

  const toggleUser = (id: string) => {
    setSelectedUsers(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const selectAllFiltered = () => {
    const filtered = allUsers.filter(u =>
      !userSearch || u.full_name?.toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase())
    );
    setSelectedUsers(filtered.map(u => u.id));
  };

  const saveAssignment = async () => {
    if (!selectedQuizId || selectedUsers.length === 0 || !user || !userProfile) return;
    setSaving(true);

    const rows = selectedUsers.map(userId => ({
      tenant_id: userProfile.tenant_id,
      quiz_id: selectedQuizId,
      assigned_to: userId,
      assigned_by: user.id,
      start_date: new Date(startDate).toISOString(),
      due_date: dueDate ? new Date(dueDate + 'T23:59:59').toISOString() : null,
      status: new Date(startDate) <= new Date() ? 'available' : 'pending',
    }));

    await supabase.from('quiz_assignments').insert(rows);
    setSaving(false);
    setShowModal(false);
    setSelectedUsers([]);
    setSelectedQuizId('');
    loadData();
  };

  const deleteAssignment = async (id: string) => {
    if (!confirm(tr ? 'Bu atamayi silmek istediginize emin misiniz?' : 'Delete this assignment?')) return;
    await supabase.from('quiz_assignments').delete().eq('id', id);
    setAssignments(prev => prev.filter(a => a.id !== id));
  };

  const getUserName = (id: string) => {
    const u = allUsers.find(u => u.id === id);
    return u ? (u.full_name || u.email) : id.slice(0, 8);
  };

  const getQuizTitle = (id: string) => {
    return quizzes.find(q => q.id === id)?.title || id.slice(0, 8);
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { bg: string; icon: typeof CheckCircle; label: string }> = {
      pending: { bg: 'bg-slate-100 text-slate-600', icon: Clock, label: tr ? 'Beklemede' : 'Pending' },
      available: { bg: 'bg-sky-100 text-sky-700', icon: HelpCircle, label: tr ? 'Hazir' : 'Available' },
      in_progress: { bg: 'bg-amber-100 text-amber-700', icon: AlertCircle, label: tr ? 'Devam Ediyor' : 'In Progress' },
      completed: { bg: 'bg-emerald-100 text-emerald-700', icon: CheckCircle, label: tr ? 'Tamamlandi' : 'Completed' },
      expired: { bg: 'bg-red-100 text-red-600', icon: XCircle, label: tr ? 'Suresi Doldu' : 'Expired' },
    };
    const s = map[status] || map.pending;
    return (
      <span className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${s.bg}`}>
        <s.icon className="w-3 h-3" /> {s.label}
      </span>
    );
  };

  const filteredAssignments = assignments.filter(a => {
    if (filterStatus !== 'all' && a.status !== filterStatus) return false;
    if (filterQuiz !== 'all' && a.quiz_id !== filterQuiz) return false;
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Send className="w-6 h-6 text-sky-600" />
            {tr ? 'Quiz Atama' : 'Quiz Assignment'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr ? 'Quizleri kullanicilara tarih bazli atayin' : 'Assign quizzes to users with date scheduling'}
          </p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors">
            <Send className="w-4 h-4" />
            {tr ? 'Yeni Atama' : 'New Assignment'}
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <select value={filterQuiz} onChange={e => setFilterQuiz(e.target.value)}
          className="px-3 py-2.5 border border-slate-200 rounded-lg text-sm appearance-none bg-white focus:ring-2 focus:ring-sky-500">
          <option value="all">{tr ? 'Tum Quizler' : 'All Quizzes'}</option>
          {quizzes.map(q => (
            <option key={q.id} value={q.id}>{q.title}</option>
          ))}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="px-3 py-2.5 border border-slate-200 rounded-lg text-sm appearance-none bg-white focus:ring-2 focus:ring-sky-500">
          <option value="all">{tr ? 'Tum Durumlar' : 'All Statuses'}</option>
          <option value="pending">{tr ? 'Beklemede' : 'Pending'}</option>
          <option value="available">{tr ? 'Hazir' : 'Available'}</option>
          <option value="in_progress">{tr ? 'Devam Ediyor' : 'In Progress'}</option>
          <option value="completed">{tr ? 'Tamamlandi' : 'Completed'}</option>
          <option value="expired">{tr ? 'Suresi Doldu' : 'Expired'}</option>
        </select>
      </div>

      {filteredAssignments.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Send className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p className="text-sm">{tr ? 'Henuz atama yapilmamis' : 'No assignments yet'}</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider px-4 py-3">{tr ? 'Quiz' : 'Quiz'}</th>
                  <th className="text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider px-4 py-3">{tr ? 'Kullanici' : 'User'}</th>
                  <th className="text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider px-4 py-3">{tr ? 'Baslangic' : 'Start Date'}</th>
                  <th className="text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider px-4 py-3">{tr ? 'Bitis' : 'Due Date'}</th>
                  <th className="text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider px-4 py-3">{tr ? 'Durum' : 'Status'}</th>
                  {isAdmin && (
                    <th className="text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider px-4 py-3"></th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredAssignments.map(a => (
                  <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-slate-800">{getQuizTitle(a.quiz_id)}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{getUserName(a.assigned_to)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{new Date(a.start_date).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{a.due_date ? new Date(a.due_date).toLocaleDateString() : '-'}</td>
                    <td className="px-4 py-3">{statusBadge(a.status)}</td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => deleteAssignment(a.id)}
                          className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Yeni Quiz Atamasi' : 'New Quiz Assignment'}</h3>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">{tr ? 'Quiz Secin' : 'Select Quiz'} *</label>
                <select value={selectedQuizId} onChange={e => setSelectedQuizId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm appearance-none bg-white focus:ring-2 focus:ring-sky-500">
                  <option value="">{tr ? 'Quiz secin' : 'Choose a quiz'}</option>
                  {quizzes.map(q => (
                    <option key={q.id} value={q.id}>{q.title} ({q.question_count} {tr ? 'soru' : 'Q'})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    <Calendar className="w-3 h-3 inline mr-1" />
                    {tr ? 'Baslangic Tarihi' : 'Start Date'} *
                  </label>
                  <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    <Calendar className="w-3 h-3 inline mr-1" />
                    {tr ? 'Bitis Tarihi' : 'Due Date'}
                  </label>
                  <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                    min={startDate}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-slate-700">
                    {tr ? 'Kullanicilar' : 'Users'} * ({selectedUsers.length} {tr ? 'secili' : 'selected'})
                  </label>
                  <button onClick={selectAllFiltered} className="text-[10px] text-sky-600 hover:text-sky-700 font-medium">
                    {tr ? 'Tumunu Sec' : 'Select All'}
                  </button>
                </div>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input type="text" value={userSearch} onChange={e => setUserSearch(e.target.value)}
                    placeholder={tr ? 'Kullanici ara...' : 'Search users...'}
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-50">
                  {allUsers
                    .filter(u => !userSearch || u.full_name?.toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase()))
                    .map(u => (
                      <label key={u.id} className="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 cursor-pointer">
                        <input type="checkbox" checked={selectedUsers.includes(u.id)}
                          onChange={() => toggleUser(u.id)}
                          className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-slate-800 truncate">{u.full_name || u.email}</p>
                          {u.full_name && <p className="text-[10px] text-slate-400 truncate">{u.email}</p>}
                        </div>
                      </label>
                    ))}
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex items-center justify-end gap-3">
              <button onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 transition-colors">
                {tr ? 'Iptal' : 'Cancel'}
              </button>
              <button onClick={saveAssignment} disabled={!selectedQuizId || selectedUsers.length === 0 || saving}
                className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {tr ? 'Ata' : 'Assign'} ({selectedUsers.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
