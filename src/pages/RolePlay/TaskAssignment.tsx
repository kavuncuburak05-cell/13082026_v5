import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import * as XLSX from 'xlsx';
import {
  Bot, Users, Send, X, Loader2, Calendar, Clock, AlertTriangle,
  ChevronDown, Search, CheckCircle2, Circle, UserCheck, Trash2,
  Plus, Filter, ArrowRight, Timer, Upload
} from 'lucide-react';
import Pagination from '../../components/Pagination';

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
  description: string;
  platform: string;
  voice: string;
  voice_provider: string;
  model: string;
  provider: string;
  status: string;
  language: string;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
}

interface Assignment {
  id: string;
  tenant_id: string;
  agent_id: string;
  assigned_to: string;
  assigned_by: string;
  title: string;
  description: string;
  due_date: string | null;
  duration_minutes: number | null;
  status: string;
  created_at: string;
}

export default function TaskAssignment() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const tr = language === 'tr';
  const canCreate = hasPermission('roleplay.task_assignment.create');
  const canDelete = hasPermission('roleplay.task_assignment.delete');

  const [agents, setAgents] = useState<Agent[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [assignmentDescription, setAssignmentDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [agentSearch, setAgentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    if (userProfile?.tenant_id) {
      fetchData();
    }
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [agentsRes, usersRes, assignmentsRes] = await Promise.all([
        supabase
          .from('ai_agents')
          .select('id, name, name_tr, description, platform, voice, voice_provider, model, provider, status, language')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('status', 'active')
          .order('name', { ascending: true }),
        supabase
          .from('user_profiles')
          .select('id, email, full_name, role')
          .eq('tenant_id', userProfile.tenant_id)
          .order('full_name', { ascending: true }),
        supabase
          .from('roleplay_assignments')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false })
      ]);

      if (agentsRes.error) throw agentsRes.error;
      if (usersRes.error) throw usersRes.error;
      if (assignmentsRes.error) throw assignmentsRes.error;

      setAgents(agentsRes.data || []);
      setUsers(usersRes.data || []);
      setAssignments(assignmentsRes.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Veri yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAgent = (agent: Agent) => {
    setSelectedAgent(agent);
    setAssignmentTitle(tr ? `${agent.name_tr || agent.name} Mülakatı` : `${agent.name} Interview`);
    setShowAssignModal(true);
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUsers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const excelInputRef = useRef<HTMLInputElement>(null);
  const [excelMatchInfo, setExcelMatchInfo] = useState<{ matched: number; total: number } | null>(null);

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const data = evt.target?.result;
      if (!data) return;
      const workbook = XLSX.read(data, { type: 'binary' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

      const emails = new Set<string>();
      rows.forEach(row => {
        if (Array.isArray(row)) {
          row.forEach(cell => {
            if (typeof cell === 'string' && cell.includes('@')) {
              emails.add(cell.trim().toLowerCase());
            }
          });
        }
      });

      const matchedIds: string[] = [];
      users.forEach(u => {
        if (emails.has(u.email.toLowerCase())) {
          matchedIds.push(u.id);
        }
      });

      setSelectedUsers(prev => {
        const combined = new Set([...prev, ...matchedIds]);
        return Array.from(combined);
      });

      setExcelMatchInfo({ matched: matchedIds.length, total: emails.size });
      setTimeout(() => setExcelMatchInfo(null), 5000);
    };
    reader.readAsBinaryString(file);
    if (excelInputRef.current) excelInputRef.current.value = '';
  };

  const handleAssign = async () => {
    if (!selectedAgent || selectedUsers.length === 0 || !user || !userProfile?.tenant_id) return;
    if (!assignmentTitle.trim()) {
      setError(tr ? 'Görev başlığını giriniz' : 'Please enter a task title');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const parsedDuration = durationMinutes ? parseInt(durationMinutes, 10) : null;
      const rows = selectedUsers.map(userId => ({
        tenant_id: userProfile.tenant_id,
        agent_id: selectedAgent.id,
        assigned_to: userId,
        assigned_by: user.id,
        title: assignmentTitle.trim(),
        description: assignmentDescription.trim(),
        due_date: dueDate || null,
        duration_minutes: parsedDuration && parsedDuration > 0 ? parsedDuration : null,
        status: 'pending',
      }));

      const { error: insertError } = await supabase.from('roleplay_assignments').insert(rows);
      if (insertError) throw insertError;

      // Send email notification to assigned users (fire-and-forget)
      supabase.functions.invoke('send-assignment-notification', {
        body: {
          assignedUserIds: selectedUsers,
          title: assignmentTitle.trim(),
          description: assignmentDescription.trim() || undefined,
          dueDate: dueDate || undefined,
          durationMinutes: parsedDuration && parsedDuration > 0 ? parsedDuration : undefined,
          agentName: tr && selectedAgent.name_tr ? selectedAgent.name_tr : selectedAgent.name,
          type: 'roleplay',
        },
      }).catch(() => {});

      setSuccess(tr
        ? `${selectedUsers.length} kullanıcıya görev başarıyla atandı`
        : `Task assigned to ${selectedUsers.length} user(s) successfully`);
      setTimeout(() => setSuccess(null), 4000);

      setShowAssignModal(false);
      setSelectedAgent(null);
      setSelectedUsers([]);
      setAssignmentTitle('');
      setAssignmentDescription('');
      setDueDate('');
      setDurationMinutes('');
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görev atanırken hata oluştu');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    try {
      const { error: deleteError } = await supabase.from('roleplay_assignments').delete().eq('id', id);
      if (deleteError) throw deleteError;
      setAssignments(prev => prev.filter(a => a.id !== id));
      setSuccess(tr ? 'Görev silindi' : 'Assignment deleted');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Silinirken hata oluştu');
    }
  };

  const filteredAgents = agents.filter(a => {
    const name = (tr ? a.name_tr || a.name : a.name).toLowerCase();
    return !agentSearch || name.includes(agentSearch.toLowerCase()) || a.description?.toLowerCase().includes(agentSearch.toLowerCase());
  });

  const filteredAssignments = assignments.filter(a =>
    statusFilter === 'all' || a.status === statusFilter
  );

  const totalPages = Math.ceil(filteredAssignments.length / itemsPerPage);
  const paginatedAssignments = filteredAssignments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => { setCurrentPage(1); }, [statusFilter]);

  const getUserName = (userId: string) => {
    const u = users.find(u => u.id === userId);
    return u?.full_name || u?.email || userId;
  };

  const getAgentName = (agentId: string) => {
    const a = agents.find(a => a.id === agentId);
    return tr ? (a?.name_tr || a?.name || agentId) : (a?.name || agentId);
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700 border-amber-200',
      in_progress: 'bg-sky-100 text-sky-700 border-sky-200',
      completed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
      expired: 'bg-red-100 text-red-700 border-red-200',
    };
    const labels: Record<string, string> = {
      pending: tr ? 'Bekliyor' : 'Pending',
      in_progress: tr ? 'Devam Ediyor' : 'In Progress',
      completed: tr ? 'Tamamlandı' : 'Completed',
      expired: tr ? 'Süresi Doldu' : 'Expired',
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${styles[status] || styles.pending}`}>
        {labels[status] || status}
      </span>
    );
  };

  const filteredModalUsers = users.filter(u => {
    if (!userSearch) return true;
    const search = userSearch.toLowerCase();
    return (u.full_name?.toLowerCase().includes(search) || u.email.toLowerCase().includes(search));
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Görev Atama' : 'Task Assignment'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr
              ? 'Senaryolardaki asistanları seçerek kullanıcılara mülakat görevi atayın'
              : 'Select agents from scenarios and assign interview tasks to users'}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span className="text-red-700 text-sm">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
        </div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
          <span className="text-emerald-700 text-sm">{success}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Bot className="w-5 h-5 text-sky-600" />
            {tr ? 'Aktif Senaryolar' : 'Active Scenarios'}
          </h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder={tr ? 'Senaryo ara...' : 'Search scenarios...'}
              value={agentSearch}
              onChange={(e) => setAgentSearch(e.target.value)}
              className="pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none w-64"
            />
          </div>
        </div>

        {filteredAgents.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Bot className="w-7 h-7 text-slate-400" />
            </div>
            <h3 className="text-base font-bold text-slate-700 mb-1">{tr ? 'Senaryo Bulunamadı' : 'No Scenarios Found'}</h3>
            <p className="text-sm text-slate-400">{tr ? 'Öncelikle Senaryolar sayfasından bir senaryo oluşturun' : 'Create a scenario from the Scenarios page first'}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-5">
            {filteredAgents.map(agent => (
              <div
                key={agent.id}
                className="group relative bg-white rounded-xl border border-slate-200 hover:border-sky-300 hover:shadow-lg transition-all duration-200 overflow-hidden"
              >
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                        <Bot className="w-5 h-5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 text-sm truncate">
                          {tr ? (agent.name_tr || agent.name) : agent.name}
                        </h3>
                      </div>
                    </div>
                  </div>

                  {agent.description && (
                    <p className="text-xs text-slate-500 line-clamp-2 mb-4 leading-relaxed">{agent.description}</p>
                  )}

                  {canCreate && (
                    <button
                      onClick={() => handleSelectAgent(agent)}
                      className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-sky-600 to-cyan-500 text-white py-2.5 rounded-lg hover:from-sky-700 hover:to-cyan-600 transition-all text-sm font-semibold shadow-sm group-hover:shadow-md"
                    >
                      <UserCheck className="w-4 h-4" />
                      {tr ? 'Görev Ata' : 'Assign Task'}
                      <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity -ml-1" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-amber-600" />
            {tr ? 'Atanan Görevler' : 'Assigned Tasks'}
            <span className="text-sm font-normal text-slate-400 ml-1">({filteredAssignments.length})</span>
          </h2>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
            >
              <option value="all">{tr ? 'Tümü' : 'All'}</option>
              <option value="pending">{tr ? 'Bekliyor' : 'Pending'}</option>
              <option value="in_progress">{tr ? 'Devam Ediyor' : 'In Progress'}</option>
              <option value="completed">{tr ? 'Tamamlandı' : 'Completed'}</option>
              <option value="expired">{tr ? 'Süresi Doldu' : 'Expired'}</option>
            </select>
          </div>
        </div>

        {filteredAssignments.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-7 h-7 text-slate-400" />
            </div>
            <h3 className="text-base font-bold text-slate-700 mb-1">
              {tr ? 'Henüz görev atanmadı' : 'No tasks assigned yet'}
            </h3>
            <p className="text-sm text-slate-400">
              {tr ? 'Yukarıdaki asistanlardan birini seçerek görev atayın' : 'Select an agent above to assign a task'}
            </p>
          </div>
        ) : (
          <>
          <div className="divide-y divide-slate-100">
            {paginatedAssignments.map(assignment => (
              <div key={assignment.id} className="px-5 py-4 hover:bg-slate-50 transition-all flex items-center gap-4">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4.5 h-4.5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-bold text-slate-900 truncate">{assignment.title}</span>
                    {getStatusBadge(assignment.status)}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {getUserName(assignment.assigned_to)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Bot className="w-3 h-3" />
                      {getAgentName(assignment.agent_id)}
                    </span>
                    {assignment.due_date && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(assignment.due_date).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}
                      </span>
                    )}
                    {assignment.duration_minutes && (
                      <span className="flex items-center gap-1">
                        <Timer className="w-3 h-3" />
                        {assignment.duration_minutes} {tr ? 'dk' : 'min'}
                      </span>
                    )}
                  </div>
                </div>
                {canDelete && (
                  <button
                    onClick={() => handleDeleteAssignment(assignment.id)}
                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {filteredAssignments.length > 0 && (
            <div className="px-5 pb-3">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredAssignments.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
                itemsPerPageOptions={[10, 20, 50]}
                labelTotal={tr ? 'görev' : 'tasks'}
                labelPerPage={tr ? 'Sayfa başına:' : 'Per page:'}
              />
            </div>
          )}
          </>
        )}
      </div>

      {showAssignModal && selectedAgent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{tr ? 'Görev Ata' : 'Assign Task'}</h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  {tr ? (selectedAgent.name_tr || selectedAgent.name) : selectedAgent.name}
                </p>
              </div>
              <button onClick={() => setShowAssignModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-all">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{tr ? 'Görev Başlığı' : 'Task Title'} *</label>
                <input
                  type="text"
                  value={assignmentTitle}
                  onChange={(e) => setAssignmentTitle(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  placeholder={tr ? 'Örnek: Satış Simülasyonu' : 'Example: Sales Simulation'}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{tr ? 'Açıklama' : 'Description'}</label>
                <textarea
                  value={assignmentDescription}
                  onChange={(e) => setAssignmentDescription(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none"
                  rows={2}
                  placeholder={tr ? 'Görev hakkında açıklama...' : 'Description about the task...'}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">{tr ? 'Son Tarih' : 'Due Date'}</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5 text-slate-400" />
                    {tr ? 'Süre (dk)' : 'Duration (min)'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                    placeholder={tr ? 'Örnek: 15' : 'e.g. 15'}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {tr ? 'Boş bırakılırsa süre sınırı olmaz' : 'Leave empty for no time limit'}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  {tr ? 'Kullanıcılar' : 'Users'} *
                  {selectedUsers.length > 0 && (
                    <span className="ml-2 text-xs font-normal text-sky-600">
                      ({selectedUsers.length} {tr ? 'seçili' : 'selected'})
                    </span>
                  )}
                </label>

                <div className="flex items-center gap-2 mb-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder={tr ? 'Kullanıcı ara...' : 'Search users...'}
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => excelInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-700 transition-colors whitespace-nowrap"
                    title={tr ? 'Excel ile toplu seçim' : 'Bulk select via Excel'}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {tr ? 'Excel ile Seç' : 'Excel Select'}
                  </button>
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={handleExcelUpload}
                  />
                </div>
                {excelMatchInfo && (
                  <div className="mb-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700">
                    {tr
                      ? `${excelMatchInfo.total} e-posta adresinden ${excelMatchInfo.matched} tanesi eşleşti ve seçildi.`
                      : `${excelMatchInfo.matched} of ${excelMatchInfo.total} emails matched and selected.`}
                  </div>
                )}

                <div className="border border-slate-200 rounded-xl max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {filteredModalUsers.map(u => {
                    const isSelected = selectedUsers.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        onClick={() => toggleUserSelection(u.id)}
                        className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-all ${
                          isSelected ? 'bg-sky-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        {isSelected ? (
                          <CheckCircle2 className="w-4.5 h-4.5 text-sky-600 flex-shrink-0" />
                        ) : (
                          <Circle className="w-4.5 h-4.5 text-slate-300 flex-shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-800 truncate">
                            {u.full_name || u.email}
                          </div>
                          {u.full_name && (
                            <div className="text-xs text-slate-400 truncate">{u.email}</div>
                          )}
                        </div>
                        <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium flex-shrink-0">
                          {u.role}
                        </span>
                      </button>
                    );
                  })}
                  {filteredModalUsers.length === 0 && (
                    <div className="p-4 text-center text-sm text-slate-400">
                      {tr ? 'Kullanıcı bulunamadı' : 'No users found'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 flex justify-end gap-3 flex-shrink-0">
              <button
                onClick={() => setShowAssignModal(false)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-all font-medium"
              >
                {tr ? 'İptal' : 'Cancel'}
              </button>
              <button
                onClick={handleAssign}
                disabled={saving || selectedUsers.length === 0 || !assignmentTitle.trim()}
                className="flex items-center gap-2 bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-5 py-2 rounded-xl hover:from-sky-700 hover:to-cyan-600 transition-all text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {tr ? `${selectedUsers.length} Kişiye Ata` : `Assign to ${selectedUsers.length}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
