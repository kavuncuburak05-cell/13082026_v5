import { useState, useEffect } from 'react';
import { Brain, Search, Filter, Download, Eye, Trash2, Calendar, Clock, Award, TrendingUp, Users, CheckCircle, AlertCircle, XCircle, Phone, Mic, FileText, Briefcase } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import InterviewDetailModal from '../components/InterviewDetailModal';

interface InterviewResult {
  id: string;
  tenant_id: string;
  user_email: string;
  agent_name: string;
  interview_data: any;
  status: 'completed' | 'in_progress' | 'scheduled' | 'failed' | 'incomplete';
  score: number | null;
  duration: number;
  created_at: string;
  updated_at: string;
  source?: 'n8n' | 'vapi';
  call_id?: string;
  recording_url?: string;
  notes?: string;
  role_name?: string;
  call_status?: string;
  crm_comfort?: string;
  language_ok?: string;
  call_outcome?: string;
  high_volume_ok?: string;
  interview_type?: string;
  candidate_full_name?: string;
  candidate_phone_e164?: string;
  remote_environment_ok?: string;
  call_center_experience?: string;
  call_direction_experience?: string;
}

export default function AIMulakatSonuclari() {
  const { userProfile } = useAuth();
  const { language } = useLanguage();
  const [results, setResults] = useState<InterviewResult[]>([]);
  const [filteredResults, setFilteredResults] = useState<InterviewResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedResult, setSelectedResult] = useState<InterviewResult | null>(null);
  const itemsPerPage = 10;

  const texts = {
    title: language === 'tr' ? 'AI Mülakat Sonuçları' : 'AI Interview Results',
    subtitle: language === 'tr' ? 'Tüm mülakat sonuçlarınızı görüntüleyin ve yönetin' : 'View and manage all interview results',
    totalInterviews: language === 'tr' ? 'Toplam Mülakat' : 'Total Interviews',
    completed: language === 'tr' ? 'Tamamlanan' : 'Completed',
    inProgress: language === 'tr' ? 'Devam Eden' : 'In Progress',
    scheduled: language === 'tr' ? 'Planlanan' : 'Scheduled',
    search: language === 'tr' ? 'Arama...' : 'Search...',
    filterByStatus: language === 'tr' ? 'Duruma Göre Filtrele' : 'Filter by Status',
    all: language === 'tr' ? 'Tümü' : 'All',
    candidate: language === 'tr' ? 'Aday' : 'Candidate',
    agent: language === 'tr' ? 'Agent' : 'Agent',
    date: language === 'tr' ? 'Tarih' : 'Date',
    duration: language === 'tr' ? 'Süre' : 'Duration',
    status: language === 'tr' ? 'Durum' : 'Status',
    score: language === 'tr' ? 'Skor' : 'Score',
    actions: language === 'tr' ? 'İşlemler' : 'Actions',
    view: language === 'tr' ? 'Görüntüle' : 'View',
    download: language === 'tr' ? 'İndir' : 'Download',
    delete: language === 'tr' ? 'Sil' : 'Delete',
    noResults: language === 'tr' ? 'Sonuç bulunamadı' : 'No results found',
    loading: language === 'tr' ? 'Yükleniyor...' : 'Loading...',
    minutes: language === 'tr' ? 'dakika' : 'minutes',
    page: language === 'tr' ? 'Sayfa' : 'Page',
    of: language === 'tr' ? '/' : 'of',
    previous: language === 'tr' ? 'Önceki' : 'Previous',
    next: language === 'tr' ? 'Sonraki' : 'Next',
    deleteConfirm: language === 'tr' ? 'Silmek istediğinize emin misiniz?' : 'Are you sure you want to delete?',
    failed: language === 'tr' ? 'Başarısız' : 'Failed',
  };

  useEffect(() => {
    if (userProfile?.tenant_id) {
      fetchResults();
    }
  }, [userProfile?.tenant_id, currentPage]);

  useEffect(() => {
    filterResults();
  }, [results, searchTerm, statusFilter]);

  const fetchResults = async () => {
    if (!userProfile?.tenant_id) return;

    setLoading(true);
    try {
      const from = (currentPage - 1) * itemsPerPage;
      const to = from + itemsPerPage - 1;

      let query = supabase
        .from('ai_interview_results')
        .select('*', { count: 'exact' })
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (userProfile.role !== 'admin' && userProfile.role !== 'superadmin') {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user?.email) {
          query = query.eq('user_email', userData.user.email);
        }
      }

      const { data, error, count } = await query;

      if (error) throw error;

      setResults(data || []);
      setTotalCount(count || 0);
    } catch (error) {
      console.error('Error fetching results:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterResults = () => {
    let filtered = [...results];

    if (searchTerm) {
      filtered = filtered.filter(
        (result) =>
          result.user_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
          result.agent_name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((result) => result.status === statusFilter);
    }

    setFilteredResults(filtered);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(texts.deleteConfirm)) return;

    try {
      const { error } = await supabase
        .from('ai_interview_results')
        .delete()
        .eq('id', id);

      if (error) throw error;

      fetchResults();
    } catch (error) {
      console.error('Error deleting result:', error);
    }
  };

  const handleDownload = (result: InterviewResult) => {
    const dataStr = JSON.stringify(result, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `interview-${result.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      completed: {
        bg: 'bg-green-100',
        text: 'text-green-800',
        icon: CheckCircle,
        label: texts.completed,
      },
      in_progress: {
        bg: 'bg-blue-100',
        text: 'text-blue-800',
        icon: AlertCircle,
        label: texts.inProgress,
      },
      scheduled: {
        bg: 'bg-yellow-100',
        text: 'text-yellow-800',
        icon: Calendar,
        label: texts.scheduled,
      },
      failed: {
        bg: 'bg-red-100',
        text: 'text-red-800',
        icon: XCircle,
        label: texts.failed,
      },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.scheduled;
    const Icon = config.icon;

    return (
      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium ${config.bg} ${config.text}`}>
        <Icon className="w-4 h-4" />
        {config.label}
      </span>
    );
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return `${mins} ${texts.minutes}`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const stats = {
    total: results.length,
    completed: results.filter((r) => r.status === 'completed').length,
    inProgress: results.filter((r) => r.status === 'in_progress').length,
    scheduled: results.filter((r) => r.status === 'scheduled').length,
  };

  const totalPages = Math.ceil(totalCount / itemsPerPage);

  return (
    <div>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-slate-200">
          <div className="flex items-center gap-4 mb-2">
            <div className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg">
              <Brain className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">{texts.title}</h1>
              <p className="text-slate-600 mt-1">{texts.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600">{texts.totalInterviews}</p>
                <p className="text-3xl font-bold text-slate-900 mt-2">{stats.total}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-xl">
                <Users className="w-8 h-8 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600">{texts.completed}</p>
                <p className="text-3xl font-bold text-green-600 mt-2">{stats.completed}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-xl">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600">{texts.inProgress}</p>
                <p className="text-3xl font-bold text-blue-600 mt-2">{stats.inProgress}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-xl">
                <AlertCircle className="w-8 h-8 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600">{texts.scheduled}</p>
                <p className="text-3xl font-bold text-yellow-600 mt-2">{stats.scheduled}</p>
              </div>
              <div className="p-3 bg-yellow-100 rounded-xl">
                <Calendar className="w-8 h-8 text-yellow-600" />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-200">
          <div className="p-6 border-b border-slate-200">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder={texts.search}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div className="relative min-w-[200px]">
                <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
                >
                  <option value="all">{texts.all}</option>
                  <option value="completed">{texts.completed}</option>
                  <option value="in_progress">{texts.inProgress}</option>
                  <option value="scheduled">{texts.scheduled}</option>
                  <option value="failed">{texts.failed}</option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                <span className="ml-4 text-slate-600">{texts.loading}</span>
              </div>
            ) : filteredResults.length === 0 ? (
              <div className="text-center py-12">
                <Brain className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-600 text-lg">{texts.noResults}</p>
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">{texts.candidate}</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">{texts.agent}</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">{texts.date}</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">{texts.duration}</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">{texts.status}</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">{texts.score}</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">{texts.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredResults.map((result) => (
                    <tr key={result.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white font-semibold">
                            {result.source === 'vapi' && result.candidate_full_name
                              ? result.candidate_full_name.charAt(0).toUpperCase()
                              : result.user_email && result.user_email.length > 0
                              ? result.user_email.charAt(0).toUpperCase()
                              : '?'}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900">
                              {result.source === 'vapi' && result.candidate_full_name
                                ? result.candidate_full_name
                                : result.user_email || (language === 'tr' ? 'Bilinmiyor' : 'Unknown')}
                            </p>
                            {result.source === 'vapi' && result.user_email && result.user_email.length > 0 && result.candidate_full_name && (
                              <p className="text-xs text-slate-500 mt-1">
                                {result.user_email}
                              </p>
                            )}
                            {result.source === 'vapi' && result.candidate_phone_e164 && (
                              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {result.candidate_phone_e164}
                              </p>
                            )}
                            {result.source === 'n8n' && result.interview_data?.cv_details && (
                              <p className="text-xs text-slate-500 mt-1">
                                {result.interview_data.cv_details.substring(0, 50)}...
                              </p>
                            )}
                            {result.source === 'vapi' && result.role_name && (
                              <p className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                                <Briefcase className="w-3 h-3" />
                                {result.role_name}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-700">{result.agent_name}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          {formatDate(result.created_at)}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Clock className="w-4 h-4 text-slate-400" />
                          {formatDuration(result.duration)}
                        </div>
                      </td>
                      <td className="px-6 py-4">{getStatusBadge(result.status)}</td>
                      <td className="px-6 py-4">
                        {result.score !== null ? (
                          <div className="flex items-center gap-2">
                            <Award className="w-5 h-5 text-yellow-500" />
                            <span className="font-semibold text-slate-900">{result.score}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setSelectedResult(result)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title={texts.view}
                          >
                            <Eye className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => handleDownload(result)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title={texts.download}
                          >
                            <Download className="w-5 h-5" />
                          </button>
                          {(userProfile?.role === 'admin' || userProfile?.role === 'superadmin') && (
                            <button
                              onClick={() => handleDelete(result.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title={texts.delete}
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {totalPages > 1 && (
            <div className="p-6 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-600">
                  {texts.page} {currentPage} {texts.of} {totalPages}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {texts.previous}
                  </button>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {texts.next}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedResult && (
        <InterviewDetailModal
          result={selectedResult}
          language={language}
          onClose={() => setSelectedResult(null)}
          onDownload={handleDownload}
          onDelete={handleDelete}
          canDelete={userProfile?.role === 'admin' || userProfile?.role === 'superadmin'}
        />
      )}
    </div>
  );
}
