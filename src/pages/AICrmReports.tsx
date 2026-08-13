import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import {
  MessageSquare, Bot, Clock, PhoneCall, TrendingUp,
  ChevronDown, ChevronUp, Search, Download,
  BarChart3, Users, Calendar, ChevronLeft, ChevronRight,
  Eye, X, Volume2, PieChart, Hash, FileText,
  ArrowUpRight, RefreshCw, Pencil, Check
} from 'lucide-react';
import ExitInterviewMatcher from '../components/ExitInterviewMatcher';

interface CrmCall {
  id: string;
  agent_name: string;
  agent_name_override: string | null;
  agent_id: string | null;
  call_summary_title: string | null;
  call_summary_title_tr: string | null;
  start_time_unix_secs: number;
  call_duration_secs: number;
  status: string;
  phone_number: string | null;
  customer_number: string | null;
  cost: number | null;
  message_count: number;
  transcript_summary: string | null;
  transcript_summary_tr: string | null;
  call_type: string;
  direction: string;
  analysis: any;
  artifact: any;
  transcript: any;
  platform: string;
}

interface AgentCrmSummary {
  agentName: string;
  agentId: string | null;
  calls: CrmCall[];
  fields: string[];
  totalCalls: number;
  avgDuration: number;
  completionRate: number;
  fieldDistributions: Record<string, Record<string, number>>;
}

const ITEMS_PER_PAGE = 10;

const FIELD_COLORS = [
  { bg: 'bg-sky-50', border: 'border-sky-200', text: 'text-sky-700', bar: 'bg-sky-500', light: 'bg-sky-100' },
  { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', bar: 'bg-emerald-500', light: 'bg-emerald-100' },
  { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', bar: 'bg-amber-500', light: 'bg-amber-100' },
  { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700', bar: 'bg-rose-500', light: 'bg-rose-100' },
  { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-700', bar: 'bg-teal-500', light: 'bg-teal-100' },
  { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', bar: 'bg-orange-500', light: 'bg-orange-100' },
  { bg: 'bg-cyan-50', border: 'border-cyan-200', text: 'text-cyan-700', bar: 'bg-cyan-500', light: 'bg-cyan-100' },
  { bg: 'bg-lime-50', border: 'border-lime-200', text: 'text-lime-700', bar: 'bg-lime-500', light: 'bg-lime-100' },
];

function getFieldColor(idx: number) {
  return FIELD_COLORS[idx % FIELD_COLORS.length];
}

function formatDuration(secs: number): string {
  if (!secs || secs <= 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatDateTime(unix: number): string {
  if (!unix) return '-';
  return new Date(unix * 1000).toLocaleString('tr-TR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function formatFieldKey(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

function renderFieldValue(value: any, language: string): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? (language === 'tr' ? 'Evet' : 'Yes') : (language === 'tr' ? 'Hayir' : 'No');
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

function getStructuredData(call: CrmCall): Record<string, any> {
  let analysis = call.analysis;
  if (!analysis) return {};
  if (typeof analysis === 'string') {
    try { analysis = JSON.parse(analysis); } catch { return {}; }
  }
  if (typeof analysis !== 'object' || Array.isArray(analysis)) return {};
  const sd = analysis.structuredData;
  if (sd && typeof sd === 'object' && Object.keys(sd).length > 0) {
    const result: Record<string, any> = { ...sd };
    if (analysis.summary && !result.summary) result.summary = analysis.summary;
    if (analysis.successEvaluation !== undefined && !result.successEvaluation) {
      result.successEvaluation = analysis.successEvaluation;
    }
    return result;
  }
  const rootFields: Record<string, any> = {};
  for (const [key, value] of Object.entries(analysis)) {
    if (key === 'structuredData') continue;
    if (value !== null && value !== undefined && value !== '') {
      rootFields[key] = value;
    }
  }
  return rootFields;
}

function truncateValue(val: string, max: number = 80): string {
  return val.length > max ? val.slice(0, max) + '...' : val;
}

export default function AICrmReports() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const isSuperAdmin = userProfile?.role === 'superadmin';
  const [calls, setCalls] = useState<CrmCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<string>('all');
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [detailCall, setDetailCall] = useState<CrmCall | null>(null);
  const [viewMode, setViewMode] = useState<'summary' | 'calls'>('summary');

  useEffect(() => { loadCalls(); }, []);

  const getDisplayName = (call: CrmCall): string => {
    return call.agent_name_override || call.agent_name || 'Bilinmeyen Agent';
  };

  const updateCallName = async (callId: string, newName: string) => {
    const trimmed = newName.trim();
    const override = trimmed === '' ? null : trimmed;
    const { error } = await supabase
      .from('conversation_logs')
      .update({ agent_name_override: override })
      .eq('id', callId);
    if (!error) {
      setCalls(prev => prev.map(c => c.id === callId ? { ...c, agent_name_override: override } : c));
      setDetailCall(prev => prev && prev.id === callId ? { ...prev, agent_name_override: override } : prev);
    }
    return !error;
  };

  const loadCalls = async () => {
    try {
      setLoading(true);
      setLoadError(null);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setLoadError('Oturum bulunamadi. Lutfen tekrar giris yapin.');
        setLoading(false);
        return;
      }

      const lightFields = 'id, agent_name, agent_name_override, agent_id, call_summary_title, call_summary_title_tr, start_time_unix_secs, call_duration_secs, status, phone_number, customer_number, cost, message_count, call_type, direction, analysis, platform';
      const pageSize = 1000;
      let allData: any[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('conversation_logs')
          .select(lightFields)
          .eq('platform', 'vapi')
          .order('start_time_unix_secs', { ascending: false })
          .range(from, from + pageSize - 1);

        if (error) {
          setLoadError(`Sorgu hatasi: ${error.message}`);
          break;
        }
        if (data && data.length > 0) {
          allData = allData.concat(data);
          from += pageSize;
          hasMore = data.length === pageSize;
        } else {
          hasMore = false;
        }
      }

      setCalls(allData);

      if (allData.length === 0) {
        setLoadError(`Veritabanindan 0 kayit geldi (${session.user.email}). Erisim izinlerini kontrol edin.`);
      }
    } catch (err: any) {
      console.error('Error loading CRM calls:', err);
      setLoadError(err?.message || 'Bilinmeyen hata olustu');
    } finally {
      setLoading(false);
    }
  };

  const loadCallDetail = async (callId: string): Promise<CrmCall | null> => {
    const { data } = await supabase
      .from('conversation_logs')
      .select('*')
      .eq('id', callId)
      .maybeSingle();
    return data;
  };

  const syncFromVapi = async () => {
    try {
      setSyncing(true);
      setSyncResult(null);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session');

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
        throw new Error(`API Error (${response.status}): ${errorText}`);
      }

      const result = await response.json();
      if (result.success) {
        const parts = [];
        if (result.synced > 0) parts.push(`${result.synced} ${language === 'tr' ? 'yeni' : 'new'}`);
        if (result.updated > 0) parts.push(`${result.updated} ${language === 'tr' ? 'guncellendi' : 'updated'}`);
        if (parts.length === 0) parts.push(language === 'tr' ? 'Zaten guncel' : 'Already up to date');
        setSyncResult(parts.join(', '));
        await loadCalls();
      } else {
        throw new Error(result.error || 'Sync failed');
      }
    } catch (error: any) {
      console.error('Error syncing:', error);
      setSyncResult(language === 'tr' ? 'Senkronizasyon hatasi' : 'Sync error');
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncResult(null), 5000);
    }
  };

  const agentSummaries = useMemo((): AgentCrmSummary[] => {
    const groups: Record<string, CrmCall[]> = {};
    for (const call of calls) {
      const key = getDisplayName(call);
      if (!groups[key]) groups[key] = [];
      groups[key].push(call);
    }
    return Object.entries(groups).map(([agentName, agentCalls]) => {
      const allFields = new Set<string>();
      const fieldDistributions: Record<string, Record<string, number>> = {};
      for (const c of agentCalls) {
        const sd = getStructuredData(c);
        for (const [key, value] of Object.entries(sd)) {
          allFields.add(key);
          if (!fieldDistributions[key]) fieldDistributions[key] = {};
          if (value !== null && value !== undefined && value !== '') {
            const strVal = typeof value === 'boolean'
              ? (value ? 'Evet' : 'Hayir')
              : typeof value === 'object' ? JSON.stringify(value) : String(value);
            const displayVal = truncateValue(strVal, 100);
            fieldDistributions[key][displayVal] = (fieldDistributions[key][displayVal] || 0) + 1;
          }
        }
      }
      const totalDuration = agentCalls.reduce((s, c) => s + (c.call_duration_secs || 0), 0);
      const completed = agentCalls.filter(c => c.status === 'ended' || c.status === 'completed').length;
      return {
        agentName, agentId: agentCalls[0]?.agent_id || null, calls: agentCalls,
        fields: Array.from(allFields), totalCalls: agentCalls.length,
        avgDuration: agentCalls.length > 0 ? Math.round(totalDuration / agentCalls.length) : 0,
        completionRate: agentCalls.length > 0 ? Math.round((completed / agentCalls.length) * 100) : 0,
        fieldDistributions,
      };
    }).sort((a, b) => b.totalCalls - a.totalCalls);
  }, [calls]);

  const currentAgent = useMemo(() => {
    if (selectedAgent === 'all') return null;
    return agentSummaries.find(a => a.agentName === selectedAgent) || null;
  }, [selectedAgent, agentSummaries]);

  const filteredCalls = useMemo(() => {
    let result = selectedAgent === 'all' ? calls : calls.filter(c => getDisplayName(c) === selectedAgent);
    if (selectedField) {
      result = result.filter(c => {
        const sd = getStructuredData(c);
        return sd[selectedField] !== null && sd[selectedField] !== undefined && sd[selectedField] !== '';
      });
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(c => {
        const sd = getStructuredData(c);
        const sdText = Object.values(sd).map(v => String(v || '').toLowerCase()).join(' ');
        const displayName = getDisplayName(c);
        return displayName.toLowerCase().includes(term) ||
          (c.phone_number || '').includes(term) ||
          (c.customer_number || '').includes(term) ||
          sdText.includes(term);
      });
    }
    if (dateFilter) {
      const filterDate = new Date(dateFilter);
      result = result.filter(c => new Date(c.start_time_unix_secs * 1000).toDateString() === filterDate.toDateString());
    }
    return result;
  }, [calls, selectedAgent, selectedField, searchTerm, dateFilter]);

  const overallStats = useMemo(() => {
    const total = filteredCalls.length;
    const totalDuration = filteredCalls.reduce((s, c) => s + (c.call_duration_secs || 0), 0);
    const uniqueAgents = new Set(filteredCalls.map(c => c.agent_name)).size;
    const completed = filteredCalls.filter(c => c.status === 'ended' || c.status === 'completed').length;
    return { total, avgDuration: total > 0 ? Math.round(totalDuration / total) : 0, uniqueAgents, completionRate: total > 0 ? Math.round((completed / total) * 100) : 0 };
  }, [filteredCalls]);

  const totalPages = Math.ceil(filteredCalls.length / ITEMS_PER_PAGE);
  const paginatedCalls = filteredCalls.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  useEffect(() => { setCurrentPage(1); }, [selectedAgent, selectedField, searchTerm, dateFilter]);
  useEffect(() => { setSelectedField(null); setViewMode('summary'); }, [selectedAgent]);

  const handleExportCSV = () => {
    if (filteredCalls.length === 0) return;
    const allFields = new Set<string>();
    filteredCalls.forEach(c => Object.keys(getStructuredData(c)).forEach(k => allFields.add(k)));
    const fieldList = Array.from(allFields);
    const headers = ['Agent', 'Tarih', 'Sure (sn)', 'Durum', 'Telefon', 'Musteri No', ...fieldList.map(formatFieldKey)];
    const rows = filteredCalls.map(call => {
      const sd = getStructuredData(call);
      return [getDisplayName(call), formatDateTime(call.start_time_unix_secs), call.call_duration_secs || 0,
        call.status, call.phone_number || '', call.customer_number || '', ...fieldList.map(f => renderFieldValue(sd[f], language))];
    });
    const csvContent = [headers, ...rows].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ai-crm-rapor-${selectedAgent === 'all' ? 'tumu' : selectedAgent}-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="relative w-12 h-12 mx-auto mb-3">
            <div className="absolute inset-0 rounded-full border-[3px] border-slate-200" />
            <div className="absolute inset-0 rounded-full border-[3px] border-sky-500 border-t-transparent animate-spin" />
          </div>
          <p className="text-slate-400 text-xs">{language === 'tr' ? 'AI CRM verileri yukleniyor...' : 'Loading AI CRM data...'}</p>
        </div>
      </div>
    );
  }

  if (loadError && calls.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-slate-900">{language === 'tr' ? 'AI CRM' : 'AI CRM'}</h1>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center">
          <MessageSquare className="w-8 h-8 text-amber-500 mx-auto mb-3" />
          <p className="text-sm font-medium text-amber-800 mb-1">{language === 'tr' ? 'Veri Yuklenemedi' : 'Could Not Load Data'}</p>
          <p className="text-xs text-amber-600 mb-4">{loadError}</p>
          <button onClick={loadCalls} className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 text-white rounded-lg text-xs font-medium hover:bg-amber-700 transition-colors">
            <RefreshCw className="w-3.5 h-3.5" />
            {language === 'tr' ? 'Tekrar Dene' : 'Retry'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-slate-900 truncate">{language === 'tr' ? 'AI CRM' : 'AI CRM'}</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {language === 'tr' ? 'Agent bazli kumule CRM raporlari' : 'Cumulative CRM reports by agent'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {syncResult && (
            <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg font-medium animate-pulse">
              {syncResult}
            </span>
          )}
          <button onClick={syncFromVapi} disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 text-white rounded-lg text-xs font-medium hover:bg-sky-700 transition-colors disabled:opacity-60">
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing
              ? (language === 'tr' ? 'Guncelleniyor...' : 'Syncing...')
              : (language === 'tr' ? 'Guncelle' : 'Sync')}
          </button>
          <button onClick={handleExportCSV} disabled={filteredCalls.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 text-white rounded-lg text-xs font-medium hover:bg-slate-700 transition-colors disabled:opacity-40">
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Agent Selector */}
      <div className="relative">
        <select
          value={selectedAgent}
          onChange={e => setSelectedAgent(e.target.value)}
          className="w-full appearance-none bg-white border border-slate-200 rounded-lg px-3 py-2.5 pr-8 text-xs font-medium text-slate-700 focus:ring-1 focus:ring-sky-500/30 focus:border-sky-400 outline-none cursor-pointer"
        >
          <option value="all">{language === 'tr' ? 'Tum Agentlar' : 'All Agents'} ({calls.length})</option>
          {agentSummaries.map(agent => (
            <option key={agent.agentName} value={agent.agentName}>
              {agent.agentName} ({agent.totalCalls} {language === 'tr' ? 'cagri' : 'calls'})
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
      </div>

      {/* Compact Stats */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { icon: PhoneCall, value: overallStats.total, label: language === 'tr' ? 'Cagri' : 'Calls', color: 'text-sky-600', bg: 'bg-sky-50' },
          { icon: Clock, value: formatDuration(overallStats.avgDuration), label: language === 'tr' ? 'Ort.' : 'Avg', color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { icon: Users, value: overallStats.uniqueAgents, label: language === 'tr' ? 'Agent' : 'Agents', color: 'text-amber-600', bg: 'bg-amber-50' },
          { icon: TrendingUp, value: `%${overallStats.completionRate}`, label: language === 'tr' ? 'Basari' : 'Rate', color: 'text-teal-600', bg: 'bg-teal-50' },
        ].map((stat, i) => (
          <div key={i} className="bg-white rounded-lg border border-slate-200 px-2 py-2 flex items-center gap-2 min-w-0 overflow-hidden">
            <div className={`w-7 h-7 rounded-lg ${stat.bg} flex items-center justify-center flex-shrink-0`}>
              <stat.icon className={`w-3.5 h-3.5 ${stat.color}`} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-none truncate">{stat.value}</p>
              <p className="text-[9px] text-slate-400 uppercase mt-0.5">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-2 overflow-hidden">
        {currentAgent && (
          <div className="flex bg-slate-100 rounded-lg p-0.5 flex-shrink-0">
            <button onClick={() => setViewMode('summary')}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-all flex items-center gap-1 ${
                viewMode === 'summary' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}>
              <PieChart className="w-3 h-3" />
              {language === 'tr' ? 'Ozet' : 'Summary'}
            </button>
            <button onClick={() => setViewMode('calls')}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-all flex items-center gap-1 ${
                viewMode === 'calls' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}>
              <FileText className="w-3 h-3" />
              {language === 'tr' ? 'Cagrilar' : 'Calls'}
            </button>
          </div>
        )}
        <div className="relative flex-1 min-w-[120px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            placeholder={language === 'tr' ? 'CRM verilerinde ara...' : 'Search CRM data...'}
            className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-sky-500/30 focus:border-sky-400 outline-none" />
        </div>
        <div className="relative flex-shrink-0">
          <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)}
            className="pl-8 pr-2 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-sky-500/30 focus:border-sky-400 outline-none w-[130px]" />
        </div>
        {(searchTerm || dateFilter || selectedField) && (
          <button onClick={() => { setSearchTerm(''); setDateFilter(''); setSelectedField(null); }}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-500 hover:bg-slate-50 transition-colors flex-shrink-0">
            {language === 'tr' ? 'Temizle' : 'Clear'}
          </button>
        )}
      </div>

      {/* Active field filter */}
      {selectedField && (
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-400">{language === 'tr' ? 'Filtre:' : 'Filter:'}</span>
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-sky-50 border border-sky-200 rounded text-[10px] font-medium text-sky-700">
            {formatFieldKey(selectedField)}
            <button onClick={() => setSelectedField(null)} className="hover:text-sky-900"><X className="w-2.5 h-2.5" /></button>
          </span>
        </div>
      )}

      {/* Exit Interview Matcher - only for İşten Çıkış Mülakat Asistanı */}
      {selectedAgent !== 'all' && (() => {
        const a = selectedAgent;
        const n = a.normalize('NFC').replace(/[\s_\-]/g, '').replace(/[İI]/g, 'i').replace(/[ıI]/g, 'i').toLowerCase()
          .replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ğ/g, 'g');
        return n.includes('mulakat') || n.includes('istencikis') || n.includes('exitinterview') ||
          a.includes('Mülakat') || a.includes('Mulakat') || a.includes('İşten Çıkış') || a.includes('Exit Interview');
      })() && (
        <ExitInterviewMatcher
          calls={filteredCalls}
          language={language}
        />
      )}

      {/* Main Content */}
      {calls.length === 0 ? (
        <EmptyState language={language} />
      ) : currentAgent && viewMode === 'summary' ? (
        <AgentSummaryView agent={currentAgent} language={language}
          onFieldClick={(f) => { setSelectedField(f); setViewMode('calls'); }}
          onCallDetail={setDetailCall} />
      ) : selectedAgent === 'all' && viewMode !== 'calls' ? (
        <AllAgentsOverview summaries={agentSummaries} language={language} onSelectAgent={setSelectedAgent} />
      ) : (
        <CallListView calls={paginatedCalls} totalCalls={filteredCalls.length}
          currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage}
          onCallDetail={setDetailCall} language={language} crmFields={currentAgent?.fields || []}
          getDisplayName={getDisplayName} isSuperAdmin={isSuperAdmin} onUpdateCallName={updateCallName} />
      )}

      {detailCall && (
        <CallDetailModal call={detailCall} onClose={() => setDetailCall(null)} language={language} loadFullCall={loadCallDetail}
          getDisplayName={getDisplayName} isSuperAdmin={isSuperAdmin} onUpdateCallName={updateCallName} />
      )}
    </div>
  );
}

function EmptyState({ language }: { language: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
      <MessageSquare className="w-10 h-10 text-slate-200 mx-auto mb-3" />
      <h3 className="text-sm font-semibold text-slate-600 mb-1">
        {language === 'tr' ? 'AI CRM Verisi Bulunamadi' : 'No AI CRM Data Found'}
      </h3>
      <p className="text-xs text-slate-400">
        {language === 'tr' ? 'Yapilandirilmis analiz verisi bulunan cagri yok.' : 'No calls with structured analysis data found.'}
      </p>
    </div>
  );
}

function AllAgentsOverview({ summaries, language, onSelectAgent }: {
  summaries: AgentCrmSummary[]; language: string; onSelectAgent: (name: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-hidden">
      {summaries.map(agent => {
        const topFields = agent.fields.slice(0, 3);
        return (
          <button key={agent.agentName} onClick={() => onSelectAgent(agent.agentName)}
            className="bg-white rounded-xl border border-slate-200 p-3 text-left hover:shadow-md hover:border-slate-300 transition-all group overflow-hidden w-full">
            <div className="flex items-start justify-between mb-2 gap-1">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-lg bg-slate-800 text-white flex items-center justify-center flex-shrink-0">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 group-hover:text-sky-600 transition-colors truncate">
                    {agent.agentName}
                  </p>
                  <p className="text-[9px] text-slate-400">
                    {agent.fields.length} CRM {language === 'tr' ? 'alani' : 'fields'}
                  </p>
                </div>
              </div>
              <ArrowUpRight className="w-3 h-3 text-slate-300 group-hover:text-sky-500 transition-colors flex-shrink-0 mt-0.5" />
            </div>

            <div className="grid grid-cols-3 gap-1 mb-2">
              <div className="bg-slate-50 rounded-md py-1 px-1 text-center min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{agent.totalCalls}</p>
                <p className="text-[8px] text-slate-400 uppercase">{language === 'tr' ? 'Cagri' : 'Calls'}</p>
              </div>
              <div className="bg-slate-50 rounded-md py-1 px-1 text-center min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{formatDuration(agent.avgDuration)}</p>
                <p className="text-[8px] text-slate-400 uppercase">{language === 'tr' ? 'Ort.' : 'Avg'}</p>
              </div>
              <div className="bg-slate-50 rounded-md py-1 px-1 text-center min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">%{agent.completionRate}</p>
                <p className="text-[8px] text-slate-400 uppercase">{language === 'tr' ? 'Basari' : 'Rate'}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 overflow-hidden max-h-[20px]">
              {topFields.map((f, idx) => {
                const color = getFieldColor(idx);
                return (
                  <span key={f} className={`${color.light} ${color.text} text-[8px] font-medium px-1.5 py-0.5 rounded truncate max-w-[90px]`}>
                    {formatFieldKey(f)}
                  </span>
                );
              })}
              {agent.fields.length > 3 && (
                <span className="bg-slate-100 text-slate-400 text-[8px] font-medium px-1.5 py-0.5 rounded flex-shrink-0">
                  +{agent.fields.length - 3}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function AgentSummaryView({ agent, language, onFieldClick, onCallDetail }: {
  agent: AgentCrmSummary; language: string; onFieldClick: (field: string) => void; onCallDetail: (call: CrmCall) => void;
}) {
  const [expandedField, setExpandedField] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      {/* Agent Header + Mini Stats */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-3 mb-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-slate-800 text-white flex items-center justify-center flex-shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-slate-900 truncate">{agent.agentName}</h2>
            <p className="text-[11px] text-slate-400">
              {agent.totalCalls} {language === 'tr' ? 'cagri' : 'calls'} / {agent.fields.length} CRM {language === 'tr' ? 'alani' : 'fields'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: agent.totalCalls, label: language === 'tr' ? 'Cagri' : 'Calls' },
            { value: formatDuration(agent.avgDuration), label: language === 'tr' ? 'Ort. Sure' : 'Avg' },
            { value: `%${agent.completionRate}`, label: language === 'tr' ? 'Basari' : 'Rate' },
          ].map((s, i) => (
            <div key={i} className="bg-slate-50 rounded-lg py-2 px-2 text-center min-w-0">
              <p className="text-base font-bold text-slate-900 truncate">{s.value}</p>
              <p className="text-[9px] text-slate-400 uppercase">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CRM Field Distributions */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-2 mb-3">
          <BarChart3 className="w-4 h-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-800">
            {language === 'tr' ? 'CRM Alan Dagilimlari' : 'CRM Field Distributions'}
          </h3>
          <span className="text-[10px] text-slate-400 ml-auto">{agent.fields.length} {language === 'tr' ? 'alan' : 'fields'}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[calc(100vh-380px)] overflow-y-auto overflow-x-hidden pr-1">
          {agent.fields.map((field, idx) => {
            const color = getFieldColor(idx);
            const dist = agent.fieldDistributions[field] || {};
            const sortedValues = Object.entries(dist).sort((a, b) => b[1] - a[1]);
            const totalFilled = sortedValues.reduce((s, [, c]) => s + c, 0);
            const fillRate = agent.totalCalls > 0 ? Math.round((totalFilled / agent.totalCalls) * 100) : 0;
            const isExpanded = expandedField === field;
            const displayValues = isExpanded ? sortedValues : sortedValues.slice(0, 4);
            const maxCount = sortedValues.length > 0 ? sortedValues[0][1] : 1;

            return (
              <div key={field} className={`${color.bg} border ${color.border} rounded-lg p-3 flex flex-col overflow-hidden ${isExpanded ? 'max-h-[400px]' : 'max-h-[200px]'}`}>
                <div className="flex items-center justify-between mb-2 flex-shrink-0 gap-1">
                  <button onClick={() => onFieldClick(field)}
                    className={`text-[10px] font-bold uppercase tracking-wide ${color.text} hover:underline truncate`}>
                    {formatFieldKey(field)}
                  </button>
                  <span className="text-[9px] text-slate-400 font-medium flex-shrink-0 whitespace-nowrap">{totalFilled}/{agent.totalCalls} %{fillRate}</span>
                </div>

                <div className="w-full bg-white/60 rounded-full h-1 mb-2 flex-shrink-0">
                  <div className={`h-1 rounded-full transition-all ${color.bar}`} style={{ width: `${fillRate}%` }} />
                </div>

                {sortedValues.length > 0 ? (
                  <div className="space-y-1 overflow-y-auto flex-1 min-h-0">
                    {displayValues.map(([val, count]) => (
                      <div key={val} className="flex items-center justify-between gap-1 overflow-hidden">
                        <p className="text-[10px] text-slate-700 truncate flex-1 min-w-0" title={val}>{val}</p>
                        <span className={`text-[9px] ${color.text} font-bold flex-shrink-0`}>{count}</span>
                      </div>
                    ))}
                    {sortedValues.length > 4 && (
                      <button onClick={() => setExpandedField(isExpanded ? null : field)}
                        className={`text-[9px] font-medium ${color.text} hover:underline flex-shrink-0`}>
                        {isExpanded ? (language === 'tr' ? 'Daralt' : 'Less') : `+${sortedValues.length - 4} ${language === 'tr' ? 'daha' : 'more'}`}
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 italic">{language === 'tr' ? 'Veri yok' : 'No data'}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Calls */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-800">{language === 'tr' ? 'Son Cagrilar' : 'Recent Calls'}</h3>
          </div>
          <span className="text-[10px] text-slate-400">{language === 'tr' ? 'Son 5' : 'Last 5'}</span>
        </div>

        <div className="space-y-1.5">
          {agent.calls.slice(0, 5).map(call => {
            const sd = getStructuredData(call);
            const previewEntries = Object.entries(sd).slice(0, 3);
            return (
              <button key={call.id} onClick={() => onCallDetail(call)}
                className="w-full text-left bg-slate-50 hover:bg-slate-100 rounded-lg px-3 py-2.5 transition-colors group">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-700">{formatDateTime(call.start_time_unix_secs)}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-500">{formatDuration(call.call_duration_secs)}</span>
                    {call.customer_number && <span className="text-[10px] text-slate-400">{call.customer_number}</span>}
                  </div>
                  <Eye className="w-3 h-3 text-slate-300 group-hover:text-sky-500 transition-colors" />
                </div>
                <div className="flex flex-wrap gap-1 overflow-hidden max-h-[22px]">
                  {previewEntries.map(([key, value], idx) => {
                    const color = getFieldColor(agent.fields.indexOf(key) >= 0 ? agent.fields.indexOf(key) : idx);
                    return (
                      <span key={key} className={`${color.light} ${color.text} text-[9px] font-medium px-1.5 py-0.5 rounded truncate max-w-[160px]`}>
                        {formatFieldKey(key)}: {truncateValue(renderFieldValue(value, 'tr'), 25)}
                      </span>
                    );
                  })}
                  {Object.keys(sd).length > 3 && (
                    <span className="bg-slate-200 text-slate-400 text-[9px] font-medium px-1.5 py-0.5 rounded flex-shrink-0">+{Object.keys(sd).length - 3}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function InlineNameEditor({ call, onSave, language }: {
  call: CrmCall; onSave: (id: string, name: string) => Promise<boolean>; language: string;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(call.agent_name_override || call.agent_name || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const ok = await onSave(call.id, value);
    setSaving(false);
    if (ok) setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
        <input
          type="text"
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setEditing(false); }}
          autoFocus
          className="px-2 py-0.5 bg-white border border-sky-300 rounded text-xs font-semibold text-slate-900 focus:ring-1 focus:ring-sky-500/30 outline-none w-[160px]"
        />
        <button onClick={handleSave} disabled={saving}
          className="p-1 text-sky-600 hover:bg-sky-100 rounded transition-colors disabled:opacity-40">
          {saving ? <div className="w-3 h-3 border-[1.5px] border-sky-500 border-t-transparent rounded-full animate-spin" /> : <Check className="w-3 h-3" />}
        </button>
        <button onClick={() => { setEditing(false); setValue(call.agent_name_override || call.agent_name || ''); }}
          className="p-1 text-slate-400 hover:bg-slate-100 rounded transition-colors">
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 group/name" onClick={e => e.stopPropagation()}>
      <span className="text-xs font-semibold text-slate-900">
        {call.agent_name_override || call.agent_name || 'Bilinmeyen Agent'}
      </span>
      {call.agent_name_override && (
        <span className="text-[8px] text-sky-500 bg-sky-50 px-1 py-0.5 rounded">{language === 'tr' ? 'duzenlenmi' : 'edited'}</span>
      )}
      <button onClick={() => setEditing(true)}
        className="p-0.5 text-slate-300 hover:text-sky-600 opacity-0 group-hover/name:opacity-100 transition-all">
        <Pencil className="w-2.5 h-2.5" />
      </button>
    </span>
  );
}

function CallListView({ calls, totalCalls, currentPage, totalPages, onPageChange, onCallDetail, language, crmFields, getDisplayName, isSuperAdmin, onUpdateCallName }: {
  calls: CrmCall[]; totalCalls: number; currentPage: number; totalPages: number;
  onPageChange: (page: number) => void; onCallDetail: (call: CrmCall) => void; language: string; crmFields: string[];
  getDisplayName: (call: CrmCall) => string; isSuperAdmin: boolean; onUpdateCallName: (id: string, name: string) => Promise<boolean>;
}) {
  const [expandedCall, setExpandedCall] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      {calls.length === 0 ? <EmptyState language={language} /> : (
        <>
          {calls.map(call => {
            const sd = getStructuredData(call);
            const visibleFields = Object.entries(sd).filter(([, v]) => v !== null && v !== undefined && v !== '');
            const isExpanded = expandedCall === call.id;
            const isCompleted = call.status === 'ended' || call.status === 'completed';
            const summary = language === 'tr' ? (call.call_summary_title_tr || call.call_summary_title) : (call.call_summary_title || call.call_summary_title_tr);

            return (
              <div key={call.id} className="bg-white rounded-lg border border-slate-200 overflow-hidden hover:shadow-sm transition-shadow">
                <div className="px-4 py-3 cursor-pointer" onClick={() => setExpandedCall(isExpanded ? null : call.id)}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                        isCompleted ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'
                      }`}>
                        <Bot className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isSuperAdmin ? (
                            <InlineNameEditor call={call} onSave={onUpdateCallName} language={language} />
                          ) : (
                            <p className="text-xs font-semibold text-slate-900">{getDisplayName(call)}</p>
                          )}
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${
                            isCompleted ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                          }`}>
                            {isCompleted ? (language === 'tr' ? 'Tamamlandi' : 'Done') : call.status}
                          </span>
                        </div>
                        {summary && <p className="text-[10px] text-slate-500 mt-0.5 truncate">{summary}</p>}
                        <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-400">
                          <span className="flex items-center gap-0.5"><Calendar className="w-2.5 h-2.5" />{formatDateTime(call.start_time_unix_secs)}</span>
                          <span className="flex items-center gap-0.5"><Clock className="w-2.5 h-2.5" />{formatDuration(call.call_duration_secs)}</span>
                          {call.phone_number && <span className="flex items-center gap-0.5"><PhoneCall className="w-2.5 h-2.5" />{call.customer_number || call.phone_number}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button onClick={e => { e.stopPropagation(); onCallDetail(call); }}
                        className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-md transition-colors">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                    </div>
                  </div>

                  {!isExpanded && visibleFields.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1 overflow-hidden max-h-[48px]">
                      {visibleFields.slice(0, 3).map(([key, value], idx) => {
                        const color = getFieldColor(crmFields.indexOf(key) >= 0 ? crmFields.indexOf(key) : idx);
                        return (
                          <div key={key} className={`${color.bg} border ${color.border} rounded px-1.5 py-0.5 max-w-[180px] overflow-hidden`}>
                            <p className={`text-[8px] font-bold uppercase ${color.text} truncate`}>{formatFieldKey(key)}</p>
                            <p className="text-[9px] text-slate-700 truncate">{truncateValue(renderFieldValue(value, language), 35)}</p>
                          </div>
                        );
                      })}
                      {visibleFields.length > 3 && (
                        <div className="bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 self-center">
                          <p className="text-[8px] text-slate-400">+{visibleFields.length - 3}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 border-t border-slate-100 pt-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {visibleFields.map(([key, value], idx) => {
                        const color = getFieldColor(crmFields.indexOf(key) >= 0 ? crmFields.indexOf(key) : idx);
                        return (
                          <div key={key} className={`${color.bg} border ${color.border} rounded-lg p-3`}>
                            <p className={`text-[10px] font-bold uppercase tracking-wide mb-0.5 ${color.text}`}>{formatFieldKey(key)}</p>
                            <p className="text-xs text-slate-800 font-medium whitespace-pre-wrap break-words">{renderFieldValue(value, language)}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white rounded-lg border border-slate-200 px-4 py-2.5">
              <p className="text-[11px] text-slate-400">
                {totalCalls} {language === 'tr' ? 'sonuc' : 'results'} | {(currentPage - 1) * ITEMS_PER_PAGE + 1}-{Math.min(currentPage * ITEMS_PER_PAGE, totalCalls)}
              </p>
              <div className="flex items-center gap-1.5">
                <button onClick={() => onPageChange(Math.max(1, currentPage - 1))} disabled={currentPage === 1}
                  className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-medium text-slate-600 px-1.5">{currentPage}/{totalPages}</span>
                <button onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages}
                  className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors">
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function AudioPlayer({ logId, language }: { logId: string; language: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'none'>('loading');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;

    (async () => {
      try {
        setState('loading');
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('No session');

        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-vapi-recording?log_id=${encodeURIComponent(logId)}`,
          {
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
              'Apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            },
          }
        );

        if (response.status === 404) {
          if (!cancelled) setState('none');
          return;
        }

        const contentType = response.headers.get('Content-Type') || '';

        if (!response.ok || contentType.includes('application/json')) {
          const errPayload = await response.json().catch(() => null);
          const parts: string[] = [];
          if (Array.isArray(errPayload?.attempts)) {
            for (const a of errPayload.attempts) {
              parts.push(`${a.label}: ${a.status ?? '-'} ${a.note ? '- ' + String(a.note).slice(0, 100) : ''}`);
            }
          }
          const detail = parts.length ? '\n' + parts.join('\n') : '';
          throw new Error((errPayload?.error || `HTTP ${response.status}`) + detail);
        }

        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setAudioUrl(objectUrl);
          setState('ready');
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
          setState('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [logId]);

  if (state === 'none') return null;

  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2">
        <Volume2 className="w-3.5 h-3.5 text-slate-400" />
        <h3 className="text-xs font-semibold text-slate-600">{language === 'tr' ? 'Ses Kaydi' : 'Audio'}</h3>
      </div>
      {state === 'loading' && (
        <div className="flex items-center gap-2 text-[11px] text-slate-400 py-2">
          <div className="w-3 h-3 border-[1.5px] border-slate-300 border-t-transparent rounded-full animate-spin" />
          {language === 'tr' ? 'Ses kaydi getiriliyor...' : 'Loading audio...'}
        </div>
      )}
      {state === 'error' && (
        <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded px-2 py-1.5">
          {language === 'tr' ? 'Ses kaydi yuklenemedi' : 'Failed to load recording'}
          {errorMsg ? <><br/><pre className="text-[11px] text-rose-700 whitespace-pre-wrap mt-1">{errorMsg}</pre></> : ''}
        </div>
      )}
      {state === 'ready' && audioUrl && (
        <audio
          controls
          preload="metadata"
          className="w-full h-8"
          src={audioUrl}
          onError={() => {
            setErrorMsg(language === 'tr' ? 'Tarayici sesi acamadi' : 'Browser could not play the audio');
            setState('error');
          }}
        />
      )}
    </div>
  );
}




function CallDetailModal({ call, onClose, language, loadFullCall, getDisplayName, isSuperAdmin, onUpdateCallName }: {
  call: CrmCall; onClose: () => void; language: string; loadFullCall: (id: string) => Promise<CrmCall | null>;
  getDisplayName: (call: CrmCall) => string; isSuperAdmin: boolean; onUpdateCallName: (id: string, name: string) => Promise<boolean>;
}) {
  const [fullCall, setFullCall] = useState<CrmCall | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(true);

  useEffect(() => {
    setLoadingDetail(true);
    loadFullCall(call.id).then(data => { setFullCall(data); setLoadingDetail(false); });
  }, [call.id]);

  const activeCall = fullCall || call;
  const sd = getStructuredData(activeCall);
  const visibleFields = Object.entries(sd).filter(([, v]) => v !== null && v !== undefined && v !== '');
  const summary = language === 'tr'
    ? (activeCall.transcript_summary_tr || activeCall.transcript_summary)
    : (activeCall.transcript_summary || activeCall.transcript_summary_tr);

  let transcriptData = activeCall.transcript;
  if (typeof transcriptData === 'string') {
    try { transcriptData = JSON.parse(transcriptData); } catch { /* ignore */ }
  }
  const transcriptMessages = Array.isArray(transcriptData) ? transcriptData.filter((m: any) => m.role !== 'system') : [];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start justify-center z-50 p-4 pt-8 overflow-y-auto" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl mb-8" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            {isSuperAdmin ? (
              <div className="mb-0.5">
                <InlineNameEditor call={call} onSave={onUpdateCallName} language={language} />
              </div>
            ) : (
              <h2 className="text-sm font-bold text-slate-900">{getDisplayName(call)}</h2>
            )}
            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
              <span>{formatDateTime(call.start_time_unix_secs)}</span>
              <span>{formatDuration(call.call_duration_secs)}</span>
              {call.customer_number && <span>{call.customer_number}</span>}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {visibleFields.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <Hash className="w-3.5 h-3.5 text-amber-500" />
                <h3 className="text-xs font-semibold text-slate-600">AI CRM</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {visibleFields.map(([key, value], idx) => {
                  const color = getFieldColor(idx);
                  return (
                    <div key={key} className={`${color.bg} border ${color.border} rounded-lg p-3`}>
                      <p className={`text-[9px] font-bold uppercase tracking-wide mb-1 ${color.text}`}>{formatFieldKey(key)}</p>
                      <p className="text-xs text-slate-800 font-medium whitespace-pre-wrap break-words leading-relaxed">{renderFieldValue(value, language)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {summary && (
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
                <h3 className="text-xs font-semibold text-slate-600">{language === 'tr' ? 'Cagri Ozeti' : 'Call Summary'}</h3>
              </div>
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <p className="text-xs text-slate-700 leading-relaxed">{summary}</p>
              </div>
            </div>
          )}

          {loadingDetail && (
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <div className="w-2.5 h-2.5 border-[1.5px] border-slate-300 border-t-transparent rounded-full animate-spin" />
              {language === 'tr' ? 'Detaylar yukleniyor...' : 'Loading details...'}
            </div>
          )}

          {activeCall.id && (
            <AudioPlayer logId={activeCall.id} language={language} />
          )}

          {transcriptMessages.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                <h3 className="text-xs font-semibold text-slate-600">{language === 'tr' ? 'Konusma' : 'Transcript'}</h3>
              </div>
              <div className="bg-slate-900 rounded-lg p-3 max-h-48 overflow-y-auto space-y-1.5">
                {transcriptMessages.map((msg: any, i: number) => (
                  <div key={i} className={`text-[11px] leading-relaxed ${
                    msg.role === 'assistant' || msg.role === 'bot' ? 'text-sky-300' : 'text-emerald-300'
                  }`}>
                    <span className="font-bold uppercase text-[9px] opacity-60 mr-1.5">
                      {msg.role === 'assistant' || msg.role === 'bot' ? 'AI' : (language === 'tr' ? 'Kullanici' : 'User')}
                    </span>
                    {msg.message || msg.content}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
