import { useState, useEffect } from 'react';
import {
  Mail, FileText, CheckCircle, AlertCircle, Clock, Search,
  ChevronDown, ChevronUp, Trash2, Loader2, RefreshCw, Filter,
  Download, Eye, XCircle, ArrowUpDown, Calendar, Table2, FileSpreadsheet,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface FileContentData {
  _headers: string[];
  _sheet_name: string;
  rows: Record<string, any>[];
}

interface EmailSendLog {
  id: string;
  tenant_id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  file_name: string;
  file_size: number;
  file_type: string;
  status: string;
  webhook_response_status: number | null;
  webhook_url: string;
  notes: string | null;
  metadata: Record<string, any>;
  file_content: FileContentData | null;
  row_count: number;
  created_at: string;
}

const STATUS_CONFIG: Record<string, { label_tr: string; label_en: string; color: string; bg: string; icon: any }> = {
  sent: { label_tr: 'Gonderildi', label_en: 'Sent', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', icon: CheckCircle },
  pending: { label_tr: 'Bekliyor', label_en: 'Pending', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: Clock },
  failed: { label_tr: 'Basarisiz', label_en: 'Failed', color: 'text-red-700', bg: 'bg-red-50 border-red-200', icon: XCircle },
};

export default function EmailSendTracker() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const tr = language === 'tr';

  const [logs, setLogs] = useState<EmailSendLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<'created_at' | 'file_name' | 'status'>('created_at');
  const [sortAsc, setSortAsc] = useState(false);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const PAGE_SIZE = 20;

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  useEffect(() => {
    fetchLogs();
  }, [userProfile?.tenant_id, page, sortField, sortAsc]);

  const fetchLogs = async () => {
    if (!userProfile?.tenant_id) return;
    setLoading(true);
    try {
      const { count } = await supabase
        .from('email_send_logs')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', userProfile.tenant_id);

      setTotalCount(count || 0);

      const query = supabase
        .from('email_send_logs')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order(sortField, { ascending: sortAsc })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      const { data, error } = await query;
      if (error) throw error;
      setLogs(data || []);
    } catch (err) {
      console.error('Error fetching email send logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    setDeletingId(id);
    try {
      const { error } = await supabase.from('email_send_logs').delete().eq('id', id);
      if (error) throw error;
      setLogs(prev => prev.filter(l => l.id !== id));
      setTotalCount(prev => prev - 1);
      if (expandedRow === id) setExpandedRow(null);
    } catch (err) {
      console.error('Error deleting log:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
    setPage(0);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString(tr ? 'tr-TR' : 'en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const filteredLogs = logs.filter(log => {
    const matchesSearch =
      !searchQuery ||
      log.file_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.user_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.user_email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || log.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: totalCount,
    sent: logs.filter(l => l.status === 'sent').length,
    failed: logs.filter(l => l.status === 'failed').length,
    pending: logs.filter(l => l.status === 'pending').length,
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <div>
      <div className="space-y-6 max-w-[100vw]">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-cyan-600 bg-clip-text text-transparent">
                {tr ? 'Gonderim Takibi' : 'Send Tracker'}
              </h1>
              <p className="text-slate-600 mt-1 text-sm">
                {tr
                  ? 'Email Gonder uzerinden yapilan tum gonderim islemlerini takip edin'
                  : 'Track all submissions made through Email Send'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => { setPage(0); fetchLogs(); }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                {tr ? 'Yenile' : 'Refresh'}
              </button>
              <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-lg">
                <FileText className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl shadow-md border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-500 text-xs font-medium">{tr ? 'Toplam' : 'Total'}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</p>
              </div>
              <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                <Mail className="w-5 h-5 text-slate-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-md border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-emerald-600 text-xs font-medium">{tr ? 'Basarili' : 'Sent'}</p>
                <p className="text-2xl font-bold text-emerald-700 mt-1">{stats.sent}</p>
              </div>
              <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-md border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-600 text-xs font-medium">{tr ? 'Basarisiz' : 'Failed'}</p>
                <p className="text-2xl font-bold text-red-700 mt-1">{stats.failed}</p>
              </div>
              <div className="w-10 h-10 bg-red-50 rounded-lg flex items-center justify-center">
                <XCircle className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-md border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-600 text-xs font-medium">{tr ? 'Bekleyen' : 'Pending'}</p>
                <p className="text-2xl font-bold text-amber-700 mt-1">{stats.pending}</p>
              </div>
              <div className="w-10 h-10 bg-amber-50 rounded-lg flex items-center justify-center">
                <Clock className="w-5 h-5 text-amber-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr ? 'Dosya adi, kullanici adi veya email ile ara...' : 'Search by file name, user name or email...'}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-all"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-all"
              >
                <option value="all">{tr ? 'Tum Durumlar' : 'All Status'}</option>
                <option value="sent">{tr ? 'Gonderildi' : 'Sent'}</option>
                <option value="failed">{tr ? 'Basarisiz' : 'Failed'}</option>
                <option value="pending">{tr ? 'Bekliyor' : 'Pending'}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Mail className="w-12 h-12 mb-3" />
              <p className="text-base font-semibold">
                {searchQuery || statusFilter !== 'all'
                  ? (tr ? 'Filtre kriterlerine uygun kayit bulunamadi' : 'No records match your filters')
                  : (tr ? 'Henuz gonderim yapilmamis' : 'No submissions yet')}
              </p>
              <p className="text-sm mt-1">
                {tr ? 'Email Gonder sayfasindan dosya gondererek baslayabilirsiniz' : 'Start by sending a file from the Send Email page'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="text-left px-5 py-3.5">
                        <button onClick={() => handleSort('file_name')} className="flex items-center gap-1 text-xs font-semibold text-slate-600 uppercase tracking-wider hover:text-slate-900 transition-colors">
                          {tr ? 'Dosya' : 'File'}
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                        {tr ? 'Gonderen' : 'Sent By'}
                      </th>
                      <th className="text-left px-5 py-3.5">
                        <button onClick={() => handleSort('status')} className="flex items-center gap-1 text-xs font-semibold text-slate-600 uppercase tracking-wider hover:text-slate-900 transition-colors">
                          {tr ? 'Durum' : 'Status'}
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                        HTTP
                      </th>
                      <th className="text-left px-5 py-3.5">
                        <button onClick={() => handleSort('created_at')} className="flex items-center gap-1 text-xs font-semibold text-slate-600 uppercase tracking-wider hover:text-slate-900 transition-colors">
                          {tr ? 'Tarih' : 'Date'}
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="text-right px-5 py-3.5 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                        {tr ? 'Islemler' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLogs.map((log) => {
                      const statusConf = STATUS_CONFIG[log.status] || STATUS_CONFIG.pending;
                      const StatusIcon = statusConf.icon;
                      const isExpanded = expandedRow === log.id;

                      return (
                        <tr key={log.id} className="group">
                          <td colSpan={6} className="p-0">
                            <div>
                              <div className="flex items-center hover:bg-slate-50 transition-colors">
                                <div className="flex-1 grid grid-cols-[1fr_1fr_auto_auto_auto_auto] items-center">
                                  <div className="px-5 py-3.5">
                                    <div className="flex items-center gap-3">
                                      <div className="w-9 h-9 bg-gradient-to-br from-teal-100 to-cyan-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <FileText className="w-4 h-4 text-teal-700" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-sm font-semibold text-slate-900 truncate max-w-[200px]">{log.file_name}</p>
                                        <div className="flex items-center gap-2">
                                          <span className="text-xs text-slate-500">{formatFileSize(log.file_size)} &middot; .{log.file_type}</span>
                                          {log.row_count > 0 && (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-teal-50 text-teal-700 rounded text-[10px] font-semibold border border-teal-200">
                                              <Table2 className="w-2.5 h-2.5" />
                                              {log.row_count} {tr ? 'satir' : 'rows'}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="px-5 py-3.5">
                                    <p className="text-sm font-medium text-slate-800 truncate max-w-[180px]">{log.user_name || '-'}</p>
                                    <p className="text-xs text-slate-500 truncate max-w-[180px]">{log.user_email}</p>
                                  </div>
                                  <div className="px-5 py-3.5">
                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusConf.bg} ${statusConf.color}`}>
                                      <StatusIcon className="w-3 h-3" />
                                      {tr ? statusConf.label_tr : statusConf.label_en}
                                    </span>
                                  </div>
                                  <div className="px-5 py-3.5">
                                    {log.webhook_response_status ? (
                                      <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                                        log.webhook_response_status >= 200 && log.webhook_response_status < 300
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-red-50 text-red-700'
                                      }`}>
                                        {log.webhook_response_status}
                                      </span>
                                    ) : (
                                      <span className="text-xs text-slate-400">-</span>
                                    )}
                                  </div>
                                  <div className="px-5 py-3.5">
                                    <div className="flex items-center gap-1.5 text-slate-600">
                                      <Calendar className="w-3.5 h-3.5" />
                                      <span className="text-xs">{formatDate(log.created_at)}</span>
                                    </div>
                                  </div>
                                  <div className="px-5 py-3.5 flex items-center justify-end gap-2">
                                    <button
                                      onClick={() => setExpandedRow(isExpanded ? null : log.id)}
                                      className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-teal-600 hover:bg-teal-50 transition-all"
                                      title={tr ? 'Detay' : 'Details'}
                                    >
                                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                    {isAdmin && (
                                      <button
                                        onClick={() => handleDelete(log.id)}
                                        disabled={deletingId === log.id}
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all disabled:opacity-50"
                                        title={tr ? 'Sil' : 'Delete'}
                                      >
                                        {deletingId === log.id
                                          ? <Loader2 className="w-4 h-4 animate-spin" />
                                          : <Trash2 className="w-4 h-4" />}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {isExpanded && (
                                <div className="px-5 pb-5 bg-slate-50 border-t border-slate-100">
                                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                                        {tr ? 'Gonderim Detaylari' : 'Submission Details'}
                                      </p>
                                      <div className="space-y-2 bg-white rounded-lg border border-slate-200 p-4">
                                        <DetailRow label={tr ? 'Dosya Adi' : 'File Name'} value={log.file_name} />
                                        <DetailRow label={tr ? 'Dosya Boyutu' : 'File Size'} value={formatFileSize(log.file_size)} />
                                        <DetailRow label={tr ? 'Dosya Turu' : 'File Type'} value={`.${log.file_type}`} />
                                        <DetailRow label={tr ? 'Satir Sayisi' : 'Row Count'} value={log.row_count > 0 ? log.row_count.toString() : '-'} />
                                        <DetailRow label={tr ? 'Gonderen' : 'Sent By'} value={`${log.user_name} (${log.user_email})`} />
                                        <DetailRow label={tr ? 'Tarih' : 'Date'} value={formatDate(log.created_at)} />
                                        <DetailRow label="Webhook URL" value={log.webhook_url} mono />
                                        <DetailRow label="HTTP Status" value={log.webhook_response_status?.toString() || '-'} />
                                        {log.notes && <DetailRow label={tr ? 'Notlar' : 'Notes'} value={log.notes} />}
                                      </div>
                                    </div>
                                    {log.metadata && Object.keys(log.metadata).length > 0 && (
                                      <div>
                                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                                          {tr ? 'Webhook Yaniti' : 'Webhook Response'}
                                        </p>
                                        <pre className="bg-slate-900 text-green-400 rounded-lg p-4 text-xs font-mono overflow-auto max-h-60 border border-slate-700">
                                          {JSON.stringify(log.metadata, null, 2)}
                                        </pre>
                                      </div>
                                    )}
                                  </div>
                                  {log.file_content && log.file_content._headers && log.file_content.rows && log.file_content.rows.length > 0 && (
                                    <FileContentTable content={log.file_content} tr={tr} fileName={log.file_name} />
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredLogs.map((log) => {
                  const statusConf = STATUS_CONFIG[log.status] || STATUS_CONFIG.pending;
                  const StatusIcon = statusConf.icon;
                  const isExpanded = expandedRow === log.id;

                  return (
                    <div key={log.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 bg-gradient-to-br from-teal-100 to-cyan-100 rounded-lg flex items-center justify-center flex-shrink-0">
                            <FileText className="w-5 h-5 text-teal-700" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">{log.file_name}</p>
                            <p className="text-xs text-slate-500">{log.user_name} &middot; {formatFileSize(log.file_size)}</p>
                          </div>
                        </div>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border flex-shrink-0 ${statusConf.bg} ${statusConf.color}`}>
                          <StatusIcon className="w-3 h-3" />
                          {tr ? statusConf.label_tr : statusConf.label_en}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-xs text-slate-400">{formatDate(log.created_at)}</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setExpandedRow(isExpanded ? null : log.id)}
                            className="text-xs text-teal-600 font-medium hover:text-teal-800 transition-colors"
                          >
                            {isExpanded ? (tr ? 'Gizle' : 'Hide') : (tr ? 'Detay' : 'Details')}
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => handleDelete(log.id)}
                              disabled={deletingId === log.id}
                              className="text-xs text-red-500 font-medium hover:text-red-700 transition-colors disabled:opacity-50"
                            >
                              {deletingId === log.id ? <Loader2 className="w-3 h-3 animate-spin" /> : (tr ? 'Sil' : 'Delete')}
                            </button>
                          )}
                        </div>
                      </div>
                      {isExpanded && (
                        <div className="mt-3 space-y-2 bg-slate-50 rounded-lg border border-slate-200 p-3">
                          <DetailRow label={tr ? 'Dosya Turu' : 'File Type'} value={`.${log.file_type}`} />
                          <DetailRow label={tr ? 'Satir Sayisi' : 'Row Count'} value={log.row_count > 0 ? log.row_count.toString() : '-'} />
                          <DetailRow label={tr ? 'Gonderen Email' : 'Sender Email'} value={log.user_email} />
                          <DetailRow label="HTTP Status" value={log.webhook_response_status?.toString() || '-'} />
                          {log.notes && <DetailRow label={tr ? 'Notlar' : 'Notes'} value={log.notes} />}
                          {log.metadata && Object.keys(log.metadata).length > 0 && (
                            <div className="mt-2">
                              <p className="text-xs font-semibold text-slate-500 mb-1">{tr ? 'Webhook Yaniti' : 'Webhook Response'}</p>
                              <pre className="bg-slate-900 text-green-400 rounded-lg p-3 text-xs font-mono overflow-auto max-h-40">
                                {JSON.stringify(log.metadata, null, 2)}
                              </pre>
                            </div>
                          )}
                          {log.file_content && log.file_content._headers && log.file_content.rows && log.file_content.rows.length > 0 && (
                            <FileContentTable content={log.file_content} tr={tr} fileName={log.file_name} />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-5 py-4 border-t border-slate-200 bg-slate-50">
                  <p className="text-xs text-slate-500">
                    {tr
                      ? `${totalCount} kayittan ${page * PAGE_SIZE + 1}-${Math.min((page + 1) * PAGE_SIZE, totalCount)} arasi`
                      : `${page * PAGE_SIZE + 1}-${Math.min((page + 1) * PAGE_SIZE, totalCount)} of ${totalCount}`}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setPage(p => Math.max(0, p - 1))}
                      disabled={page === 0}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {tr ? 'Onceki' : 'Prev'}
                    </button>
                    <span className="text-xs text-slate-600 font-medium">
                      {page + 1} / {totalPages}
                    </span>
                    <button
                      onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                      disabled={page >= totalPages - 1}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {tr ? 'Sonraki' : 'Next'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <span className="text-xs font-semibold text-slate-500 w-28 flex-shrink-0">{label}</span>
      <span className={`text-xs text-slate-800 break-all ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  );
}

const FILE_CONTENT_PAGE_SIZE = 25;

function FileContentTable({ content, tr, fileName }: { content: FileContentData; tr: boolean; fileName: string }) {
  const [contentPage, setContentPage] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');

  const headers = content._headers || [];
  const allRows = content.rows || [];

  const filteredRows = searchTerm
    ? allRows.filter(row =>
        headers.some(h => String(row[h] ?? '').toLowerCase().includes(searchTerm.toLowerCase()))
      )
    : allRows;

  const totalContentPages = Math.ceil(filteredRows.length / FILE_CONTENT_PAGE_SIZE);
  const pagedRows = filteredRows.slice(
    contentPage * FILE_CONTENT_PAGE_SIZE,
    (contentPage + 1) * FILE_CONTENT_PAGE_SIZE
  );

  const handleContentSearch = (val: string) => {
    setSearchTerm(val);
    setContentPage(0);
  };

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-lg flex items-center justify-center">
            <Table2 className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">
              {tr ? 'Dosya Icerigi' : 'File Content'}
            </p>
            <p className="text-[10px] text-slate-500">
              {filteredRows.length} {tr ? 'satir' : 'rows'}
              {content._sheet_name ? ` - ${content._sheet_name}` : ''}
              {searchTerm && ` (${tr ? 'filtrelendi' : 'filtered'})`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleContentSearch(e.target.value)}
              placeholder={tr ? 'Icerik ara...' : 'Search content...'}
              className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs w-48 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/20"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200">
                <th className="px-3 py-2.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider w-10 text-center">#</th>
                {headers.map((h, i) => (
                  <th key={i} className="px-3 py-2.5 text-[10px] font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedRows.map((row, rowIdx) => {
                const globalIdx = contentPage * FILE_CONTENT_PAGE_SIZE + rowIdx + 1;
                return (
                  <tr key={rowIdx} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-3 py-2 text-[10px] font-mono text-slate-400 text-center">{globalIdx}</td>
                    {headers.map((h, colIdx) => {
                      const val = String(row[h] ?? '');
                      const isHighlighted = searchTerm && val.toLowerCase().includes(searchTerm.toLowerCase());
                      return (
                        <td key={colIdx} className="px-3 py-2 text-xs text-slate-700 max-w-[250px]">
                          <span className={`truncate block ${isHighlighted ? 'bg-yellow-100 text-yellow-900 px-1 rounded' : ''}`} title={val}>
                            {val || <span className="text-slate-300">-</span>}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalContentPages > 1 && (
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-200 bg-slate-50">
            <p className="text-[10px] text-slate-500">
              {tr
                ? `${filteredRows.length} satirdan ${contentPage * FILE_CONTENT_PAGE_SIZE + 1}-${Math.min((contentPage + 1) * FILE_CONTENT_PAGE_SIZE, filteredRows.length)} arasi`
                : `${contentPage * FILE_CONTENT_PAGE_SIZE + 1}-${Math.min((contentPage + 1) * FILE_CONTENT_PAGE_SIZE, filteredRows.length)} of ${filteredRows.length}`}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setContentPage(p => Math.max(0, p - 1))}
                disabled={contentPage === 0}
                className="w-7 h-7 rounded-lg flex items-center justify-center border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] text-slate-600 font-medium px-1">
                {contentPage + 1} / {totalContentPages}
              </span>
              <button
                onClick={() => setContentPage(p => Math.min(totalContentPages - 1, p + 1))}
                disabled={contentPage >= totalContentPages - 1}
                className="w-7 h-7 rounded-lg flex items-center justify-center border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
