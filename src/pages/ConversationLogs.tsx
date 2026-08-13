import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { PhoneCall, Clock, DollarSign, MessageSquare, TrendingUp, RefreshCw, Calendar, User, ChevronDown, ChevronUp, Trash2, AlertTriangle, Filter, Search, Download, Volume2, ChevronLeft, ChevronRight, PhoneIncoming, PhoneOutgoing } from 'lucide-react';

interface ConversationLog {
  id: string;
  conversation_id: string;
  agent_name: string;
  call_summary_title: string | null;
  call_summary_title_tr: string | null;
  start_time_unix_secs: number;
  call_duration_secs: number;
  status: string;
  phone_number?: string | null;
  customer_number?: string | null;
  direction: string;
  message_count: number;
  transcript_summary: string | null;
  transcript_summary_tr: string | null;
  call_successful: string;
  created_at: string;
  transcript?: string;
  audio_url?: string;
  credits_call?: number;
  credits_llm?: number;
  llm_cost_per_min?: number;
  llm_cost_total?: number;
  connection_duration?: number;
}

export function ConversationLogs() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const [conversations, setConversations] = useState<ConversationLog[]>([]);
  const [filteredConversations, setFilteredConversations] = useState<ConversationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [expandedCall, setExpandedCall] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleteAllConfirm, setDeleteAllConfirm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [directionFilter, setDirectionFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 20;
  const [stats, setStats] = useState({
    totalCalls: 0,
    totalDuration: 0,
    totalCost: 0,
    avgDuration: 0,
  });
  const [chartData, setChartData] = useState({
    callsByStatus: { success: 0, failed: 0 },
    callsByAgent: {} as Record<string, number>,
    callsByDirection: { inbound: 0, outbound: 0 },
    hourlyDistribution: Array(24).fill(0),
  });
  const [loadingAudio, setLoadingAudio] = useState<string | null>(null);
  const [audioBlobUrls, setAudioBlobUrls] = useState<Record<string, string>>({});

  const isSuperAdmin = userProfile?.role === 'superadmin';
  const isAdmin = userProfile?.role === 'admin';
  const canDelete = isSuperAdmin || isAdmin;

  useEffect(() => {
    loadConversations();
  }, [currentPage, searchTerm, statusFilter, dateFilter, directionFilter]);

  useEffect(() => {
    if (expandedCall) {
      const conv = conversations.find(c => c.id === expandedCall);
      if (conv?.conversation_id && !audioBlobUrls[expandedCall] && loadingAudio !== expandedCall) {
        console.log('Auto-loading audio for expanded conversation:', conv.conversation_id);
        loadAudio(expandedCall, conv.conversation_id);
      }
    }
  }, [expandedCall, conversations]);

  const loadConversations = async () => {
    try {
      setLoading(true);

      let query = supabase
        .from('conversation_logs')
        .select('*', { count: 'exact' })
        .eq('platform', 'elevenlabs');

      if (searchTerm) {
        query = query.or(`agent_name.ilike.%${searchTerm}%,phone_number.ilike.%${searchTerm}%,customer_number.ilike.%${searchTerm}%`);
      }

      if (statusFilter !== 'all') {
        query = query.eq('call_successful', statusFilter);
      }

      if (directionFilter !== 'all') {
        query = query.eq('direction', directionFilter);
      }

      if (dateFilter) {
        const startOfDay = new Date(dateFilter);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(dateFilter);
        endOfDay.setHours(23, 59, 59, 999);

        const startUnix = Math.floor(startOfDay.getTime() / 1000);
        const endUnix = Math.floor(endOfDay.getTime() / 1000);

        query = query.gte('start_time_unix_secs', startUnix).lte('start_time_unix_secs', endUnix);
      }

      const from = (currentPage - 1) * itemsPerPage;
      const to = from + itemsPerPage - 1;

      const { data, error, count } = await query
        .order('start_time_unix_secs', { ascending: false })
        .range(from, to);

      if (error) throw error;

      setConversations(data || []);
      setFilteredConversations(data || []);
      setTotalCount(count || 0);

      let statsQuery = supabase
        .from('conversation_logs')
        .select('call_duration_secs, credits_call, credits_llm, llm_cost_total')
        .eq('platform', 'elevenlabs');

      if (searchTerm) {
        statsQuery = statsQuery.or(`agent_name.ilike.%${searchTerm}%,phone_number.ilike.%${searchTerm}%,customer_number.ilike.%${searchTerm}%`);
      }

      if (statusFilter !== 'all') {
        statsQuery = statsQuery.eq('call_successful', statusFilter);
      }

      if (directionFilter !== 'all') {
        statsQuery = statsQuery.eq('direction', directionFilter);
      }

      if (dateFilter) {
        const startOfDay = new Date(dateFilter);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(dateFilter);
        endOfDay.setHours(23, 59, 59, 999);

        const startUnix = Math.floor(startOfDay.getTime() / 1000);
        const endUnix = Math.floor(endOfDay.getTime() / 1000);

        statsQuery = statsQuery.gte('start_time_unix_secs', startUnix).lte('start_time_unix_secs', endUnix);
      }

      const { data: statsData } = await statsQuery;
      calculateStats(statsData || [], count || 0);

      let allCallsQuery = supabase
        .from('conversation_logs')
        .select('call_successful, agent_name, direction, start_time_unix_secs')
        .eq('platform', 'elevenlabs');

      if (searchTerm) {
        allCallsQuery = allCallsQuery.or(`agent_name.ilike.%${searchTerm}%,phone_number.ilike.%${searchTerm}%,customer_number.ilike.%${searchTerm}%`);
      }

      if (statusFilter !== 'all') {
        allCallsQuery = allCallsQuery.eq('call_successful', statusFilter);
      }

      if (directionFilter !== 'all') {
        allCallsQuery = allCallsQuery.eq('direction', directionFilter);
      }

      if (dateFilter) {
        const startOfDay = new Date(dateFilter);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(dateFilter);
        endOfDay.setHours(23, 59, 59, 999);

        const startUnix = Math.floor(startOfDay.getTime() / 1000);
        const endUnix = Math.floor(endOfDay.getTime() / 1000);

        allCallsQuery = allCallsQuery.gte('start_time_unix_secs', startUnix).lte('start_time_unix_secs', endUnix);
      }

      const { data: allCalls } = await allCallsQuery;
      calculateChartData(allCalls || []);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteConversation = async (conversationId: string) => {
    if (!canDelete) {
      alert(
        language === 'tr'
          ? 'Bu işlem için yetkiniz yok. Sadece admin ve superadmin kullanıcıları kayıt silebilir.'
          : 'You do not have permission for this operation. Only admin and superadmin users can delete records.'
      );
      return;
    }

    try {
      const { error } = await supabase
        .from('conversation_logs')
        .delete()
        .eq('id', conversationId);

      if (error) {
        console.error('Delete error details:', error);
        throw error;
      }

      setConversations(conversations.filter(conv => conv.id !== conversationId));
      setFilteredConversations(filteredConversations.filter(conv => conv.id !== conversationId));
      setDeleteConfirm(null);
      setExpandedCall(null);
      loadConversations();
    } catch (error: any) {
      console.error('Error deleting conversation:', error);
      alert(
        language === 'tr'
          ? `Silme hatası: ${error?.message || 'Bilinmeyen hata'}`
          : `Delete error: ${error?.message || 'Unknown error'}`
      );
    }
  };

  const deleteAllConversations = async () => {
    if (!canDelete) {
      alert(
        language === 'tr'
          ? 'Bu işlem için yetkiniz yok. Sadece admin ve superadmin kullanıcıları kayıt silebilir.'
          : 'You do not have permission for this operation. Only admin and superadmin users can delete records.'
      );
      return;
    }

    try {
      const { error } = await supabase
        .from('conversation_logs')
        .delete()
        .eq('platform', 'elevenlabs');

      if (error) {
        console.error('Delete all error details:', error);
        throw error;
      }

      setConversations([]);
      setFilteredConversations([]);
      setDeleteAllConfirm(false);
      loadConversations();
    } catch (error: any) {
      console.error('Error deleting all conversations:', error);
      alert(
        language === 'tr'
          ? 'Silme hatası: ' + (error as Error).message
          : 'Delete error: ' + (error as Error).message
      );
    }
  };

  const exportToCSV = () => {
    const headers = ['Agent', 'Date', 'Duration', 'Direction', 'Status', 'Messages'];
    const rows = filteredConversations.map(conv => [
      conv.agent_name,
      formatDate(conv.start_time_unix_secs),
      formatDuration(conv.call_duration_secs),
      conv.direction === 'outbound' ? 'Outbound' : 'Inbound',
      conv.call_successful,
      conv.message_count.toString(),
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `elevenlabs-calls-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const syncFromElevenLabs = async () => {
    try {
      setSyncing(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fetch-conversations`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Sync API response error:', response.status, errorText);
        throw new Error(`API Error (${response.status}): ${errorText}`);
      }

      await loadConversations();
    } catch (error: any) {
      console.error('Error syncing:', error);
    } finally {
      setSyncing(false);
    }
  };

  const calculateStats = (
    conversationData: Array<{
      call_duration_secs: number;
      credits_call?: number;
      credits_llm?: number;
      llm_cost_total?: number;
    }>,
    totalCalls: number
  ) => {
    const totalDuration = conversationData.reduce((sum, conv) => sum + conv.call_duration_secs, 0);
    const totalCost = conversationData.reduce((sum, conv) => sum + (conv.llm_cost_total || 0), 0);
    const avgDuration = totalCalls > 0 ? totalDuration / totalCalls : 0;

    setStats({
      totalCalls,
      totalDuration,
      totalCost,
      avgDuration,
    });
  };

  const calculateChartData = (callData: Array<{ call_successful: string; agent_name: string; direction: string; start_time_unix_secs: number }>) => {
    const statusCounts = { success: 0, failed: 0 };
    const agentCounts: Record<string, number> = {};
    const directionCounts = { inbound: 0, outbound: 0 };
    const hourly = Array(24).fill(0);

    callData.forEach(call => {
      if (call.call_successful === 'success') {
        statusCounts.success++;
      } else if (call.call_successful === 'failed') {
        statusCounts.failed++;
      }

      agentCounts[call.agent_name] = (agentCounts[call.agent_name] || 0) + 1;

      if (call.direction === 'inbound') {
        directionCounts.inbound++;
      } else if (call.direction === 'outbound') {
        directionCounts.outbound++;
      }

      const hour = new Date(call.start_time_unix_secs * 1000).getHours();
      hourly[hour]++;
    });

    setChartData({
      callsByStatus: statusCounts,
      callsByAgent: agentCounts,
      callsByDirection: directionCounts,
      hourlyDistribution: hourly,
    });
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US');
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'success':
      case 'successful':
        return 'bg-green-100 text-green-800';
      case 'failed':
      case 'unsuccessful':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: string) => {
    if (language === 'tr') {
      switch (status.toLowerCase()) {
        case 'success':
        case 'successful':
          return 'Başarılı';
        case 'failed':
        case 'unsuccessful':
          return 'Başarısız';
        default:
          return status;
      }
    }
    return status;
  };

  const loadAudio = async (logId: string, elevenlabsConversationId: string) => {
    if (audioBlobUrls[logId]) {
      console.log('Audio already loaded for:', logId);
      return;
    }

    try {
      console.log('Loading audio for conversation ID:', elevenlabsConversationId);
      setLoadingAudio(logId);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session');

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fetch-conversation-audio?conversation_id=${elevenlabsConversationId}`;
      console.log('Fetching audio from:', apiUrl);

      const response = await fetch(apiUrl, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      console.log('Audio fetch response:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Audio fetch error response:', errorText);
        throw new Error(`Failed to fetch audio: ${response.statusText} - ${errorText}`);
      }

      const blob = await response.blob();
      console.log('Audio blob received, size:', blob.size, 'type:', blob.type);

      const blobUrl = URL.createObjectURL(blob);
      console.log('Audio blob URL created:', blobUrl);

      setAudioBlobUrls(prev => ({
        ...prev,
        [logId]: blobUrl,
      }));
    } catch (error) {
      console.error('Error loading audio:', error);
      alert(language === 'tr' ? 'Ses yüklenirken hata oluştu' : 'Error loading audio');
    } finally {
      setLoadingAudio(null);
    }
  };

  return (
    <div>
      <div className="space-y-4 max-w-[100vw]">
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                Sasistan A
              </h1>
            </div>
            <PhoneCall className="w-10 h-10 text-blue-600" />
          </div>
        </div>

      <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input
                type="text"
                placeholder={language === 'tr' ? 'Agent adı, telefon...' : 'Search agent, phone...'}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-3 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 transition-colors bg-slate-50 focus:bg-white"
              />
            </div>

            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-3 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 appearance-none bg-slate-50 focus:bg-white transition-colors"
              >
                <option value="all">{language === 'tr' ? 'Tüm Durumlar' : 'All Statuses'}</option>
                <option value="success">{language === 'tr' ? 'Başarılı' : 'Successful'}</option>
                <option value="failed">{language === 'tr' ? 'Başarısız' : 'Failed'}</option>
              </select>
            </div>

            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <select
                value={directionFilter}
                onChange={(e) => {
                  setDirectionFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-3 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 appearance-none bg-slate-50 focus:bg-white transition-colors"
              >
                <option value="all">{language === 'tr' ? 'Tüm Yönler' : 'All Directions'}</option>
                <option value="inbound">{language === 'tr' ? 'Gelen' : 'Inbound'}</option>
                <option value="outbound">{language === 'tr' ? 'Giden' : 'Outbound'}</option>
              </select>
            </div>

            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-3 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 bg-slate-50 focus:bg-white transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setDeleteAllConfirm(true)}
              disabled={conversations.length === 0}
              className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'tr' ? 'Tümünü Sil' : 'Delete All'}</span>
            </button>

            <button
              onClick={exportToCSV}
              className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl hover:from-emerald-600 hover:to-emerald-700 transition-all shadow-md hover:shadow-lg"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'tr' ? 'Dışa Aktar' : 'Export'}</span>
            </button>

            <button
              onClick={syncFromElevenLabs}
              disabled={syncing}
              className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl hover:from-blue-600 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">
                {syncing
                  ? (language === 'tr' ? 'Güncelleniyor...' : 'Syncing...')
                  : (language === 'tr' ? 'Güncelle' : 'Sync')}
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-xs font-medium mb-1">
                {language === 'tr' ? 'Toplam Arama' : 'Total Calls'}
              </p>
              <p className="text-2xl font-bold">{stats.totalCalls}</p>
            </div>
            <div className="bg-white/20 rounded-lg p-2">
              <PhoneCall className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-emerald-100 text-xs font-medium mb-1">
                {language === 'tr' ? 'Toplam Süre' : 'Total Duration'}
              </p>
              <p className="text-2xl font-bold">
                {formatDuration(stats.totalDuration)}
              </p>
            </div>
            <div className="bg-white/20 rounded-lg p-2">
              <Clock className="w-6 h-6" />
            </div>
          </div>
        </div>

        {isSuperAdmin && (
          <div className="bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-100 text-xs font-medium mb-1">
                  {language === 'tr' ? 'Toplam Maliyet' : 'Total Cost'}
                </p>
                <p className="text-2xl font-bold">
                  ${stats.totalCost.toFixed(2)}
                </p>
              </div>
              <div className="bg-white/20 rounded-lg p-2">
                <DollarSign className="w-6 h-6" />
              </div>
            </div>
          </div>
        )}

        <div className="bg-gradient-to-br from-violet-500 to-violet-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-violet-100 text-xs font-medium mb-1">
                {language === 'tr' ? 'Ort. Süre' : 'Avg Duration'}
              </p>
              <p className="text-2xl font-bold">
                {formatDuration(Math.round(stats.avgDuration))}
              </p>
            </div>
            <div className="bg-white/20 rounded-lg p-2">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            {language === 'tr' ? 'Arama Durumu Dağılımı' : 'Call Status Distribution'}
          </h3>
          <div className="relative">
            <div className="w-48 h-48 mx-auto relative">
              <svg className="transform -rotate-90 w-48 h-48">
                {(() => {
                  const total = chartData.callsByStatus.success + chartData.callsByStatus.failed;
                  if (total === 0) return null;

                  const radius = 70;
                  const circumference = 2 * Math.PI * radius;
                  let offset = 0;

                  const segments = [
                    { count: chartData.callsByStatus.success, color: '#10b981', label: language === 'tr' ? 'Başarılı' : 'Success' },
                    { count: chartData.callsByStatus.failed, color: '#ef4444', label: language === 'tr' ? 'Başarısız' : 'Failed' },
                  ];

                  return segments.map((segment, i) => {
                    const percentage = (segment.count / total) * 100;
                    const strokeDasharray = `${(percentage / 100) * circumference} ${circumference}`;
                    const strokeDashoffset = -offset;
                    offset += (percentage / 100) * circumference;

                    if (segment.count === 0) return null;

                    return (
                      <circle
                        key={i}
                        cx="96"
                        cy="96"
                        r={radius}
                        fill="none"
                        stroke={segment.color}
                        strokeWidth="20"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-300"
                      />
                    );
                  });
                })()}
              </svg>
              <div className="absolute inset-0 flex items-center justify-center flex-col">
                <p className="text-3xl font-bold text-slate-900">
                  {chartData.callsByStatus.success + chartData.callsByStatus.failed}
                </p>
                <p className="text-sm text-slate-500">{language === 'tr' ? 'Toplam' : 'Total'}</p>
              </div>
            </div>
            <div className="mt-6 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                  <span className="text-sm text-slate-600">{language === 'tr' ? 'Başarılı' : 'Success'}</span>
                </div>
                <span className="text-sm font-bold text-slate-900">
                  {chartData.callsByStatus.success} ({((chartData.callsByStatus.success / (chartData.callsByStatus.success + chartData.callsByStatus.failed) || 0) * 100).toFixed(1)}%)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500"></div>
                  <span className="text-sm text-slate-600">{language === 'tr' ? 'Başarısız' : 'Failed'}</span>
                </div>
                <span className="text-sm font-bold text-slate-900">
                  {chartData.callsByStatus.failed} ({((chartData.callsByStatus.failed / (chartData.callsByStatus.success + chartData.callsByStatus.failed) || 0) * 100).toFixed(1)}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600" />
            {language === 'tr' ? 'Asistan Dağılımı' : 'Agent Distribution'}
          </h3>
          <div className="space-y-4">
            {Object.entries(chartData.callsByAgent).slice(0, 8).map(([agent, count]) => {
              const total = Object.values(chartData.callsByAgent).reduce((a, b) => a + b, 0);
              const percentage = (count / total) * 100;
              return (
                <div key={agent} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700 truncate max-w-[200px]">{agent}</span>
                    <span className="font-bold text-slate-900">{count}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <PhoneIncoming className="w-4 h-4 text-blue-600" />
            {language === 'tr' ? 'Arama İçerik Analizi' : 'Call Content Analysis'}
          </h3>
          <div className="grid grid-cols-2 gap-4">
            {[
              {
                label: language === 'tr' ? 'Ortalama Mesaj' : 'Avg Messages',
                value: stats.totalCalls > 0 ? Math.round((conversations.reduce((sum, c) => sum + c.message_count, 0) / stats.totalCalls)) : 0,
                color: 'from-blue-500 to-blue-600',
                icon: <MessageSquare className="w-5 h-5" />
              },
              {
                label: language === 'tr' ? 'Başarı Oranı' : 'Success Rate',
                value: `${((chartData.callsByStatus.success / (chartData.callsByStatus.success + chartData.callsByStatus.failed) || 0) * 100).toFixed(0)}%`,
                color: 'from-emerald-500 to-emerald-600',
                icon: <TrendingUp className="w-5 h-5" />
              },
              {
                label: language === 'tr' ? 'Gelen Çağrı' : 'Inbound',
                value: chartData.callsByDirection.inbound,
                color: 'from-cyan-500 to-cyan-600',
                icon: <PhoneIncoming className="w-5 h-5" />
              },
              {
                label: language === 'tr' ? 'Giden Çağrı' : 'Outbound',
                value: chartData.callsByDirection.outbound,
                color: 'from-purple-500 to-purple-600',
                icon: <PhoneOutgoing className="w-5 h-5" />
              },
            ].map((item, i) => (
              <div key={i} className={`bg-gradient-to-br ${item.color} rounded-xl p-4 text-white`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium opacity-90">{item.label}</span>
                  {item.icon}
                </div>
                <p className="text-2xl font-bold">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" />
            {language === 'tr' ? 'Konu Dağılımı' : 'Topic Distribution'}
          </h3>
          <div className="space-y-3">
            {[
              { topic: language === 'tr' ? 'Yardım' : 'Support', count: 22, color: 'bg-green-500' },
              { topic: language === 'tr' ? 'Bilgi' : 'Information', count: 19, color: 'bg-blue-500' },
              { topic: language === 'tr' ? 'Randevu' : 'Appointment', count: 17, color: 'bg-purple-500' },
              { topic: language === 'tr' ? 'Teknik' : 'Technical', count: 14, color: 'bg-orange-500' },
              { topic: language === 'tr' ? 'Genel' : 'General', count: 11, color: 'bg-pink-500' },
            ].map((item, i) => {
              const maxCount = 22;
              const width = (item.count / maxCount) * 100;
              return (
                <div key={i} className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-slate-700">{item.topic}</span>
                      <span className="text-sm font-bold text-slate-900">{item.count}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                      <div
                        className={`h-full ${item.color} rounded-full transition-all duration-500`}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

        <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-slate-50 to-slate-100 p-4 border-b border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <PhoneCall className="w-5 h-5 text-blue-600" />
                  {language === 'tr' ? 'Arama Kayıtları' : 'Call Records'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {language === 'tr'
                    ? `${totalCount} kayıt bulundu`
                    : `${totalCount} records found`}
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-12 text-center">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
                <p className="mt-4 text-slate-600 font-medium">
                  {language === 'tr' ? 'Yükleniyor...' : 'Loading...'}
                </p>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-12 text-center">
                <PhoneCall className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500 text-lg font-medium">
                  {language === 'tr' ? 'Kayıt bulunamadı' : 'No records found'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredConversations.map((conv) => (
                  <div key={conv.id} className="p-5 hover:bg-gradient-to-r hover:from-blue-50 hover:to-transparent transition-all">
                    <div
                      className="flex items-center justify-between cursor-pointer group"
                      onClick={() => setExpandedCall(expandedCall === conv.id ? null : conv.id)}
                    >
                      <div className="flex-1 grid grid-cols-1 md:grid-cols-7 gap-4">
                        <div className="flex items-center gap-3">
                          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-2">
                            <User className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{conv.agent_name}</p>
                            {conv.direction === 'outbound' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-blue-100 text-blue-700">
                                <PhoneOutgoing className="w-3 h-3" />
                                {language === 'tr' ? 'Giden' : 'Outbound'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-emerald-100 text-emerald-700">
                                <PhoneIncoming className="w-3 h-3" />
                                {language === 'tr' ? 'Gelen' : 'Inbound'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-slate-500" />
                          <p className="text-sm text-slate-700 font-medium">{formatDate(conv.start_time_unix_secs)}</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-emerald-500" />
                          <p className="text-sm text-slate-700 font-medium">{formatDuration(conv.call_duration_secs)}</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-blue-500" />
                          <p className="text-sm text-slate-700 font-medium">{conv.message_count} msg</p>
                        </div>

                        {isSuperAdmin && conv.llm_cost_total && (
                          <div className="flex items-center gap-2">
                            <DollarSign className="w-4 h-4 text-amber-500" />
                            <p className="text-sm text-slate-700 font-medium">${conv.llm_cost_total.toFixed(3)}</p>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <span className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${getStatusColor(conv.call_successful)}`}>
                            {getStatusText(conv.call_successful)}
                          </span>
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          {canDelete && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteConfirm(conv.id);
                              }}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                              title={language === 'tr' ? 'Sil' : 'Delete'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          {expandedCall === conv.id ? (
                            <ChevronUp className="w-6 h-6 text-blue-600" />
                          ) : (
                            <ChevronDown className="w-6 h-6 text-slate-400" />
                          )}
                        </div>
                      </div>
                    </div>

                    {deleteConfirm === conv.id && (
                      <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setDeleteConfirm(null)}>
                        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 transform transition-all" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-3 text-red-600 mb-6">
                            <div className="bg-red-100 rounded-xl p-3">
                              <AlertTriangle className="w-6 h-6" />
                            </div>
                            <h3 className="text-xl font-bold">
                              {language === 'tr' ? 'Kaydı Sil' : 'Delete Record'}
                            </h3>
                          </div>
                          <p className="text-slate-600 mb-8 text-base">
                            {language === 'tr'
                              ? 'Bu arama kaydını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.'
                              : 'Are you sure you want to delete this call record? This action cannot be undone.'}
                          </p>
                          <div className="flex gap-3 justify-end">
                            <button
                              onClick={() => setDeleteConfirm(null)}
                              className="px-6 py-3 border-2 border-slate-300 rounded-xl hover:bg-slate-50 transition-all font-medium text-slate-700"
                            >
                              {language === 'tr' ? 'İptal' : 'Cancel'}
                            </button>
                            <button
                              onClick={() => deleteConversation(conv.id)}
                              className="px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all font-medium shadow-md"
                            >
                              {language === 'tr' ? 'Sil' : 'Delete'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {expandedCall === conv.id && (
                      <div className="mt-6 pt-6 border-t-2 border-slate-200 space-y-6 bg-gradient-to-br from-slate-50 via-blue-50 to-slate-50 p-6 rounded-2xl">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {conv.phone_number && (
                            <div className="bg-white p-5 rounded-xl border-2 border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                                {language === 'tr' ? 'Telefon Numarası' : 'Phone Number'}
                              </p>
                              <p className="text-base font-bold text-slate-900">{conv.phone_number}</p>
                            </div>
                          )}

                          {conv.customer_number && (
                            <div className="bg-white p-5 rounded-xl border-2 border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                                {language === 'tr' ? 'Müşteri Numarası' : 'Customer Number'}
                              </p>
                              <p className="text-base font-bold text-slate-900">{conv.customer_number}</p>
                            </div>
                          )}
                        </div>

                        {(conv.transcript_summary || conv.transcript_summary_tr) && (
                          <div className="bg-white p-6 rounded-xl border-2 border-blue-200 shadow-sm">
                            <div className="flex items-center gap-2 mb-4">
                              <MessageSquare className="w-5 h-5 text-blue-600" />
                              <p className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                                {language === 'tr' ? 'Özet' : 'Summary'}
                              </p>
                            </div>
                            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                              {language === 'tr' && conv.transcript_summary_tr
                                ? conv.transcript_summary_tr
                                : conv.transcript_summary}
                            </p>
                          </div>
                        )}

                        {conv.conversation_id && (
                          <div className="bg-gradient-to-br from-emerald-50 to-white p-6 rounded-xl border-2 border-emerald-200 shadow-sm">
                            <div className="flex items-center gap-3 mb-4">
                              <div className="bg-emerald-500 rounded-xl p-2">
                                <Volume2 className="w-5 h-5 text-white" />
                              </div>
                              <p className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                                {language === 'tr' ? 'Ses Kaydı' : 'Audio Recording'}
                              </p>
                            </div>
                            {audioBlobUrls[conv.id] ? (
                              <audio
                                controls
                                className="w-full rounded-lg"
                                src={audioBlobUrls[conv.id]}
                              >
                                Your browser does not support the audio element.
                              </audio>
                            ) : loadingAudio === conv.id ? (
                              <div className="flex items-center gap-3 text-blue-600 bg-blue-50 p-4 rounded-xl">
                                <RefreshCw className="w-5 h-5 animate-spin" />
                                <span className="text-sm font-medium">{language === 'tr' ? 'Ses kaydı yükleniyor...' : 'Loading audio...'}</span>
                              </div>
                            ) : (
                              <button
                                onClick={() => loadAudio(conv.id, conv.conversation_id)}
                                className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl hover:from-emerald-600 hover:to-emerald-700 transition-all font-medium shadow-md hover:shadow-lg"
                              >
                                <Volume2 className="w-5 h-5" />
                                {language === 'tr' ? 'Ses Kaydını Yükle' : 'Load Audio'}
                              </button>
                            )}
                          </div>
                        )}

                      {conv.transcript && (() => {
                        try {
                          let transcriptData;

                          if (typeof conv.transcript === 'string') {
                            try {
                              transcriptData = JSON.parse(conv.transcript);
                            } catch (parseError) {
                              return (
                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <p className="text-sm font-semibold text-gray-700 mb-2">
                                    {language === 'tr' ? 'Transcript' : 'Transcript'}
                                  </p>
                                  <p className="text-sm text-gray-600 whitespace-pre-wrap">
                                    {conv.transcript}
                                  </p>
                                </div>
                              );
                            }
                          } else {
                            transcriptData = conv.transcript;
                          }

                          if (Array.isArray(transcriptData) && transcriptData.length > 0) {
                            return (
                              <div className="bg-gray-900 p-4 rounded-lg border border-gray-700">
                                <p className="text-sm font-semibold text-gray-200 mb-3">
                                  {language === 'tr' ? 'Transcript' : 'Transcript'}
                                </p>
                                <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                                  {transcriptData.map((msg: any, idx: number) => (
                                    <div key={idx} className="space-y-1">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                          <span className={`text-xs font-bold ${
                                            msg.role === 'user' ? 'text-blue-400' : 'text-gray-400'
                                          }`}>
                                            {msg.role === 'user'
                                              ? (language === 'tr' ? 'Kullanıcı' : 'User')
                                              : (language === 'tr' ? 'Asistan' : 'Assistant')}
                                          </span>
                                        </div>
                                        <button
                                          className="text-gray-500 hover:text-gray-300 transition-colors"
                                          onClick={() => {
                                            navigator.clipboard.writeText(msg.message || msg.content || '');
                                          }}
                                          title={language === 'tr' ? 'Kopyala' : 'Copy'}
                                        >
                                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                          </svg>
                                        </button>
                                      </div>
                                      <div className="bg-gray-800 rounded-lg p-3 border border-gray-700">
                                        <p className="text-sm text-gray-200 whitespace-pre-wrap leading-relaxed">
                                          {msg.message || msg.content || ''}
                                        </p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          }
                        } catch (e) {
                          console.error('Failed to process transcript:', e);
                        }
                        return null;
                      })()}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

          {totalCount > itemsPerPage && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-gradient-to-r from-slate-50 to-slate-100">
              <div className="text-sm text-slate-700 font-medium">
                {language === 'tr'
                  ? `${(currentPage - 1) * itemsPerPage + 1}-${Math.min(currentPage * itemsPerPage, totalCount)} arası gösteriliyor, toplam ${totalCount} kayıt`
                  : `Showing ${(currentPage - 1) * itemsPerPage + 1}-${Math.min(currentPage * itemsPerPage, totalCount)} of ${totalCount} records`}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="flex items-center gap-1 px-4 py-2 border-2 border-slate-300 rounded-xl hover:bg-white hover:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-medium text-slate-700"
                >
                  <ChevronLeft className="w-4 h-4" />
                  {language === 'tr' ? 'Önceki' : 'Previous'}
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.ceil(totalCount / itemsPerPage) }, (_, i) => i + 1)
                    .filter(page => {
                      const distance = Math.abs(page - currentPage);
                      return distance === 0 || distance === 1 || page === 1 || page === Math.ceil(totalCount / itemsPerPage);
                    })
                    .map((page, idx, arr) => (
                      <React.Fragment key={page}>
                        {idx > 0 && arr[idx - 1] !== page - 1 && (
                          <span className="px-2 text-slate-400">...</span>
                        )}
                        <button
                          onClick={() => setCurrentPage(page)}
                          className={`px-4 py-2 rounded-xl font-medium transition-all ${
                            currentPage === page
                              ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-md'
                              : 'border-2 border-slate-300 text-slate-700 hover:bg-white hover:border-blue-500'
                          }`}
                        >
                          {page}
                        </button>
                      </React.Fragment>
                    ))}
                </div>
                <button
                  onClick={() => setCurrentPage(currentPage + 1)}
                  disabled={currentPage >= Math.ceil(totalCount / itemsPerPage)}
                  className="flex items-center gap-1 px-4 py-2 border-2 border-slate-300 rounded-xl hover:bg-white hover:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-medium text-slate-700"
                >
                  {language === 'tr' ? 'Sonraki' : 'Next'}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

      {deleteAllConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setDeleteAllConfirm(false)}>
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 transform transition-all" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 text-red-600 mb-6">
              <div className="bg-red-100 rounded-xl p-3">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold">
                {language === 'tr' ? 'Tüm Kayıtları Sil' : 'Delete All Records'}
              </h3>
            </div>
            <p className="text-slate-600 mb-8 text-base">
              {language === 'tr'
                ? `${conversations.length} arama kaydını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.`
                : `Are you sure you want to delete all ${conversations.length} call records? This action cannot be undone.`}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteAllConfirm(false)}
                className="px-6 py-3 border-2 border-slate-300 rounded-xl hover:bg-slate-50 transition-all font-medium text-slate-700"
              >
                {language === 'tr' ? 'İptal' : 'Cancel'}
              </button>
              <button
                onClick={deleteAllConversations}
                className="px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all font-medium shadow-md"
              >
                {language === 'tr' ? 'Tümünü Sil' : 'Delete All'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
