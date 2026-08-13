import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Plus,
  Upload,
  Search,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  Undo2,
  Ban,
  CheckCircle2,
  AlertTriangle,
  UserCog,
  PhoneCall,
  CalendarClock,
  Clock,
  PhoneOff,
  Loader2,
  Inbox,
  ArrowUpDown,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import type { InstallationLead, QueueStatus } from './types';
import { QUEUE_STATUS_BADGE, QUEUE_STATUS_LABEL, LEAD_SOURCES, tableForSource, isValidSource, type LeadSource } from './types';
import { LeadFormModal } from './LeadFormModal';
import { LeadDetailModal } from './LeadDetailModal';
import { BulkAddModal } from './BulkAddModal';

type TabId = 'queue' | 'results' | 'manual' | 'sla';

const RESULT_STATUSES: QueueStatus[] = ['completed', 'skipped', 'failed', 'cancelled'];

export function InstallationOperation() {
  const { userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [source, setSource] = useState<LeadSource>(() => {
    if (typeof window === 'undefined') return 'kablonet';
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get('source');
    if (isValidSource(fromUrl)) return fromUrl;
    const fromStorage = window.localStorage.getItem('installationOperation.source');
    if (isValidSource(fromStorage)) return fromStorage;
    return 'kablonet';
  });
  const activeTable = tableForSource(source);
  const activeSourceMeta = LEAD_SOURCES.find((s) => s.id === source) ?? LEAD_SOURCES[0];

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem('installationOperation.source', source);
    const url = new URL(window.location.href);
    if (url.searchParams.get('source') !== source) {
      url.searchParams.set('source', source);
      window.history.replaceState({}, '', url.toString());
    }
  }, [source]);

  const [leads, setLeads] = useState<InstallationLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>('queue');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<QueueStatus | 'all'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<InstallationLead | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [callBusy, setCallBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const triggerTeknofixCall = useCallback(async (lead: InstallationLead) => {
    if (!lead.phone || !lead.phone.trim()) {
      setToast({ kind: 'error', message: 'Bu kaydin telefon numarasi bos - arama baslatilamaz.' });
      return;
    }
    setCallBusy(lead.id);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('teknofix-trigger-call', {
        body: { lead_id: lead.id, phone: lead.phone.trim() },
      });
      if (fnError) {
        setToast({ kind: 'error', message: fnError.message || 'Arama servisine ulasilamadi.' });
        return;
      }
      const payload = data as { success?: boolean; safe_message?: string; data?: { call_id?: string } } | null;
      if (payload?.success) {
        const callId = payload.data?.call_id;
        setToast({
          kind: 'success',
          message: callId ? `Arama baslatildi (${callId})` : 'Arama baslatildi',
        });
      } else {
        setToast({
          kind: 'error',
          message: payload?.safe_message || 'Arama baslatilamadi.',
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setToast({ kind: 'error', message: `Arama hatasi: ${message}` });
    } finally {
      setCallBusy(null);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from(activeTable)
      .select('*')
      .order('created_at', { ascending: true });
    if (err) {
      setError(err.message);
      setLeads([]);
    } else {
      setLeads(data ?? []);
    }
    setLoading(false);
  }, [activeTable]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = {
      pending: 0,
      in_progress: 0,
      appointment: 0,
      callback: 0,
      unreached: 0,
      sla_risk: 0,
      manual: 0,
      total: 0,
    };
    for (const l of leads) {
      if (l.record_status !== 'active') continue;
      c.total++;
      if (l.queue_status === 'pending') c.pending++;
      if (l.queue_status === 'in_progress') c.in_progress++;
      if (
        (l.call_result && l.call_result.includes('Randevu Planlandi')) ||
        (l.call_result && l.call_result.includes('Randevu Planlandı')) ||
        l.appointment_confirmed
      )
        c.appointment++;
      if (l.queue_status === 'skipped') c.callback++;
      if (l.queue_status === 'failed') c.unreached++;
      if (l.sla_risk) c.sla_risk++;
      if (l.manual_operation_required) c.manual++;
    }
    return c;
  }, [leads]);

  const tabCounts = useMemo(() => {
    const active = leads.filter((l) => l.record_status === 'active');
    return {
      queue: active.filter((l) => l.queue_status === 'pending' || l.queue_status === 'in_progress').length,
      results: active.filter((l) => RESULT_STATUSES.includes(l.queue_status)).length,
      manual: active.filter((l) => l.manual_operation_required).length,
      sla: active.filter((l) => l.sla_risk).length,
    };
  }, [leads]);

  const TABS: { id: TabId; label: string; count: number }[] = [
    { id: 'queue', label: 'Kurulum Kuyrugu', count: tabCounts.queue },
    { id: 'results', label: 'Gorusme Sonuclari', count: tabCounts.results },
    { id: 'manual', label: 'Manuel Operasyon', count: tabCounts.manual },
    { id: 'sla', label: 'SLA Riskleri', count: tabCounts.sla },
  ];

  const filtered = useMemo(() => {
    let list = leads.filter((l) => l.record_status === 'active');
    if (tab === 'queue') {
      list = list.filter((l) => l.queue_status === 'pending' || l.queue_status === 'in_progress');
    } else if (tab === 'results') {
      list = list.filter((l) => RESULT_STATUSES.includes(l.queue_status));
    } else if (tab === 'manual') {
      list = list.filter((l) => l.manual_operation_required);
    } else if (tab === 'sla') {
      list = list.filter((l) => l.sla_risk);
    }
    if (statusFilter !== 'all') {
      list = list.filter((l) => l.queue_status === statusFilter);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (l) =>
          l.customer_name.toLowerCase().includes(q) ||
          (l.phone ?? '').toLowerCase().includes(q) ||
          (l.city ?? '').toLowerCase().includes(q) ||
          (l.district ?? '').toLowerCase().includes(q) ||
          (l.application_id ?? '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [leads, tab, statusFilter, search]);

  // ─── Export Functions ─────────────────────────────────────
  const getExportRows = () =>
    filtered.map((l) => ({
      'Müşteri Adı': l.customer_name,
      'Telefon': l.phone,
      'Üyelik Tipi': l.membership_type || '',
      'Başvuru No': l.application_id || '',
      'İl': l.city || '',
      'İlçe': l.district || '',
      'Mahalle': l.neighborhood || '',
      'Durum': QUEUE_STATUS_LABEL[l.queue_status] || l.queue_status,
      'Görüşme Sonucu': l.call_result || '',
      'Randevu Onay': l.appointment_confirmed ? 'Evet' : 'Hayır',
      'Seçilen Slot': l.selected_slot_id
        ? [l.slot1_spoken, l.slot2_spoken, l.slot3_spoken].find(
            (_, i) => [l.slot1_id, l.slot2_id, l.slot3_id][i] === l.selected_slot_id
          ) || l.selected_slot_id
        : '',
      'Not': l.callback_note || l.notes || '',
      'SLA Risk': l.sla_risk ? 'Evet' : 'Hayır',
      'Manuel İşlem': l.manual_operation_required ? 'Evet' : 'Hayır',
      'Tamamlanma': l.completed_at ? new Date(l.completed_at).toLocaleString('tr-TR') : '',
    }));

  const exportCSV = () => {
    const rows = getExportRows();
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const csvContent = [
      headers.join(';'),
      ...rows.map((r) =>
        headers.map((h) => `"${String((r as Record<string, string>)[h]).replace(/"/g, '""')}"`).join(';')
      ),
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gorusme_sonuclari_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = async () => {
    const rows = getExportRows();
    if (!rows.length) return;
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sonuçlar');
    XLSX.writeFile(wb, `gorusme_sonuclari_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportPDF = async () => {
    const rows = getExportRows();
    if (!rows.length) return;
    const { default: jsPDF } = await import('jspdf');
    const autoTable = (await import('jspdf-autotable')).default;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const headers = Object.keys(rows[0]);
    const body = rows.map((r) => headers.map((h) => (r as Record<string, string>)[h]));
    autoTable(doc, {
      head: [headers],
      body,
      styles: { fontSize: 7, cellPadding: 1.5 },
      headStyles: { fillColor: [16, 185, 129], fontSize: 7 },
      margin: { top: 12 },
      didDrawPage: (data: any) => {
        doc.setFontSize(10);
        doc.text('Görüşme Sonuçları', data.settings.margin.left, 8);
      },
    });
    doc.save(`gorusme_sonuclari_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const openNew = () => {
    setSelectedLead(null);
    setFormOpen(true);
  };
  const openEdit = (lead: InstallationLead) => {
    setSelectedLead(lead);
    setFormOpen(true);
  };
  const openDetail = (lead: InstallationLead) => {
    setSelectedLead(lead);
    setDetailOpen(true);
  };

  const patchLead = async (lead: InstallationLead, patch: Partial<InstallationLead>) => {
    setRowBusy(lead.id);
    try {
      const { error: err } = await supabase
        .from(activeTable)
        .update(patch)
        .eq('id', lead.id);
      if (err) setError(err.message);
      else await load();
    } finally {
      setRowBusy(null);
    }
  };

  const requeue = (lead: InstallationLead) =>
    patchLead(lead, {
      queue_status: 'pending',
      assigned_call_id: null,
      assigned_at: null,
      completed_at: null,
    });

  const cancelLead = (lead: InstallationLead) =>
    patchLead(lead, { queue_status: 'cancelled', completed_at: new Date().toISOString() });

  const markManualDone = (lead: InstallationLead) =>
    patchLead(lead, {
      manual_operation_required: false,
      queue_status: 'completed',
      completed_at: new Date().toISOString(),
    });

  const deleteLead = async (lead: InstallationLead) => {
    if (!confirm(`"${lead.customer_name}" kaydini silmek istediginize emin misiniz?`)) return;
    setRowBusy(lead.id);
    try {
      const { error: err } = await supabase
        .from(activeTable)
        .delete()
        .eq('id', lead.id);
      if (err) setError(err.message);
      else await load();
    } finally {
      setRowBusy(null);
    }
  };

  return (
    <div className="min-h-full bg-slate-50 dark:bg-slate-950">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 text-white flex items-center justify-center shadow-sm">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[22px] font-semibold text-slate-900 dark:text-white tracking-tight">
                Kurulum Operasyonu
              </h1>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
                <span className="font-medium text-slate-700 dark:text-slate-300">{activeSourceMeta.label}:</span> {activeSourceMeta.description}. Kayitlar olusturulma sirasi ile kuyruga alinir ve AI Ajanina teker teker sunulur.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={load}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition"
              title="Yenile"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Yenile</span>
            </button>
            <button
              onClick={() => setBulkOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition"
            >
              <Upload className="w-4 h-4" />
              Toplu Ekle
            </button>
            <button
              onClick={openNew}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Yeni Kayit
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-blue-100 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-[11px] font-semibold uppercase tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              Aktif Kaynak
            </span>
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
              {activeSourceMeta.label}
            </span>
            <span className="hidden md:inline text-xs text-slate-400 dark:text-slate-500 truncate">
              &middot; {activeSourceMeta.description}
            </span>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start sm:self-auto">
            {LEAD_SOURCES.map((s) => {
              const active = s.id === source;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSource(s.id)}
                  aria-pressed={active}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-sm ring-1 ring-blue-200 dark:ring-blue-800'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <SectionLabel>Kuyruk Ozetleri</SectionLabel>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mt-3">
            <StatCard
              icon={<Clock className="w-4 h-4" />}
              tone="amber"
              label="Aranmayi Bekliyor"
              value={counts.pending}
              hint="Kuyrukta bekleyen"
            />
            <StatCard
              icon={<PhoneCall className="w-4 h-4" />}
              tone="blue"
              label="Gorusmede"
              value={counts.in_progress}
              hint="Aktif atanmis"
            />
            <StatCard
              icon={<CalendarClock className="w-4 h-4" />}
              tone="emerald"
              label="Randevu Planlandi"
              value={counts.appointment}
              hint="Basarili sonuc"
            />
            <StatCard
              icon={<Undo2 className="w-4 h-4" />}
              tone="orange"
              label="Daha Sonra Aranacak"
              value={counts.callback}
              hint="Geri arama"
            />
            <StatCard
              icon={<PhoneOff className="w-4 h-4" />}
              tone="rose"
              label="Ulasilamadi"
              value={counts.unreached}
              hint="Cevap yok"
            />
          </div>
        </div>

        <div>
          <SectionLabel>Uyarilar</SectionLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
            <AlertCard
              icon={<AlertTriangle className="w-5 h-5" />}
              tone="amber"
              title="SLA Riski"
              value={counts.sla_risk}
              description="Kurulum suresi dolmaya yakin veya slot SLA disi kayitlar"
              onClick={() => setTab('sla')}
            />
            <AlertCard
              icon={<UserCog className="w-5 h-5" />}
              tone="purple"
              title="Manuel Operasyon"
              value={counts.manual}
              description="Elle mudahale gerektiren, insan operatore aktarilmis kayitlar"
              onClick={() => setTab('manual')}
            />
            <AlertCard
              icon={<Inbox className="w-5 h-5" />}
              tone="slate"
              title="Toplam Aktif Kayit"
              value={counts.total}
              description="Sistemde islenen kurulum operasyonu kaydi"
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="flex items-center gap-1 px-2 pt-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium rounded-t-lg border-b-2 -mb-px whitespace-nowrap transition ${
                  tab === t.id
                    ? 'text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
                    : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {t.label}
                <span
                  className={`inline-flex items-center justify-center min-w-[22px] h-[20px] px-1.5 rounded-full text-[11px] font-semibold ${
                    tab === t.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ad, telefon, il/ilce veya basvuru ID ile ara..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as QueueStatus | 'all')}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Tum durumlar</option>
              <option value="pending">Aranmayi Bekliyor</option>
              <option value="in_progress">Gorusmede</option>
              <option value="completed">Tamamlandi</option>
              <option value="skipped">Daha Sonra Aranacak</option>
              <option value="failed">Ulasilamadi</option>
              <option value="cancelled">Iptal Edildi</option>
            </select>
            <div className="ml-auto flex items-center gap-2">
              {tab === 'results' && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={exportCSV}
                    title="CSV İndir"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    onClick={exportExcel}
                    title="Excel İndir"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Excel
                  </button>
                  <button
                    onClick={exportPDF}
                    title="PDF İndir"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-700 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              )}
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ArrowUpDown className="w-3.5 h-3.5" />
                Olusturulma sirasi (artan)
              </div>
            </div>
          </div>

          {error && (
            <div className="mx-4 mt-4 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 px-4 py-3 text-sm">
              {error}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <Th>Musteri</Th>
                  <Th>Telefon</Th>
                  <Th>Adres</Th>
                  <Th>Basvuru</Th>
                  <Th>Sonraki Slot</Th>
                  <Th>Durum</Th>
                  <Th>Sonuc</Th>
                  <Th align="right">Islemler</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                      Yukleniyor...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                          <Inbox className="w-6 h-6 text-slate-400" />
                        </div>
                        <div className="text-slate-700 dark:text-slate-200 font-medium">
                          Kayit bulunamadi
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                          Bu sekme icin uygun kayit yok. Yeni kayit ekleyerek veya toplu ice aktarim
                          yaparak baslayabilirsiniz.
                        </div>
                        <div className="flex gap-2 mt-2">
                          <button
                            onClick={openNew}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Yeni Kayit
                          </button>
                          <button
                            onClick={() => setBulkOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            Toplu Ekle
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map((l) => (
                    <tr
                      key={l.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                    >
                      <Td>
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {l.customer_name}
                        </div>
                        {l.membership_type && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {l.membership_type}
                          </div>
                        )}
                      </Td>
                      <Td>
                        <div className="text-slate-800 dark:text-slate-200 font-mono text-[13px]">
                          {l.phone}
                        </div>
                        {l.phone_last4_raw && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            ···{l.phone_last4_raw}
                          </div>
                        )}
                      </Td>
                      <Td>
                        <div className="text-slate-800 dark:text-slate-200 text-xs max-w-[220px] truncate">
                          {[l.city, l.district, l.neighborhood].filter(Boolean).join(' / ') || '-'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[220px] truncate">
                          {[
                            l.street,
                            l.building_number_raw && `No: ${l.building_number_raw}`,
                            l.apartment_number_raw && `D: ${l.apartment_number_raw}`,
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        </div>
                      </Td>
                      <Td>
                        <div className="text-slate-800 dark:text-slate-200 text-xs">
                          {l.application_id ?? '-'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {l.application_status ?? ''}
                        </div>
                      </Td>
                      <Td>
                        <div className="text-xs text-slate-700 dark:text-slate-300">
                          {l.slot1_date ?? '-'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {l.slot1_start && l.slot1_end ? `${l.slot1_start}-${l.slot1_end}` : ''}
                        </div>
                      </Td>
                      <Td>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                            QUEUE_STATUS_BADGE[l.queue_status]
                          }`}
                        >
                          {QUEUE_STATUS_LABEL[l.queue_status]}
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {l.sla_risk && (
                            <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                              SLA
                            </span>
                          )}
                          {l.manual_operation_required && (
                            <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800/50">
                              Manuel
                            </span>
                          )}
                        </div>
                      </Td>
                      <Td>
                        <div className="text-xs text-slate-700 dark:text-slate-300 max-w-[180px] truncate">
                          {l.call_result ?? '-'}
                        </div>
                        {l.appointment_confirmed && (
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                            Randevu Onaylandi
                          </div>
                        )}
                      </Td>
                      <Td align="right">
                        <div className="flex items-center justify-end gap-0.5">
                          {source === 'teknofix' && (
                            <button
                              type="button"
                              onClick={() => triggerTeknofixCall(l)}
                              disabled={callBusy === l.id || !l.phone}
                              title={l.phone ? 'Musteriyi ara' : 'Telefon numarasi yok'}
                              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed dark:disabled:bg-slate-700 transition"
                            >
                              <PhoneCall className={`w-3.5 h-3.5 ${callBusy === l.id ? 'animate-pulse' : ''}`} />
                              {callBusy === l.id ? 'Araniyor...' : 'Ara'}
                            </button>
                          )}
                          <IconBtn
                            title="Detay"
                            onClick={() => openDetail(l)}
                            disabled={rowBusy === l.id}
                          >
                            <Eye className="w-4 h-4" />
                          </IconBtn>
                          <IconBtn
                            title="Duzenle"
                            onClick={() => openEdit(l)}
                            disabled={rowBusy === l.id}
                          >
                            <Pencil className="w-4 h-4" />
                          </IconBtn>
                          {l.queue_status !== 'pending' && (
                            <IconBtn
                              title="Kuyruga geri al"
                              onClick={() => requeue(l)}
                              disabled={rowBusy === l.id}
                            >
                              <Undo2 className="w-4 h-4" />
                            </IconBtn>
                          )}
                          {l.manual_operation_required && (
                            <IconBtn
                              title="Manuel islemi tamamla"
                              onClick={() => markManualDone(l)}
                              disabled={rowBusy === l.id}
                              tone="emerald"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </IconBtn>
                          )}
                          {l.queue_status !== 'cancelled' && l.queue_status !== 'completed' && (
                            <IconBtn
                              title="Iptal et"
                              onClick={() => cancelLead(l)}
                              disabled={rowBusy === l.id}
                              tone="amber"
                            >
                              <Ban className="w-4 h-4" />
                            </IconBtn>
                          )}
                          {isAdmin && (
                            <IconBtn
                              title="Sil"
                              onClick={() => deleteLead(l)}
                              disabled={rowBusy === l.id}
                              tone="rose"
                            >
                              <Trash2 className="w-4 h-4" />
                            </IconBtn>
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <div>
              Toplam{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {filtered.length}
              </span>{' '}
              kayit gosteriliyor
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex w-2 h-2 rounded-full bg-blue-500" />
              Kuyruk sirasi FIFO (olusturulma zamanina gore)
            </div>
          </div>
        </div>
      </div>

      <LeadFormModal
        open={formOpen}
        lead={selectedLead}
        table={activeTable}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />
      <LeadDetailModal
        open={detailOpen}
        lead={selectedLead}
        onClose={() => setDetailOpen(false)}
      />
      <BulkAddModal open={bulkOpen} table={activeTable} onClose={() => setBulkOpen(false)} onSaved={load} />

      {toast && (
        <div className="fixed bottom-6 right-6 z-[100] max-w-sm animate-in fade-in slide-in-from-bottom-4">
          <div
            className={`flex items-start gap-3 rounded-xl px-4 py-3 shadow-lg border ${
              toast.kind === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
            }`}
          >
            <PhoneCall className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div className="flex-1 text-sm font-medium leading-snug">{toast.message}</div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-current opacity-60 hover:opacity-100 text-xs"
              aria-label="Kapat"
            >
              &times;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      {children}
    </div>
  );
}

const STAT_TONES: Record<string, { icon: string; ring: string }> = {
  amber: {
    icon: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400',
    ring: 'ring-amber-500/10',
  },
  blue: {
    icon: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400',
    ring: 'ring-blue-500/10',
  },
  emerald: {
    icon: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
    ring: 'ring-emerald-500/10',
  },
  orange: {
    icon: 'bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400',
    ring: 'ring-orange-500/10',
  },
  rose: {
    icon: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400',
    ring: 'ring-rose-500/10',
  },
};

function StatCard({
  icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  tone: keyof typeof STAT_TONES;
  label: string;
  value: number;
  hint?: string;
}) {
  const t = STAT_TONES[tone];
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${t.icon}`}>
          {icon}
        </div>
      </div>
      <div className="text-2xl font-semibold text-slate-900 dark:text-white leading-none">
        {value}
      </div>
      <div className="mt-2 text-[13px] font-medium text-slate-700 dark:text-slate-200">{label}</div>
      {hint && (
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{hint}</div>
      )}
    </div>
  );
}

const ALERT_TONES: Record<string, { bar: string; icon: string; hover: string }> = {
  amber: {
    bar: 'bg-amber-500',
    icon: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400',
    hover: 'hover:border-amber-300 dark:hover:border-amber-800/60',
  },
  purple: {
    bar: 'bg-purple-500',
    icon: 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400',
    hover: 'hover:border-purple-300 dark:hover:border-purple-800/60',
  },
  slate: {
    bar: 'bg-slate-500',
    icon: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    hover: 'hover:border-slate-400 dark:hover:border-slate-600',
  },
};

function AlertCard({
  icon,
  tone,
  title,
  value,
  description,
  onClick,
}: {
  icon: React.ReactNode;
  tone: keyof typeof ALERT_TONES;
  title: string;
  value: number;
  description: string;
  onClick?: () => void;
}) {
  const t = ALERT_TONES[tone];
  const clickable = !!onClick;
  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={onClick}
      className={`text-left relative bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 pl-5 transition ${t.hover} ${
        clickable ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      <span className={`absolute left-0 top-3 bottom-3 w-1 rounded-r ${t.bar}`} />
      <div className="flex items-start gap-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${t.icon}`}>
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <div className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
              {title}
            </div>
            <div className="text-lg font-semibold text-slate-900 dark:text-white">{value}</div>
          </div>
          <div className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            {description}
          </div>
        </div>
      </div>
    </button>
  );
}

function Th({ children, align = 'left' }: { children: React.ReactNode; align?: 'left' | 'right' }) {
  return (
    <th
      className={`px-4 py-3 text-[11px] uppercase tracking-wider font-semibold ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  align = 'left',
}: {
  children: React.ReactNode;
  align?: 'left' | 'right';
}) {
  return (
    <td className={`px-4 py-3 align-top ${align === 'right' ? 'text-right' : ''}`}>{children}</td>
  );
}

function IconBtn({
  children,
  title,
  onClick,
  disabled,
  tone = 'slate',
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'slate' | 'emerald' | 'amber' | 'rose';
}) {
  const tones: Record<string, string> = {
    slate:
      'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white',
    emerald:
      'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30',
    amber:
      'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/30',
    rose: 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30',
  };
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`p-1.5 rounded-md transition disabled:opacity-40 ${tones[tone]}`}
    >
      {children}
    </button>
  );
}
