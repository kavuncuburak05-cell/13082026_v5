import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { PhoneCall, Clock, DollarSign, MessageSquare, TrendingUp, RefreshCw, Calendar, User, ChevronDown, ChevronUp, Trash2, AlertTriangle, X, Filter, Search, Download, Volume2, ChevronLeft, ChevronRight, PhoneIncoming, PhoneOutgoing } from 'lucide-react';

interface VapiCall {
  id: string;
  vapi_call_id: string;
  agent_name: string;
  call_summary_title: string | null;
  call_summary_title_tr: string | null;
  start_time_unix_secs: number;
  call_duration_secs: number;
  status: string;
  phone_number: string | null;
  customer_number: string | null;
  cost: number;
  message_count: number;
  transcript_summary: string | null;
  transcript_summary_tr: string | null;
  call_type: string;
  direction: string;
  created_at: string;
  transcript: Array<{ role: string; message: string; time?: number }> | null;
  analysis: any;
  artifact: any;
}

export default function VapiCallReports() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const [calls, setCalls] = useState<VapiCall[]>([]);
  const [filteredCalls, setFilteredCalls] = useState<VapiCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [expandedCall, setExpandedCall] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleteAllConfirm, setDeleteAllConfirm] = useState(false);
  const [syncResult, setSyncResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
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
    callsByStatus: { ended: 0, failed: 0, 'in-progress': 0 },
    callsByAgent: {} as Record<string, number>,
    callsByDirection: { inbound: 0, outbound: 0 },
    hourlyDistribution: Array(24).fill(0),
  });

  const isSuperAdmin = userProfile?.role === 'superadmin';
  const isAdmin = userProfile?.role === 'admin';
  const canDelete = isSuperAdmin || isAdmin;

  useEffect(() => {
    loadCalls();
  }, [currentPage, searchTerm, statusFilter, dateFilter]);

  const loadCalls = async () => {
    try {
      setLoading(true);

      let query = supabase
        .from('conversation_logs')
        .select('*', { count: 'exact' })
        .eq('platform', 'vapi');

      if (searchTerm) {
        query = query.or(`agent_name.ilike.%${searchTerm}%,phone_number.ilike.%${searchTerm}%,customer_number.ilike.%${searchTerm}%`);
      }

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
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

      // Parse JSON strings in transcript field
      const parsedData = (data || []).map(call => {
        let parsedTranscript = call.transcript;
        if (typeof parsedTranscript === 'string') {
          try {
            parsedTranscript = JSON.parse(parsedTranscript);
          } catch (e) {
            console.error('Failed to parse transcript for call:', call.id, e);
          }
        }
        return { ...call, transcript: parsedTranscript };
      });

      setCalls(parsedData);
      setFilteredCalls(parsedData);
      setTotalCount(count || 0);

      let statsQuery = supabase
        .from('conversation_logs')
        .select('call_duration_secs, cost')
        .eq('platform', 'vapi');

      if (searchTerm) {
        statsQuery = statsQuery.or(`agent_name.ilike.%${searchTerm}%,phone_number.ilike.%${searchTerm}%,customer_number.ilike.%${searchTerm}%`);
      }

      if (statusFilter !== 'all') {
        statsQuery = statsQuery.eq('status', statusFilter);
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
        .select('status, agent_name, direction, start_time_unix_secs')
        .eq('platform', 'vapi');

      if (searchTerm) {
        allCallsQuery = allCallsQuery.or(`agent_name.ilike.%${searchTerm}%,phone_number.ilike.%${searchTerm}%,customer_number.ilike.%${searchTerm}%`);
      }

      if (statusFilter !== 'all') {
        allCallsQuery = allCallsQuery.eq('status', statusFilter);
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
      console.error('Error loading calls:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteCall = async (callId: string) => {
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
        .eq('id', callId);

      if (error) {
        console.error('Delete error details:', error);
        throw error;
      }

      setCalls(calls.filter(call => call.id !== callId));
      setFilteredCalls(filteredCalls.filter(call => call.id !== callId));
      setDeleteConfirm(null);
      setExpandedCall(null);
      loadCalls();
    } catch (error: any) {
      console.error('Error deleting call:', error);
      alert(
        language === 'tr'
          ? `Silme hatası: ${error?.message || 'Bilinmeyen hata'}\n\nDetay: ${error?.details || 'Yok'}\n\nİpucu: ${error?.hint || 'Yok'}`
          : `Delete error: ${error?.message || 'Unknown error'}\n\nDetails: ${error?.details || 'None'}\n\nHint: ${error?.hint || 'None'}`
      );
    }
  };

  const deleteAllCalls = async () => {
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
        .eq('platform', 'vapi');

      if (error) {
        console.error('Delete all error details:', error);
        throw error;
      }

      setCalls([]);
      setFilteredCalls([]);
      setDeleteAllConfirm(false);
      loadCalls();
    } catch (error: any) {
      console.error('Error deleting all calls:', error);
      alert(
        language === 'tr'
          ? 'Silme hatası: ' + (error as Error).message
          : 'Delete error: ' + (error as Error).message
      );
    }
  };

  const exportToCSV = () => {
    const headers = isSuperAdmin
      ? ['Agent', 'Date', 'Duration', 'Status', 'Cost', 'Phone', 'Messages']
      : ['Agent', 'Date', 'Duration', 'Status', 'Phone', 'Messages'];
    const rows = filteredCalls.map(call => {
      const base = [
        call.agent_name,
        formatDate(call.start_time_unix_secs),
        formatDuration(call.call_duration_secs),
        call.status,
      ];
      if (isSuperAdmin) base.push(call.cost.toFixed(3));
      base.push(call.phone_number || '-', call.message_count.toString());
      return base;
    });

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vapi-calls-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const syncFromVapi = async () => {
    try {
      setSyncing(true);
      setSyncResult(null);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error(language === 'tr' ? 'Oturum bulunamadi' : 'No session');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sync-vapi-calls`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
            'Apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            'X-Client-Info': 'supabase-js-web',
          },
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        let parsed: any = {};
        try { parsed = JSON.parse(errorText); } catch {}
        const msg = parsed?.error || errorText;
        throw new Error(msg);
      }

      const result = await response.json();

      if (result.success) {
        await loadCalls();
        const parts = [];
        if (result.synced > 0) parts.push(`${result.synced} ${language === 'tr' ? 'yeni eklendi' : 'new'}`);
        if (result.updated > 0) parts.push(`${result.updated} ${language === 'tr' ? 'guncellendi' : 'updated'}`);
        if (result.errors > 0) parts.push(`${result.errors} ${language === 'tr' ? 'hata' : 'errors'}`);
        if (parts.length === 0) parts.push(language === 'tr' ? 'Zaten guncel' : 'Already up to date');
        setSyncResult({ type: 'success', message: parts.join(', ') + ` (${result.total} ${language === 'tr' ? 'toplam' : 'total'})` });
      } else {
        throw new Error(result.error || 'Sync failed');
      }
    } catch (error: any) {
      console.error('Error syncing:', error);
      setSyncResult({ type: 'error', message: error?.message || (language === 'tr' ? 'Senkronizasyon hatasi' : 'Sync error') });
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncResult(null), 8000);
    }
  };

  const calculateStats = (callData: Array<{ call_duration_secs: number; cost: number }>, totalCalls: number) => {
    const totalDuration = callData.reduce((sum, call) => sum + call.call_duration_secs, 0);
    const totalCost = callData.reduce((sum, call) => sum + call.cost, 0);
    const avgDuration = totalCalls > 0 ? totalDuration / totalCalls : 0;

    setStats({
      totalCalls,
      totalDuration,
      totalCost,
      avgDuration,
    });
  };

  const calculateChartData = (callData: Array<{ status: string; agent_name: string; direction: string; start_time_unix_secs: number }>) => {
    const statusCounts = { ended: 0, failed: 0, 'in-progress': 0 };
    const agentCounts: Record<string, number> = {};
    const directionCounts = { inbound: 0, outbound: 0 };
    const hourly = Array(24).fill(0);

    callData.forEach(call => {
      if (call.status === 'ended' || call.status === 'completed') {
        statusCounts.ended++;
      } else if (call.status === 'failed') {
        statusCounts.failed++;
      } else if (call.status === 'in-progress') {
        statusCounts['in-progress']++;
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
      case 'ended':
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'in-progress':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: string) => {
    if (language === 'tr') {
      switch (status.toLowerCase()) {
        case 'ended':
        case 'completed':
          return 'Tamamlandı';
        case 'in-progress':
          return 'Devam Ediyor';
        case 'failed':
          return 'Başarısız';
        default:
          return status;
      }
    }
    return status;
  };

  return (
    <div>
      <div className="space-y-4 max-w-[100vw]">
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                Sasistan B
              </h1>
              <p className="text-slate-600 mt-1 text-sm">
                {language === 'tr' ? 'Sesli asistan çağrılarınızı analiz edin ve yönetin' : 'Analyze and manage your voice assistant calls'}
              </p>
            </div>
            <PhoneCall className="w-10 h-10 text-blue-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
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
                  <option value="ended">{language === 'tr' ? 'Tamamlandı' : 'Completed'}</option>
                  <option value="in-progress">{language === 'tr' ? 'Devam Ediyor' : 'In Progress'}</option>
                  <option value="failed">{language === 'tr' ? 'Başarısız' : 'Failed'}</option>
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
                disabled={calls.length === 0}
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
                onClick={syncFromVapi}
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

          {syncResult && (
            <div className={`mt-3 flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium ${
              syncResult.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}>
              {syncResult.type === 'success' ? (
                <TrendingUp className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{syncResult.message}</span>
              <button onClick={() => setSyncResult(null)} className="ml-auto p-0.5 hover:opacity-70">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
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
                    const total = chartData.callsByStatus.ended + chartData.callsByStatus.failed + chartData.callsByStatus['in-progress'];
                    if (total === 0) return null;

                    const radius = 70;
                    const circumference = 2 * Math.PI * radius;
                    let offset = 0;

                    const segments = [
                      { count: chartData.callsByStatus.ended, color: '#10b981', label: language === 'tr' ? 'Başarılı' : 'Completed' },
                      { count: chartData.callsByStatus.failed, color: '#ef4444', label: language === 'tr' ? 'Başarısız' : 'Failed' },
                      { count: chartData.callsByStatus['in-progress'], color: '#f59e0b', label: language === 'tr' ? 'Devam Ediyor' : 'In Progress' },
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
                    {chartData.callsByStatus.ended + chartData.callsByStatus.failed + chartData.callsByStatus['in-progress']}
                  </p>
                  <p className="text-sm text-slate-500">{language === 'tr' ? 'Toplam' : 'Total'}</p>
                </div>
              </div>
              <div className="mt-6 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                    <span className="text-sm text-slate-600">{language === 'tr' ? 'Başarılı' : 'Completed'}</span>
                  </div>
                  <span className="text-sm font-bold text-slate-900">
                    {chartData.callsByStatus.ended} ({((chartData.callsByStatus.ended / (chartData.callsByStatus.ended + chartData.callsByStatus.failed + chartData.callsByStatus['in-progress']) || 0) * 100).toFixed(1)}%)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500"></div>
                    <span className="text-sm text-slate-600">{language === 'tr' ? 'Başarısız' : 'Failed'}</span>
                  </div>
                  <span className="text-sm font-bold text-slate-900">
                    {chartData.callsByStatus.failed} ({((chartData.callsByStatus.failed / (chartData.callsByStatus.ended + chartData.callsByStatus.failed + chartData.callsByStatus['in-progress']) || 0) * 100).toFixed(1)}%)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                    <span className="text-sm text-slate-600">{language === 'tr' ? 'Devam Ediyor' : 'In Progress'}</span>
                  </div>
                  <span className="text-sm font-bold text-slate-900">
                    {chartData.callsByStatus['in-progress']} ({((chartData.callsByStatus['in-progress'] / (chartData.callsByStatus.ended + chartData.callsByStatus.failed + chartData.callsByStatus['in-progress']) || 0) * 100).toFixed(1)}%)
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
                  value: stats.totalCalls > 0 ? Math.round((calls.reduce((sum, c) => sum + c.message_count, 0) / stats.totalCalls)) : 0,
                  color: 'from-blue-500 to-blue-600',
                  icon: <MessageSquare className="w-5 h-5" />
                },
                {
                  label: language === 'tr' ? 'Başarı Oranı' : 'Success Rate',
                  value: `${((chartData.callsByStatus.ended / (chartData.callsByStatus.ended + chartData.callsByStatus.failed + chartData.callsByStatus['in-progress']) || 0) * 100).toFixed(0)}%`,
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
            ) : filteredCalls.length === 0 ? (
              <div className="p-12 text-center">
                <PhoneCall className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500 text-lg font-medium">
                  {language === 'tr' ? 'Kayıt bulunamadı' : 'No records found'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredCalls.map((call) => (
                  <div key={call.id} className="p-5 hover:bg-gradient-to-r hover:from-blue-50 hover:to-transparent transition-all">
                  <div
                    className="flex items-center justify-between cursor-pointer group"
                    onClick={() => setExpandedCall(expandedCall === call.id ? null : call.id)}
                  >
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-7 gap-4">
                      <div className="flex items-center gap-2">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <User className="w-4 h-4 text-gray-400" />
                            <p className="font-medium text-gray-900">{call.agent_name}</p>
                          </div>
                          {call.call_type === 'web' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M4.083 9h1.946c.089-1.546.383-2.97.837-4.118A6.004 6.004 0 004.083 9zM10 2a8 8 0 100 16 8 8 0 000-16zm0 2c-.076 0-.232.032-.465.262-.238.234-.497.623-.737 1.182-.389.907-.673 2.142-.766 3.556h3.936c-.093-1.414-.377-2.649-.766-3.556-.24-.56-.5-.948-.737-1.182C10.232 4.032 10.076 4 10 4zm3.971 5c-.089-1.546-.383-2.97-.837-4.118A6.004 6.004 0 0115.917 9h-1.946zm-2.003 2H8.032c.093 1.414.377 2.649.766 3.556.24.56.5.948.737 1.182.233.23.389.262.465.262.076 0 .232-.032.465-.262.238-.234.498-.623.737-1.182.389-.907.673-2.142.766-3.556zm1.166 4.118c.454-1.147.748-2.572.837-4.118h1.946a6.004 6.004 0 01-2.783 4.118zm-6.268 0C6.412 13.97 6.118 12.546 6.03 11H4.083a6.004 6.004 0 002.783 4.118z" clipRule="evenodd" />
                              </svg>
                              Web
                            </span>
                          ) : call.call_type === 'outbound' || call.direction === 'outbound' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              <PhoneOutgoing className="w-3 h-3" />
                              {language === 'tr' ? 'Giden' : 'Outbound'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              <PhoneIncoming className="w-3 h-3" />
                              {language === 'tr' ? 'Gelen' : 'Inbound'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <p className="text-sm text-gray-600">{formatDate(call.start_time_unix_secs)}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-gray-400" />
                        <p className="text-sm text-gray-600">{formatDuration(call.call_duration_secs)}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-gray-400" />
                        <p className="text-sm text-gray-600">{call.message_count} msg</p>
                      </div>

                      {isSuperAdmin && (
                        <div className="flex items-center gap-2">
                          <DollarSign className="w-4 h-4 text-gray-400" />
                          <p className="text-sm text-gray-600">${call.cost.toFixed(3)}</p>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(call.status)}`}>
                          {getStatusText(call.status)}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        {canDelete && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirm(call.id);
                            }}
                            className="p-1 text-red-600 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                            title={language === 'tr' ? 'Sil' : 'Delete'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                        {expandedCall === call.id ? (
                          <ChevronUp className="w-5 h-5 text-gray-400" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-gray-400" />
                        )}
                      </div>
                    </div>
                  </div>

                  {deleteConfirm === call.id && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setDeleteConfirm(null)}>
                      <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-3 text-red-600 mb-4">
                          <AlertTriangle className="w-6 h-6" />
                          <h3 className="text-lg font-semibold">
                            {language === 'tr' ? 'Kaydı Sil' : 'Delete Record'}
                          </h3>
                        </div>
                        <p className="text-gray-600 mb-6">
                          {language === 'tr'
                            ? 'Bu arama kaydını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.'
                            : 'Are you sure you want to delete this call record? This action cannot be undone.'}
                        </p>
                        <div className="flex gap-3 justify-end">
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                          >
                            {language === 'tr' ? 'İptal' : 'Cancel'}
                          </button>
                          <button
                            onClick={() => deleteCall(call.id)}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                          >
                            {language === 'tr' ? 'Sil' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {expandedCall === call.id && (
                    <div className="mt-4 pt-4 border-t border-gray-200 space-y-4 bg-gradient-to-br from-gray-50 to-white p-6 rounded-lg shadow-sm">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {call.phone_number && (
                          <div className="bg-white p-4 rounded-lg border border-gray-200">
                            <p className="text-sm font-semibold text-gray-700 mb-1">
                              {language === 'tr' ? 'Telefon Numarası' : 'Phone Number'}
                            </p>
                            <p className="text-sm text-gray-900">{call.phone_number}</p>
                          </div>
                        )}

                        {call.customer_number && (
                          <div className="bg-white p-4 rounded-lg border border-gray-200">
                            <p className="text-sm font-semibold text-gray-700 mb-1">
                              {language === 'tr' ? 'Müşteri Numarası' : 'Customer Number'}
                            </p>
                            <p className="text-sm text-gray-900">{call.customer_number}</p>
                          </div>
                        )}
                      </div>

                      {(call.transcript_summary || call.transcript_summary_tr) && (
                        <div className="bg-white p-4 rounded-lg border border-gray-200">
                          <p className="text-sm font-semibold text-gray-700 mb-2">
                            {language === 'tr' ? 'Özet' : 'Summary'}
                          </p>
                          <p className="text-sm text-gray-600 whitespace-pre-wrap">
                            {language === 'tr' && call.transcript_summary_tr
                              ? call.transcript_summary_tr
                              : call.transcript_summary}
                          </p>
                        </div>
                      )}

                      {call.artifact?.recordingUrl && (
                        <div className="bg-white p-4 rounded-lg border border-gray-200">
                          <div className="flex items-center gap-2 mb-3">
                            <Volume2 className="w-5 h-5 text-green-600" />
                            <p className="text-sm font-semibold text-gray-700">
                              {language === 'tr' ? 'Ses Kaydı' : 'Audio Recording'}
                            </p>
                          </div>
                          <audio
                            controls
                            className="w-full"
                            src={call.artifact.recordingUrl}
                          >
                            Your browser does not support the audio element.
                          </audio>
                        </div>
                      )}

                      <div className="bg-white p-4 rounded-lg border border-orange-200">
                        <div className="flex items-center gap-2 mb-3">
                          <MessageSquare className="w-5 h-5 text-orange-600" />
                          <p className="text-sm font-semibold text-gray-700">
                            {language === 'tr' ? 'AI CRM' : 'AI CRM'}
                          </p>
                        </div>
                        {call.analysis?.structuredData && Object.keys(call.analysis.structuredData).length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {Object.entries(call.analysis.structuredData).map(([key, value]) => {
                              if (value === null || value === undefined || value === '') {
                                return null;
                              }

                              const displayKey = key
                                .replace(/_/g, ' ')
                                .replace(/\b\w/g, (l) => l.toUpperCase());

                              let displayValue = value;
                              if (typeof value === 'boolean') {
                                displayValue = value ? (language === 'tr' ? 'Evet' : 'Yes') : (language === 'tr' ? 'Hayır' : 'No');
                              } else if (typeof value === 'object') {
                                displayValue = JSON.stringify(value, null, 2);
                              } else {
                                displayValue = String(value);
                              }

                              return (
                                <div key={key} className="bg-orange-50 p-3 rounded-lg border border-orange-100">
                                  <p className="text-xs font-semibold text-orange-700 uppercase mb-1">
                                    {displayKey}
                                  </p>
                                  <p className="text-sm text-gray-900 font-medium whitespace-pre-wrap break-words">
                                    {displayValue}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="bg-orange-50 p-6 rounded-lg border border-orange-100 text-center">
                            <div className="flex flex-col items-center justify-center space-y-3">
                              <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center">
                                <MessageSquare className="w-8 h-8 text-orange-400" />
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-gray-700 mb-1">
                                  {language === 'tr' ? 'Yapılandırılmış Veri Yok' : 'No Structured Data'}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {language === 'tr'
                                    ? 'Agent\'ınızda structured data tanımlanmamış. Agent ayarlarından ekleyebilirsiniz.'
                                    : 'Structured data is not configured in your agent. You can add it from agent settings.'}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {(() => {
                        let transcriptData = call.transcript;
                        if (typeof transcriptData === 'string') {
                          try {
                            transcriptData = JSON.parse(transcriptData);
                          } catch (e) {
                            console.error('Failed to parse transcript:', e);
                            return null;
                          }
                        }

                        if (Array.isArray(transcriptData)) {
                          transcriptData = transcriptData.filter((msg: any) => msg.role !== 'system');
                        }

                        return transcriptData && Array.isArray(transcriptData) && transcriptData.length > 0 && (
                          <div className="bg-gray-900 p-4 rounded-lg border border-gray-700">
                            <p className="text-sm font-semibold text-gray-200 mb-3">
                              {language === 'tr' ? 'Transcripts' : 'Transcripts'}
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
                                        ? (language === 'tr' ? 'User' : 'User')
                                        : (language === 'tr' ? 'Assistant' : 'Assistant')}
                                    </span>
                                    {msg.time && (
                                      <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">
                                        {new Date(msg.time).toLocaleTimeString(language === 'tr' ? 'tr-TR' : 'en-US', {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                          second: '2-digit'
                                        })}
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    className="text-gray-500 hover:text-gray-300 transition-colors"
                                    onClick={() => {
                                      navigator.clipboard.writeText(msg.message);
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
                                    {msg.message}
                                  </p>
                                </div>
                              </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {totalCount > itemsPerPage && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 bg-gray-50">
            <div className="text-sm text-gray-600">
              {language === 'tr'
                ? `${(currentPage - 1) * itemsPerPage + 1}-${Math.min(currentPage * itemsPerPage, totalCount)} arası gösteriliyor, toplam ${totalCount} kayıt`
                : `Showing ${(currentPage - 1) * itemsPerPage + 1}-${Math.min(currentPage * itemsPerPage, totalCount)} of ${totalCount} records`}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
                        <span className="px-2 text-gray-400">...</span>
                      )}
                      <button
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-2 rounded-lg transition-colors ${
                          currentPage === page
                            ? 'bg-blue-600 text-white'
                            : 'border border-gray-300 hover:bg-white'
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
                className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {language === 'tr' ? 'Sonraki' : 'Next'}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {deleteAllConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setDeleteAllConfirm(false)}>
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 text-red-600 mb-4">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-lg font-semibold">
                {language === 'tr' ? 'Tüm Kayıtları Sil' : 'Delete All Records'}
              </h3>
            </div>
            <p className="text-gray-600 mb-6">
              {language === 'tr'
                ? `${calls.length} arama kaydını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.`
                : `Are you sure you want to delete all ${calls.length} call records? This action cannot be undone.`}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteAllConfirm(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                {language === 'tr' ? 'İptal' : 'Cancel'}
              </button>
              <button
                onClick={deleteAllCalls}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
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
