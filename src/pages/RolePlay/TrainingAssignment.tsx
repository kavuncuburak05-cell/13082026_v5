import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  BookOpen, Plus, Search, Trash2, X, Loader2, Calendar, Clock,
  Users, CheckCircle2, Circle, AlertCircle, Send, User,
  Video, Music, FileText, Package, Filter, ChevronDown
} from 'lucide-react';
import Pagination from '../../components/Pagination';

interface TrainingVideo {
  id: string;
  title: string;
  description: string;
  category: string;
  media_type: string;
  duration_seconds: number;
  is_active: boolean;
  thumbnail_url: string;
}

interface TenantUser {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
}

interface Assignment {
  id: string;
  training_video_id: string;
  assigned_to: string;
  assigned_by: string;
  title: string;
  description: string;
  due_date: string | null;
  status: string;
  created_at: string;
  training_video: { title: string; media_type: string; duration_seconds: number } | null;
  assigned_user: { email: string; full_name: string | null } | null;
}

interface ProgressRecord {
  assignment_id: string;
  progress_percent: number;
  is_completed: boolean;
  watched_seconds: number;
}

const CATEGORY_LABELS: Record<string, { tr: string; en: string }> = {
  sales: { tr: 'Satis', en: 'Sales' },
  'customer-service': { tr: 'Musteri Hizmetleri', en: 'Customer Service' },
  communication: { tr: 'Iletisim', en: 'Communication' },
  negotiation: { tr: 'Muzakere', en: 'Negotiation' },
  leadership: { tr: 'Liderlik', en: 'Leadership' },
  'conflict-resolution': { tr: 'Catisma Cozumu', en: 'Conflict Resolution' },
  onboarding: { tr: 'Ise Alistirma', en: 'Onboarding' },
  'product-training': { tr: 'Urun Egitimi', en: 'Product Training' },
  other: { tr: 'Diger', en: 'Other' },
};

export default function TrainingAssignment() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';

  const [videos, setVideos] = useState<TrainingVideo[]>([]);
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [progress, setProgress] = useState<ProgressRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<TrainingVideo | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [videoSearch, setVideoSearch] = useState('');

  const [statusFilter, setStatusFilter] = useState('all');
  const [assignmentSearch, setAssignmentSearch] = useState('');

  const [assignPage, setAssignPage] = useState(1);
  const [assignPerPage, setAssignPerPage] = useState(10);
  const [videoPage, setVideoPage] = useState(1);
  const videosPerPage = 8;

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    if (success) {
      const t = setTimeout(() => setSuccess(''), 4000);
      return () => clearTimeout(t);
    }
  }, [success]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    setLoading(true);
    try {
      const [videosRes, usersRes, assignRes, progressRes] = await Promise.all([
        supabase.from('training_videos').select('id, title, description, category, media_type, duration_seconds, is_active, thumbnail_url')
          .eq('tenant_id', userProfile.tenant_id).eq('is_active', true).order('title'),
        supabase.from('user_profiles').select('id, email, full_name, role')
          .eq('tenant_id', userProfile.tenant_id).order('full_name'),
        supabase.from('training_assignments').select('id, training_video_id, assigned_to, assigned_by, title, description, due_date, status, created_at')
          .eq('tenant_id', userProfile.tenant_id).order('created_at', { ascending: false }),
        supabase.from('training_progress').select('assignment_id, progress_percent, is_completed, watched_seconds')
          .eq('tenant_id', userProfile.tenant_id),
      ]);
      setVideos(videosRes.data || []);
      setUsers(usersRes.data || []);
      setProgress(progressRes.data || []);

      const rawAssignments = assignRes.data || [];
      const videoMap = new Map((videosRes.data || []).map(v => [v.id, v]));
      const userMap = new Map((usersRes.data || []).map(u => [u.id, u]));

      const enriched: Assignment[] = rawAssignments.map(a => ({
        ...a,
        training_video: videoMap.get(a.training_video_id)
          ? { title: videoMap.get(a.training_video_id)!.title, media_type: videoMap.get(a.training_video_id)!.media_type, duration_seconds: videoMap.get(a.training_video_id)!.duration_seconds }
          : null,
        assigned_user: userMap.get(a.assigned_to)
          ? { email: userMap.get(a.assigned_to)!.email, full_name: userMap.get(a.assigned_to)!.full_name }
          : null,
      }));
      setAssignments(enriched);
    } catch {
      setError(tr ? 'Veriler yuklenemedi' : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const openAssignModal = (video: TrainingVideo) => {
    setSelectedVideo(video);
    setAssignTitle(video.title);
    setAssignDesc('');
    setDueDate('');
    setSelectedUsers([]);
    setUserSearch('');
    setShowModal(true);
  };

  const handleAssign = async () => {
    if (!selectedVideo || selectedUsers.length === 0 || !assignTitle.trim()) {
      setError(tr ? 'Baslik ve en az bir kullanici secmelisiniz' : 'Title and at least one user required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const rows = selectedUsers.map(userId => ({
        tenant_id: userProfile!.tenant_id,
        training_video_id: selectedVideo.id,
        assigned_to: userId,
        assigned_by: user!.id,
        title: assignTitle.trim(),
        description: assignDesc.trim(),
        due_date: dueDate || null,
        status: 'pending',
      }));

      const { error: insertError } = await supabase.from('training_assignments').insert(rows);
      if (insertError) throw insertError;

      // Send email notification to assigned users (fire-and-forget)
      supabase.functions.invoke('send-assignment-notification', {
        body: {
          assignedUserIds: selectedUsers,
          title: assignTitle.trim(),
          description: assignDesc.trim() || undefined,
          dueDate: dueDate || undefined,
          agentName: selectedVideo.title,
          type: 'training',
        },
      }).catch(() => {});

      setSuccess(tr
        ? `${selectedUsers.length} kullaniciya egitim atandi`
        : `Training assigned to ${selectedUsers.length} user(s)`);
      setShowModal(false);
      await fetchData();
    } catch {
      setError(tr ? 'Atama sirasinda hata olustu' : 'Error creating assignments');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(tr ? 'Bu atamayi silmek istediginize emin misiniz?' : 'Delete this assignment?')) return;
    try {
      await supabase.from('training_assignments').delete().eq('id', id);
      setSuccess(tr ? 'Atama silindi' : 'Assignment deleted');
      await fetchData();
    } catch {
      setError(tr ? 'Silme hatasi' : 'Delete error');
    }
  };

  const getMediaIcon = (type: string) => {
    if (type === 'audio') return Music;
    if (type === 'document') return FileText;
    if (type === 'scorm') return Package;
    return Video;
  };

  const formatDuration = (sec: number) => {
    if (!sec) return '-';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const getProgressForAssignment = (assignmentId: string) => {
    return progress.find(p => p.assignment_id === assignmentId);
  };

  const getStatusColor = (status: string, prog?: ProgressRecord) => {
    if (prog?.is_completed) return 'bg-emerald-100 text-emerald-700';
    if (status === 'in_progress') return 'bg-amber-100 text-amber-700';
    if (status === 'completed') return 'bg-emerald-100 text-emerald-700';
    return 'bg-slate-100 text-slate-600';
  };

  const getStatusLabel = (status: string, prog?: ProgressRecord) => {
    if (prog?.is_completed) return tr ? 'Tamamlandi' : 'Completed';
    if (status === 'in_progress') return tr ? 'Devam Ediyor' : 'In Progress';
    if (status === 'completed') return tr ? 'Tamamlandi' : 'Completed';
    return tr ? 'Bekliyor' : 'Pending';
  };

  const filteredAssignments = assignments.filter(a => {
    if (statusFilter !== 'all') {
      const prog = getProgressForAssignment(a.id);
      if (statusFilter === 'completed' && !prog?.is_completed && a.status !== 'completed') return false;
      if (statusFilter === 'in_progress' && a.status !== 'in_progress') return false;
      if (statusFilter === 'pending' && a.status !== 'pending') return false;
    }
    if (assignmentSearch) {
      const q = assignmentSearch.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.assigned_user?.full_name?.toLowerCase().includes(q) ||
        a.assigned_user?.email.toLowerCase().includes(q) ||
        a.training_video?.title.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredModalUsers = users.filter(u => {
    if (!userSearch) return true;
    const q = userSearch.toLowerCase();
    return u.full_name?.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const filteredVideos = videos.filter(v => {
    if (!videoSearch) return true;
    return v.title.toLowerCase().includes(videoSearch.toLowerCase());
  });

  const videoTotalPages = Math.ceil(filteredVideos.length / videosPerPage);
  const paginatedVideos = filteredVideos.slice((videoPage - 1) * videosPerPage, videoPage * videosPerPage);

  const assignTotalPages = Math.ceil(filteredAssignments.length / assignPerPage);
  const paginatedAssignments = filteredAssignments.slice((assignPage - 1) * assignPerPage, assignPage * assignPerPage);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-teal-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Egitim Atama' : 'Training Assignment'}
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            {tr ? 'Kullanicilara egitim icerigi atayin ve ilerlemelerini takip edin' : 'Assign training content to users and track their progress'}
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 rounded-xl">
            <BookOpen className="w-4 h-4 text-slate-500" />
            <span className="font-semibold text-slate-700">{assignments.length}</span>
            <span className="text-slate-500">{tr ? 'Atama' : 'Assignments'}</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-xl">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span className="font-semibold text-emerald-700">
              {assignments.filter(a => {
                const p = getProgressForAssignment(a.id);
                return p?.is_completed || a.status === 'completed';
              }).length}
            </span>
            <span className="text-emerald-600">{tr ? 'Tamamlanan' : 'Completed'}</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
          <button onClick={() => setError('')} className="ml-auto"><X className="w-4 h-4 text-red-400" /></button>
        </div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
          <p className="text-sm text-emerald-700">{success}</p>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-teal-50 to-emerald-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-teal-100 rounded-xl flex items-center justify-center">
              <Send className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr ? 'Egitim Icerigi Sec ve Ata' : 'Select & Assign Training Content'}</h3>
              <p className="text-[11px] text-slate-500">{tr ? 'Bir icerik secip kullanicilara atayin' : 'Pick content and assign to users'}</p>
            </div>
          </div>
        </div>

        <div className="p-5">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder={tr ? 'Icerik ara...' : 'Search content...'}
              value={videoSearch}
              onChange={e => { setVideoSearch(e.target.value); setVideoPage(1); }}
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {paginatedVideos.map(video => {
              const Icon = getMediaIcon(video.media_type);
              return (
                <div key={video.id} className="group border border-slate-200 rounded-xl p-3 hover:border-teal-300 hover:shadow-md transition-all cursor-pointer" onClick={() => openAssignModal(video)}>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5 text-slate-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-semibold text-slate-900 truncate">{video.title}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">
                          {CATEGORY_LABELS[video.category]?.[tr ? 'tr' : 'en'] || video.category}
                        </span>
                        {video.duration_seconds > 0 && (
                          <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" />
                            {formatDuration(video.duration_seconds)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button className="w-full mt-3 py-1.5 text-xs font-semibold text-teal-600 bg-teal-50 rounded-lg group-hover:bg-teal-100 transition-colors flex items-center justify-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    {tr ? 'Ata' : 'Assign'}
                  </button>
                </div>
              );
            })}
          </div>
          {filteredVideos.length === 0 && (
            <p className="text-center text-sm text-slate-400 py-8">{tr ? 'Aktif egitim icerigi bulunamadi' : 'No active training content found'}</p>
          )}
          {filteredVideos.length > videosPerPage && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Pagination
                currentPage={videoPage}
                totalPages={videoTotalPages}
                totalItems={filteredVideos.length}
                itemsPerPage={videosPerPage}
                onPageChange={(p) => setVideoPage(p)}
                labelTotal={tr ? 'icerik' : 'items'}
                labelOf="/"
              />
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">{tr ? 'Mevcut Atamalar' : 'Current Assignments'}</h3>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={tr ? 'Atama veya kullanici ara...' : 'Search assignment or user...'}
                value={assignmentSearch}
                onChange={e => { setAssignmentSearch(e.target.value); setAssignPage(1); }}
                className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setAssignPage(1); }}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            >
              <option value="all">{tr ? 'Tum Durumlar' : 'All Status'}</option>
              <option value="pending">{tr ? 'Bekliyor' : 'Pending'}</option>
              <option value="in_progress">{tr ? 'Devam Ediyor' : 'In Progress'}</option>
              <option value="completed">{tr ? 'Tamamlandi' : 'Completed'}</option>
            </select>
          </div>
        </div>

        {filteredAssignments.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <BookOpen className="w-7 h-7 text-slate-400" />
            </div>
            <p className="text-sm font-medium text-slate-600">{tr ? 'Henuz atama yapilmamis' : 'No assignments yet'}</p>
            <p className="text-xs text-slate-400 mt-1">{tr ? 'Yukaridaki listeden icerik secerek atama yapabilirsiniz' : 'Select content from the list above to create assignments'}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paginatedAssignments.map(a => {
              const prog = getProgressForAssignment(a.id);
              const progressPct = prog?.progress_percent || 0;
              return (
                <div key={a.id} className="px-6 py-4 hover:bg-slate-50/50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="text-sm font-semibold text-slate-900 truncate">{a.title}</h4>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${getStatusColor(a.status, prog)}`}>
                          {getStatusLabel(a.status, prog)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {a.assigned_user?.full_name || a.assigned_user?.email || '-'}
                        </span>
                        {a.training_video && (
                          <span className="flex items-center gap-1">
                            <Video className="w-3 h-3" />
                            {a.training_video.title}
                          </span>
                        )}
                        {a.due_date && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(a.due_date).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}
                          </span>
                        )}
                        <span>{new Date(a.created_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="w-32">
                        <div className="flex items-center justify-between text-[10px] mb-1">
                          <span className="font-medium text-slate-500">{tr ? 'Ilerleme' : 'Progress'}</span>
                          <span className="font-bold text-slate-700">{Math.round(progressPct)}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${progressPct >= 100 ? 'bg-emerald-500' : progressPct > 0 ? 'bg-teal-500' : 'bg-slate-200'}`}
                            style={{ width: `${Math.min(progressPct, 100)}%` }}
                          />
                        </div>
                        {prog && prog.watched_seconds > 0 && (
                          <p className="text-[9px] text-slate-400 mt-0.5">
                            {formatDuration(prog.watched_seconds)} {tr ? 'izlendi' : 'watched'}
                          </p>
                        )}
                      </div>

                      <button onClick={() => handleDelete(a.id)} className="p-2 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4 text-red-400 hover:text-red-600" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {filteredAssignments.length > assignPerPage && (
          <div className="px-6 py-3 border-t border-slate-100">
            <Pagination
              currentPage={assignPage}
              totalPages={assignTotalPages}
              totalItems={filteredAssignments.length}
              itemsPerPage={assignPerPage}
              onPageChange={(p) => setAssignPage(p)}
              onItemsPerPageChange={(n) => { setAssignPerPage(n); setAssignPage(1); }}
              itemsPerPageOptions={[10, 20, 50]}
              labelTotal={tr ? 'atama' : 'assignments'}
              labelPerPage={tr ? 'Sayfa basina' : 'Per page'}
              labelOf="/"
            />
          </div>
        )}
      </div>

      {showModal && selectedVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{tr ? 'Egitim Ata' : 'Assign Training'}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{selectedVideo.title}</p>
              </div>
              <button onClick={() => setShowModal(false)} className="p-2 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">{tr ? 'Atama Basligi *' : 'Assignment Title *'}</label>
                <input
                  type="text"
                  value={assignTitle}
                  onChange={e => setAssignTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">{tr ? 'Aciklama (Opsiyonel)' : 'Description (Optional)'}</label>
                <textarea
                  value={assignDesc}
                  onChange={e => setAssignDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none resize-none"
                  rows={2}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">{tr ? 'Son Tarih (Opsiyonel)' : 'Due Date (Optional)'}</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-2">
                  {tr ? 'Kullanicilar *' : 'Users *'}
                  {selectedUsers.length > 0 && (
                    <span className="ml-2 text-teal-600">({selectedUsers.length} {tr ? 'secili' : 'selected'})</span>
                  )}
                </label>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder={tr ? 'Kullanici ara...' : 'Search users...'}
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  />
                </div>
                <div className="border border-slate-200 rounded-xl max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {filteredModalUsers.map(u => {
                    const selected = selectedUsers.includes(u.id);
                    return (
                      <div
                        key={u.id}
                        onClick={() => setSelectedUsers(prev => selected ? prev.filter(id => id !== u.id) : [...prev, u.id])}
                        className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${selected ? 'bg-teal-50' : 'hover:bg-slate-50'}`}
                      >
                        {selected ? (
                          <CheckCircle2 className="w-4 h-4 text-teal-600 flex-shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-300 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-800 truncate">{u.full_name || u.email}</p>
                          {u.full_name && <p className="text-[10px] text-slate-400">{u.email}</p>}
                        </div>
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">{u.role}</span>
                      </div>
                    );
                  })}
                  {filteredModalUsers.length === 0 && (
                    <p className="text-center text-xs text-slate-400 py-4">{tr ? 'Kullanici bulunamadi' : 'No users found'}</p>
                  )}
                </div>
                {users.length > 0 && (
                  <button
                    onClick={() => setSelectedUsers(prev => prev.length === users.length ? [] : users.map(u => u.id))}
                    className="mt-2 text-xs text-teal-600 font-medium hover:text-teal-800 transition-colors"
                  >
                    {selectedUsers.length === users.length ? (tr ? 'Hepsini Kaldir' : 'Deselect All') : (tr ? 'Hepsini Sec' : 'Select All')}
                  </button>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex items-center gap-3">
              <button
                onClick={handleAssign}
                disabled={saving || selectedUsers.length === 0 || !assignTitle.trim()}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-xl font-semibold text-sm transition-all shadow-md disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {tr ? `${selectedUsers.length} Kullaniciya Ata` : `Assign to ${selectedUsers.length} User(s)`}
              </button>
              <button onClick={() => setShowModal(false)} className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50">
                {tr ? 'Iptal' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
