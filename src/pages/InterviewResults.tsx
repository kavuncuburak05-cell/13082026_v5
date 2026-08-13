import { useState, useEffect } from 'react';
import { PhoneCall, CheckCircle, XCircle, Clock, Users, TrendingUp, Filter, Download, Calendar, Phone, PieChart, BarChart3, RefreshCw, PhoneIncoming, PhoneOutgoing, ChevronLeft, ChevronRight, X, SlidersHorizontal, ArrowUpDown } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';

interface InterviewStat {
  label: string;
  value: number | string;
  icon: any;
  color: string;
  bgColor: string;
  change?: string;
}

interface ConversationLog {
  id: string;
  conversation_id: string;
  agent_name: string;
  agent_name_tr?: string;
  start_time_unix_secs: number;
  call_duration_secs: number;
  message_count: number;
  status: string;
  status_tr?: string;
  call_successful: string;
  transcript_summary: string;
  summary_tr?: string;
  call_summary_title: string;
  call_summary_title_tr?: string;
  direction: string;
  audio_url?: string;
  transcript?: string;
  created_at: string;
}

export function InterviewResults() {
  const { language } = useLanguage();
  const [filterStatus, setFilterStatus] = useState<'all' | 'completed' | 'failed' | 'no-answer'>('all');
  const [filterAgent, setFilterAgent] = useState<string>('all');
  const [filterDirection, setFilterDirection] = useState<'all' | 'inbound' | 'outbound'>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [sortBy, setSortBy] = useState<'date' | 'duration' | 'agent'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);
  const [conversations, setConversations] = useState<ConversationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('conversation_logs')
        .select('*')
        .order('start_time_unix_secs', { ascending: false });

      if (error) throw error;
      setConversations(data || []);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadConversations();
    setRefreshing(false);
  };

  const successfulCalls = conversations.filter(c => c.call_successful === 'success').length;
  const failedCalls = conversations.filter(c => c.call_successful === 'failure' || c.status.toLowerCase() === 'failed').length;
  const noAnswerCalls = conversations.filter(c => c.status.toLowerCase() === 'initiated' || c.call_successful === 'unanswered').length;
  const totalCalls = successfulCalls + failedCalls + noAnswerCalls;
  const successRate = totalCalls > 0 ? ((successfulCalls / totalCalls) * 100).toFixed(1) : 0;

  const totalDurationSecs = conversations.reduce((sum, c) => sum + (c.call_duration_secs || 0), 0);
  const totalDurationHours = (totalDurationSecs / 3600).toFixed(1);
  const avgDurationMins = totalCalls > 0 ? Math.floor(totalDurationSecs / totalCalls / 60) : 0;
  const avgDurationSecs = totalCalls > 0 ? Math.floor((totalDurationSecs / totalCalls) % 60) : 0;

  const agentPerformance: Record<string, { total: number; successful: number }> = {};
  conversations.forEach(c => {
    const agentName = language === 'tr' ? (c.agent_name_tr || c.agent_name) : c.agent_name;
    if (!agentPerformance[agentName]) {
      agentPerformance[agentName] = { total: 0, successful: 0 };
    }
    agentPerformance[agentName].total++;
    if (c.call_successful === 'success') {
      agentPerformance[agentName].successful++;
    }
  });

  const agentStats = Object.entries(agentPerformance).map(([name, stats]) => ({
    name,
    successRate: stats.total > 0 ? ((stats.successful / stats.total) * 100).toFixed(0) : '0'
  })).sort((a, b) => parseFloat(b.successRate) - parseFloat(a.successRate));

  const stats: InterviewStat[] = [
    {
      label: language === 'tr' ? 'Toplam Arama' : 'Total Calls',
      value: totalCalls,
      icon: PhoneCall,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
    },
    {
      label: language === 'tr' ? 'Başarılı Mülakat' : 'Successful Interviews',
      value: successfulCalls,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    {
      label: language === 'tr' ? 'Başarısız Mülakat' : 'Failed Interviews',
      value: failedCalls,
      icon: XCircle,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
    },
    {
      label: language === 'tr' ? 'Cevapsız' : 'No Answer',
      value: noAnswerCalls,
      icon: Clock,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100',
    },
    {
      label: language === 'tr' ? 'Uygun Aday' : 'Qualified Candidates',
      value: successfulCalls,
      icon: Users,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
    },
    {
      label: language === 'tr' ? 'Başarı Oranı' : 'Success Rate',
      value: `${successRate}%`,
      icon: TrendingUp,
      color: 'text-cyan-600',
      bgColor: 'bg-cyan-100',
    }
  ];

  const uniqueAgents = Array.from(new Set(conversations.map(c =>
    language === 'tr' ? (c.agent_name_tr || c.agent_name) : c.agent_name
  ))).sort();

  const clearAllFilters = () => {
    setFilterStatus('all');
    setFilterAgent('all');
    setFilterDirection('all');
    setDateFrom('');
    setDateTo('');
    setSortBy('date');
    setSortOrder('desc');
  };

  const hasActiveFilters = filterStatus !== 'all' || filterAgent !== 'all' || filterDirection !== 'all' || dateFrom || dateTo;

  let filteredConversations = conversations.filter(c => {
    const statusMatch = filterStatus === 'all' || (
      (filterStatus === 'completed' && c.call_successful === 'success') ||
      (filterStatus === 'failed' && (c.call_successful === 'failure' || c.status.toLowerCase() === 'failed')) ||
      (filterStatus === 'no-answer' && (c.status.toLowerCase() === 'initiated' || c.call_successful === 'unanswered'))
    );

    const agentName = language === 'tr' ? (c.agent_name_tr || c.agent_name) : c.agent_name;
    const agentMatch = filterAgent === 'all' || agentName === filterAgent;

    const directionMatch = filterDirection === 'all' || c.direction === filterDirection;

    const callDate = new Date(c.start_time_unix_secs * 1000);
    const dateFromMatch = !dateFrom || callDate >= new Date(dateFrom);
    const dateToMatch = !dateTo || callDate <= new Date(dateTo + 'T23:59:59');

    return statusMatch && agentMatch && directionMatch && dateFromMatch && dateToMatch;
  });

  // Apply sorting
  filteredConversations = [...filteredConversations].sort((a, b) => {
    let comparison = 0;

    if (sortBy === 'date') {
      comparison = a.start_time_unix_secs - b.start_time_unix_secs;
    } else if (sortBy === 'duration') {
      comparison = a.call_duration_secs - b.call_duration_secs;
    } else if (sortBy === 'agent') {
      const agentA = language === 'tr' ? (a.agent_name_tr || a.agent_name) : a.agent_name;
      const agentB = language === 'tr' ? (b.agent_name_tr || b.agent_name) : b.agent_name;
      comparison = agentA.localeCompare(agentB);
    }

    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const totalPages = Math.ceil(filteredConversations.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedConversations = filteredConversations.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus, filterAgent]);

  const getStatusBadge = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'done' || statusLower === 'completed') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">
          <CheckCircle className="w-3 h-3" />
          {language === 'tr' ? 'Başarılı' : 'Success'}
        </span>
      );
    }
    if (statusLower === 'failed') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700">
          <XCircle className="w-3 h-3" />
          {language === 'tr' ? 'Başarısız' : 'Failed'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-700">
        <Clock className="w-3 h-3" />
        {language === 'tr' ? 'Cevapsız' : 'No Answer'}
      </span>
    );
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDateTime = (unixSecs: number) => {
    const date = new Date(unixSecs * 1000);
    return date.toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDirectionBadge = (direction: string) => {
    const directionLower = direction.toLowerCase();
    if (directionLower === 'inbound') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
          <PhoneIncoming className="w-3 h-3" />
          {language === 'tr' ? 'Gelen' : 'Inbound'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-700">
        <PhoneOutgoing className="w-3 h-3" />
        {language === 'tr' ? 'Giden' : 'Outbound'}
      </span>
    );
  };

  const handleExport = () => {
    const csvContent = [
      ['Agent', 'Date', 'Duration', 'Direction', 'Status', 'Summary'].join(','),
      ...filteredConversations.map(c => [
        language === 'tr' ? (c.agent_name_tr || c.agent_name) : c.agent_name,
        formatDateTime(c.start_time_unix_secs),
        formatDuration(c.call_duration_secs),
        c.direction === 'inbound' ? (language === 'tr' ? 'Gelen' : 'Inbound') : (language === 'tr' ? 'Giden' : 'Outbound'),
        c.status,
        (language === 'tr' ? (c.summary_tr || c.transcript_summary) : c.transcript_summary).replace(/,/g, ';')
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `call-results-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const successPercentage = totalCalls > 0 ? (successfulCalls / totalCalls) * 100 : 0;
  const failedPercentage = totalCalls > 0 ? (failedCalls / totalCalls) * 100 : 0;
  const noAnswerPercentage = totalCalls > 0 ? (noAnswerCalls / totalCalls) * 100 : 0;

  const circumference = 2 * Math.PI * 80;
  const successDashOffset = circumference - (circumference * successPercentage / 100);
  const failedDashOffset = circumference - (circumference * failedPercentage / 100);
  const noAnswerDashOffset = circumference - (circumference * noAnswerPercentage / 100);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-50">
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-4" />
            <p className="text-gray-600">{language === 'tr' ? 'Veriler yükleniyor...' : 'Loading data...'}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="space-y-4 max-w-[100vw]">
      <div className="flex justify-end mb-4">
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-semibold transition-all shadow-md hover:shadow-lg"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          {language === 'tr' ? 'Yenile' : 'Refresh'}
        </button>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Pie Chart - Call Status Distribution */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-6">
            <PieChart className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-900">
              {language === 'tr' ? 'Arama Durumu Dağılımı' : 'Call Status Distribution'}
            </h3>
          </div>
          <div className="relative">
            <svg viewBox="0 0 200 200" className="w-full max-w-[280px] mx-auto">
              {totalCalls > 0 && (
                <>
                  <circle
                    cx="100"
                    cy="100"
                    r="80"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="40"
                    strokeDasharray={`${circumference * successPercentage / 100} ${circumference}`}
                    strokeDashoffset={0}
                    transform="rotate(-90 100 100)"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r="80"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="40"
                    strokeDasharray={`${circumference * failedPercentage / 100} ${circumference}`}
                    strokeDashoffset={-circumference * successPercentage / 100}
                    transform="rotate(-90 100 100)"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r="80"
                    fill="none"
                    stroke="#f97316"
                    strokeWidth="40"
                    strokeDasharray={`${circumference * noAnswerPercentage / 100} ${circumference}`}
                    strokeDashoffset={-circumference * (successPercentage + failedPercentage) / 100}
                    transform="rotate(-90 100 100)"
                  />
                </>
              )}
              <text x="100" y="95" textAnchor="middle" className="text-3xl font-bold" fill="#111827">
                {totalCalls}
              </text>
              <text x="100" y="115" textAnchor="middle" className="text-sm" fill="#6b7280">
                {language === 'tr' ? 'Toplam' : 'Total'}
              </text>
            </svg>
          </div>
          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-green-500"></div>
                <span className="text-sm text-gray-700">{language === 'tr' ? 'Başarılı' : 'Successful'}</span>
              </div>
              <span className="text-sm font-semibold text-gray-900">{successfulCalls} ({successPercentage.toFixed(1)}%)</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-red-500"></div>
                <span className="text-sm text-gray-700">{language === 'tr' ? 'Başarısız' : 'Failed'}</span>
              </div>
              <span className="text-sm font-semibold text-gray-900">{failedCalls} ({failedPercentage.toFixed(1)}%)</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-orange-500"></div>
                <span className="text-sm text-gray-700">{language === 'tr' ? 'Cevapsız' : 'No Answer'}</span>
              </div>
              <span className="text-sm font-semibold text-gray-900">{noAnswerCalls} ({noAnswerPercentage.toFixed(1)}%)</span>
            </div>
          </div>
        </div>

        {/* Agent Distribution */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-6">
            <Users className="w-5 h-5 text-indigo-600" />
            <h3 className="text-lg font-semibold text-gray-900">
              {language === 'tr' ? 'Asistan Dağılımı' : 'Agent Distribution'}
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {agentStats.slice(0, 8).map((agent, idx) => {
              const count = conversations.filter(c =>
                (language === 'tr' ? (c.agent_name_tr || c.agent_name) : c.agent_name) === agent.name
              ).length;
              const colors = [
                'bg-blue-100 text-blue-700 border-blue-300',
                'bg-purple-100 text-purple-700 border-purple-300',
                'bg-green-100 text-green-700 border-green-300',
                'bg-orange-100 text-orange-700 border-orange-300',
                'bg-pink-100 text-pink-700 border-pink-300',
                'bg-cyan-100 text-cyan-700 border-cyan-300',
                'bg-indigo-100 text-indigo-700 border-indigo-300',
                'bg-teal-100 text-teal-700 border-teal-300',
              ];
              return (
                <div key={idx} className={`border-2 ${colors[idx % colors.length]} rounded-lg p-4 text-center`}>
                  <p className="text-2xl font-bold mb-1">{count}</p>
                  <p className="text-xs font-medium line-clamp-2">{agent.name}</p>
                </div>
              );
            })}
            {agentStats.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-4 col-span-4">
                {language === 'tr' ? 'Henüz veri yok' : 'No data yet'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Analytics Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        {/* Topic Distribution */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-6">
            <TrendingUp className="w-5 h-5 text-green-600" />
            <h3 className="text-lg font-semibold text-gray-900">
              {language === 'tr' ? 'Konu Dağılımı' : 'Topic Distribution'}
            </h3>
          </div>
          <div className="space-y-4">
            {(() => {
              const topics: Record<string, number> = {};
              filteredConversations.forEach(c => {
                const summary = language === 'tr' ? (c.summary_tr || c.transcript_summary) : c.transcript_summary;
                const keywords = ['randevu', 'rezervasyon', 'appointment', 'booking', 'bilgi', 'information', 'yardım', 'help', 'teknik', 'technical'];
                keywords.forEach(keyword => {
                  if (summary?.toLowerCase().includes(keyword.toLowerCase())) {
                    const label = keyword.charAt(0).toUpperCase() + keyword.slice(1);
                    topics[label] = (topics[label] || 0) + 1;
                  }
                });
              });

              const sortedTopics = Object.entries(topics).sort((a, b) => b[1] - a[1]).slice(0, 5);
              const maxCount = sortedTopics[0]?.[1] || 1;

              return sortedTopics.length > 0 ? sortedTopics.map(([topic, count], idx) => (
                <div key={idx}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-700">{topic}</span>
                    <span className="text-sm font-bold text-gray-900">{count}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${
                        idx === 0 ? 'bg-gradient-to-r from-green-500 to-green-600' :
                        idx === 1 ? 'bg-gradient-to-r from-blue-500 to-blue-600' :
                        idx === 2 ? 'bg-gradient-to-r from-purple-500 to-purple-600' :
                        idx === 3 ? 'bg-gradient-to-r from-orange-500 to-orange-600' :
                        'bg-gradient-to-r from-pink-500 to-pink-600'
                      }`}
                      style={{ width: `${(count / maxCount) * 100}%` }}
                    ></div>
                  </div>
                </div>
              )) : (
                <p className="text-sm text-gray-500 text-center py-8">
                  {language === 'tr' ? 'Henüz veri yok' : 'No data yet'}
                </p>
              );
            })()}
          </div>
        </div>

        {/* Call Content Analysis */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-6">
            <Users className="w-5 h-5 text-indigo-600" />
            <h3 className="text-lg font-semibold text-gray-900">
              {language === 'tr' ? 'Arama İçerik Analizi' : 'Call Content Analysis'}
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-700 font-medium mb-1">
                {language === 'tr' ? 'Ortalama Mesaj' : 'Avg Messages'}
              </p>
              <p className="text-3xl font-bold text-blue-700">
                {filteredConversations.length > 0
                  ? Math.round(filteredConversations.reduce((acc, c) => acc + (c.message_count || 0), 0) / filteredConversations.length)
                  : 0}
              </p>
            </div>
            <div className="bg-green-50 border-2 border-green-200 rounded-lg p-4">
              <p className="text-sm text-green-700 font-medium mb-1">
                {language === 'tr' ? 'Başarı Oranı' : 'Success Rate'}
              </p>
              <p className="text-3xl font-bold text-green-700">
                {filteredConversations.length > 0
                  ? Math.round((filteredConversations.filter(c => c.call_successful === 'success').length / filteredConversations.length) * 100)
                  : 0}%
              </p>
            </div>
            <div className="bg-purple-50 border-2 border-purple-200 rounded-lg p-4">
              <p className="text-sm text-purple-700 font-medium mb-1">
                {language === 'tr' ? 'Ortalama Süre' : 'Avg Duration'}
              </p>
              <p className="text-3xl font-bold text-purple-700">
                {filteredConversations.length > 0
                  ? Math.round(filteredConversations.reduce((acc, c) => acc + (c.call_duration_secs || 0), 0) / filteredConversations.length / 60)
                  : 0}dk
              </p>
            </div>
            <div className="bg-orange-50 border-2 border-orange-200 rounded-lg p-4">
              <p className="text-sm text-orange-700 font-medium mb-1">
                {language === 'tr' ? 'Toplam Süre' : 'Total Duration'}
              </p>
              <p className="text-3xl font-bold text-orange-700">
                {filteredConversations.length > 0
                  ? (filteredConversations.reduce((acc, c) => acc + (c.call_duration_secs || 0), 0) / 3600).toFixed(1)
                  : 0}sa
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Advanced Filters */}
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden mt-4">
        {/* Filter Header */}
        <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <SlidersHorizontal className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-900">
              {language === 'tr' ? 'Gelişmiş Filtreler' : 'Advanced Filters'}
            </h3>
            {hasActiveFilters && (
              <span className="px-2 py-1 bg-blue-600 text-white text-xs font-semibold rounded-full">
                {language === 'tr' ? 'Aktif' : 'Active'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-sm font-semibold transition-all"
              >
                <X className="w-4 h-4" />
                {language === 'tr' ? 'Temizle' : 'Clear'}
              </button>
            )}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="inline-flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 rounded-lg text-sm font-semibold transition-all"
            >
              <Filter className="w-4 h-4" />
              {showFilters ? (language === 'tr' ? 'Gizle' : 'Hide') : (language === 'tr' ? 'Göster' : 'Show')}
            </button>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold transition-all shadow-md hover:shadow-lg"
            >
              <Download className="w-4 h-4" />
              {language === 'tr' ? 'Raporu İndir' : 'Export'}
            </button>
          </div>
        </div>

        {/* Filter Content */}
        {showFilters && (
          <div className="p-4 space-y-4 bg-gray-50">
            {/* Status Filter */}
            <div className="bg-white rounded-lg p-4 border border-slate-200">
              <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                <CheckCircle className="w-4 h-4 text-blue-600" />
                {language === 'tr' ? 'Durum' : 'Status'}
              </label>
              <div className="flex flex-wrap gap-2">
                {(['all', 'completed', 'failed', 'no-answer'] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => setFilterStatus(status)}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      filterStatus === status
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {status === 'all' && (language === 'tr' ? 'Tümü' : 'All')}
                    {status === 'completed' && (language === 'tr' ? 'Başarılı' : 'Success')}
                    {status === 'failed' && (language === 'tr' ? 'Başarısız' : 'Failed')}
                    {status === 'no-answer' && (language === 'tr' ? 'Cevapsız' : 'No Answer')}
                  </button>
                ))}
              </div>
            </div>

            {/* Direction Filter */}
            <div className="bg-white rounded-lg p-4 border border-slate-200">
              <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                <Phone className="w-4 h-4 text-indigo-600" />
                {language === 'tr' ? 'Arama Yönü' : 'Call Direction'}
              </label>
              <div className="flex flex-wrap gap-2">
                {(['all', 'inbound', 'outbound'] as const).map((direction) => (
                  <button
                    key={direction}
                    onClick={() => setFilterDirection(direction)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      filterDirection === direction
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {direction === 'all' && (language === 'tr' ? 'Tümü' : 'All')}
                    {direction === 'inbound' && (
                      <>
                        <PhoneIncoming className="w-4 h-4" />
                        {language === 'tr' ? 'Gelen' : 'Inbound'}
                      </>
                    )}
                    {direction === 'outbound' && (
                      <>
                        <PhoneOutgoing className="w-4 h-4" />
                        {language === 'tr' ? 'Giden' : 'Outbound'}
                      </>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Agent Filter */}
            {uniqueAgents.length > 0 && (
              <div className="bg-white rounded-lg p-4 border border-slate-200">
                <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                  <Users className="w-4 h-4 text-purple-600" />
                  {language === 'tr' ? 'AI Asistan' : 'AI Agent'}
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setFilterAgent('all')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      filterAgent === 'all'
                        ? 'bg-purple-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {language === 'tr' ? 'Tümü' : 'All'}
                  </button>
                  {uniqueAgents.slice(0, 10).map((agent) => (
                    <button
                      key={agent}
                      onClick={() => setFilterAgent(agent)}
                      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                        filterAgent === agent
                          ? 'bg-purple-600 text-white shadow-md'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {agent}
                    </button>
                  ))}
                  {uniqueAgents.length > 10 && (
                    <span className="px-4 py-2 text-sm text-gray-500">
                      +{uniqueAgents.length - 10} {language === 'tr' ? 'daha' : 'more'}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Date Range Filter */}
            <div className="bg-white rounded-lg p-4 border border-slate-200">
              <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                <Calendar className="w-4 h-4 text-green-600" />
                {language === 'tr' ? 'Tarih Aralığı' : 'Date Range'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    {language === 'tr' ? 'Başlangıç Tarihi' : 'From Date'}
                  </label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    {language === 'tr' ? 'Bitiş Tarihi' : 'To Date'}
                  </label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {/* Sort Options */}
            <div className="bg-white rounded-lg p-4 border border-slate-200">
              <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
                <ArrowUpDown className="w-4 h-4 text-orange-600" />
                {language === 'tr' ? 'Sıralama' : 'Sort By'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    {language === 'tr' ? 'Sıralama Kriteri' : 'Sort Field'}
                  </label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'date' | 'duration' | 'agent')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  >
                    <option value="date">{language === 'tr' ? 'Tarih' : 'Date'}</option>
                    <option value="duration">{language === 'tr' ? 'Süre' : 'Duration'}</option>
                    <option value="agent">{language === 'tr' ? 'Asistan' : 'Agent'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    {language === 'tr' ? 'Sıralama Yönü' : 'Sort Order'}
                  </label>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  >
                    <option value="desc">{language === 'tr' ? 'Azalan' : 'Descending'}</option>
                    <option value="asc">{language === 'tr' ? 'Artan' : 'Ascending'}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Filter Summary */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <Filter className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-blue-900">
                  <span className="font-semibold">
                    {language === 'tr'
                      ? `${filteredConversations.length} sonuç gösteriliyor`
                      : `Showing ${filteredConversations.length} results`}
                  </span>
                  {conversations.length !== filteredConversations.length && (
                    <span className="text-blue-700">
                      {' '}({language === 'tr' ? 'toplam' : 'out of'} {conversations.length})
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Interview Records Table */}
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden mt-4">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  {language === 'tr' ? 'AI Asistan' : 'AI Agent'}
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  {language === 'tr' ? 'Tarih & Saat' : 'Date & Time'}
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  {language === 'tr' ? 'Süre' : 'Duration'}
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  {language === 'tr' ? 'Yön' : 'Direction'}
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  {language === 'tr' ? 'Durum' : 'Status'}
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  {language === 'tr' ? 'Özet' : 'Summary'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {paginatedConversations.map((conversation) => (
                <tr key={conversation.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-blue-600 font-semibold text-sm">
                          {(language === 'tr' ? (conversation.agent_name_tr || conversation.agent_name) : conversation.agent_name).charAt(0)}
                        </span>
                      </div>
                      <div className="ml-3">
                        <p className="text-sm font-semibold text-gray-900">
                          {language === 'tr' ? (conversation.agent_name_tr || conversation.agent_name) : conversation.agent_name}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Calendar className="w-4 h-4" />
                      {formatDateTime(conversation.start_time_unix_secs)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                    {formatDuration(conversation.call_duration_secs)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getDirectionBadge(conversation.direction)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getStatusBadge(conversation.status)}
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm text-gray-600 max-w-md truncate">
                      {language === 'tr' ? (conversation.summary_tr || conversation.transcript_summary) : conversation.transcript_summary}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredConversations.length === 0 && (
          <div className="text-center py-12">
            <PhoneCall className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">
              {language === 'tr' ? 'Bu filtre için sonuç bulunamadı' : 'No results found for this filter'}
            </p>
          </div>
        )}

        {filteredConversations.length > 0 && (
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-600">
              {language === 'tr'
                ? `${startIndex + 1}-${Math.min(endIndex, filteredConversations.length)} arası gösteriliyor (Toplam ${filteredConversations.length})`
                : `Showing ${startIndex + 1}-${Math.min(endIndex, filteredConversations.length)} of ${filteredConversations.length}`
              }
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className={`p-2 rounded-lg border transition-colors ${
                  currentPage === 1
                    ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                          currentPage === page
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  } else if (
                    page === currentPage - 2 ||
                    page === currentPage + 2
                  ) {
                    return <span key={page} className="px-2 text-gray-400">...</span>;
                  }
                  return null;
                })}
              </div>

              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className={`p-2 rounded-lg border transition-colors ${
                  currentPage === totalPages
                    ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Summary Info */}
      <div className="mt-4 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-xl p-6 border border-blue-200 shadow-lg">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          {language === 'tr' ? 'Özet Bilgiler' : 'Summary Information'}
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm text-gray-700">
          <div>
            <p className="font-semibold mb-2">{language === 'tr' ? 'En Başarılı AI Asistan:' : 'Most Successful AI Agent:'}</p>
            <p>{agentStats.length > 0 ? `${agentStats[0].name} (${agentStats[0].successRate}% ${language === 'tr' ? 'başarı oranı' : 'success rate'})` : '-'}</p>
          </div>
          <div>
            <p className="font-semibold mb-2">{language === 'tr' ? 'Ortalama Mülakat Süresi:' : 'Average Interview Duration:'}</p>
            <p>{avgDurationMins}:{avgDurationSecs.toString().padStart(2, '0')} {language === 'tr' ? 'dakika' : 'minutes'}</p>
          </div>
          <div>
            <p className="font-semibold mb-2">{language === 'tr' ? 'Toplam Görüşme Süresi:' : 'Total Interview Time:'}</p>
            <p>{totalDurationHours} {language === 'tr' ? 'saat' : 'hours'}</p>
          </div>
          <div>
            <p className="font-semibold mb-2">{language === 'tr' ? 'Genel Başarı Oranı:' : 'Overall Success Rate:'}</p>
            <p>{successRate}%</p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
