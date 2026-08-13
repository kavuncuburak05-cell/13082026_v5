import { useState, useEffect, useCallback } from 'react';
import { ClipboardList, RefreshCw, Search, Filter, ChevronDown, ChevronUp, Calendar, Phone, Mail, User, Clock, CheckCircle, AlertCircle, XCircle, Settings, Shield, Save, Link2, Eye, EyeOff, Loader2, Trash2, ExternalLink, Copy, Check, Webhook, MapPin, Home, ShieldCheck, PhoneCall, FileText, UserCheck, Building2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

interface TrackingRecord {
  id: string;
  tenant_id: string;
  data: any;
  source: string;
  status: string;
  candidate_name: string | null;
  candidate_phone: string | null;
  candidate_email: string | null;
  appointment_date: string | null;
  notes: string | null;
  created_at: string;
}

interface ParsedData {
  province: string;
  district: string;
  neighborhood: string;
  street: string;
  buildingNo: string;
  apartmentNo: string;
  fullAddress: string;
  callStatus: string;
  slaStatus: string;
  timeWindow: string;
  preferredDate: string;
  addressConfirmed: boolean | null;
  addressChanged: boolean | null;
  appointmentConfirmed: boolean | null;
  subscriberPresent: string;
  phoneLast4Verified: boolean | null;
  phoneLast4Value: string;
  eGovApproval: string;
  notes: string;
}

function extractNestedResult(data: any): any {
  if (data?.body?.result) return data.body.result;
  if (data?.result) return data.result;
  if (data?.data?.body?.result) return data.data.body.result;
  if (data?.data?.result) return data.data.result;
  return data || {};
}

function parseRecordData(record: TrackingRecord): ParsedData {
  const r = extractNestedResult(record.data);
  return {
    province: r?.province || r?.il || '',
    district: r?.district || r?.ilce || '',
    neighborhood: r?.neighborhood || r?.mahalle || '',
    street: r?.street || r?.sokak || r?.cadde || '',
    buildingNo: r?.building_no || r?.bina_no || '',
    apartmentNo: r?.apartment_no || r?.daire_no || '',
    fullAddress: r?.full_address || r?.tam_adres || '',
    callStatus: r?.call_status || r?.arama_durumu || '',
    slaStatus: r?.sla_status || '',
    timeWindow: r?.time_window || r?.saat_araligi || '',
    preferredDate: r?.preferred_date || r?.tercih_edilen_tarih || '',
    addressConfirmed: r?.address_confirmed ?? null,
    addressChanged: r?.address_changed ?? null,
    appointmentConfirmed: r?.appointment_confirmed ?? null,
    subscriberPresent: r?.subscriber_present || r?.abone_mevcut || '',
    phoneLast4Verified: r?.phone_last4_verified ?? null,
    phoneLast4Value: r?.phone_last4_value || '',
    eGovApproval: r?.e_gov_approval_completed || '',
    notes: r?.notes || r?.notlar || record.notes || '',
  };
}

function deriveSmartStatus(record: TrackingRecord): string {
  const r = extractNestedResult(record.data);
  if (r?.appointment_confirmed === true) return 'confirmed';
  if (r?.appointment_confirmed === false) return 'cancelled';
  if (r?.call_status === 'reached_completed') return 'scheduled';
  if (r?.call_status === 'not_reached' || r?.call_status === 'busy') return 'pending';
  if (r?.call_status === 'rejected') return 'cancelled';
  return record.status || 'pending';
}

const STATUS_CONFIG: Record<string, { color: string; bg: string; border: string; icon: any; label_tr: string; label_en: string; dot: string }> = {
  pending: { color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', icon: Clock, label_tr: 'Bekliyor', label_en: 'Pending', dot: 'bg-amber-500' },
  scheduled: { color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', icon: Calendar, label_tr: 'Planlandı', label_en: 'Scheduled', dot: 'bg-blue-500' },
  completed: { color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: CheckCircle, label_tr: 'Tamamlandı', label_en: 'Completed', dot: 'bg-emerald-500' },
  cancelled: { color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', icon: XCircle, label_tr: 'İptal', label_en: 'Cancelled', dot: 'bg-red-500' },
  confirmed: { color: 'text-teal-700', bg: 'bg-teal-50', border: 'border-teal-200', icon: CheckCircle, label_tr: 'Onaylandı', label_en: 'Confirmed', dot: 'bg-teal-500' },
};

const DEFAULT_STATUS = { color: 'text-slate-700', bg: 'bg-slate-50', border: 'border-slate-200', icon: Clock, label_tr: 'Bilinmiyor', label_en: 'Unknown', dot: 'bg-slate-400' };

const SLA_CONFIG: Record<string, { label_tr: string; label_en: string; color: string; bg: string }> = {
  reklamasyon_risk: { label_tr: 'Reklamasyon Riski', label_en: 'Complaint Risk', color: 'text-red-700', bg: 'bg-red-50' },
  normal: { label_tr: 'Normal', label_en: 'Normal', color: 'text-slate-700', bg: 'bg-slate-50' },
  urgent: { label_tr: 'Acil', label_en: 'Urgent', color: 'text-orange-700', bg: 'bg-orange-50' },
};

const CALL_STATUS_CONFIG: Record<string, { label_tr: string; label_en: string; color: string; bg: string }> = {
  reached_completed: { label_tr: 'Ulaşıldı - Tamamlandı', label_en: 'Reached - Completed', color: 'text-emerald-700', bg: 'bg-emerald-50' },
  not_reached: { label_tr: 'Ulaşılamadı', label_en: 'Not Reached', color: 'text-amber-700', bg: 'bg-amber-50' },
  busy: { label_tr: 'Meşgul', label_en: 'Busy', color: 'text-orange-700', bg: 'bg-orange-50' },
  rejected: { label_tr: 'Reddedildi', label_en: 'Rejected', color: 'text-red-700', bg: 'bg-red-50' },
};

function BooleanBadge({ value, trueLabel, falseLabel, unknownLabel }: { value: boolean | null; trueLabel: string; falseLabel: string; unknownLabel: string }) {
  if (value === null || value === undefined) {
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-500">{unknownLabel}</span>;
  }
  return value ? (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700">
      <CheckCircle className="w-3 h-3" />{trueLabel}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-red-50 text-red-600">
      <XCircle className="w-3 h-3" />{falseLabel}
    </span>
  );
}

export function AppointmentTracking() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const [records, setRecords] = useState<TrackingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookInput, setWebhookInput] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [webhookSaveStatus, setWebhookSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [showWebhookUrl, setShowWebhookUrl] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [loadingWebhook, setLoadingWebhook] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showRawJson, setShowRawJson] = useState<string | null>(null);

  const isSuperAdmin = userProfile?.role === 'superadmin';
  const isAdmin = userProfile?.role === 'admin' || isSuperAdmin;

  const incomingWebhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/appointment-tracking-webhook`;

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = url;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const loadData = useCallback(async () => {
    if (!userProfile?.tenant_id) return;
    try {
      const { data, error } = await supabase
        .from('appointment_tracking')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRecords(data || []);
    } catch (err) {
      console.error('Error loading tracking data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userProfile?.tenant_id]);

  const loadWebhookUrl = useCallback(async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoadingWebhook(true);
      const { data, error } = await supabase
        .from('tenants')
        .select('tracking_webhook_url')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      const url = data?.tracking_webhook_url || '';
      setWebhookUrl(url);
      setWebhookInput(url);
    } catch (err) {
      console.error('Error loading webhook URL:', err);
    } finally {
      setLoadingWebhook(false);
    }
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    loadData();
    loadWebhookUrl();
  }, [loadData, loadWebhookUrl]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleFetchFromWebhook = async () => {
    if (!webhookUrl || !userProfile?.tenant_id) return;
    setRefreshing(true);
    try {
      const response = await fetch(webhookUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const result = await response.json();
      const items = Array.isArray(result) ? result : (result.data ? (Array.isArray(result.data) ? result.data : [result.data]) : [result]);

      if (items.length > 0) {
        const edgeFnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/appointment-tracking-webhook`;
        await fetch(edgeFnUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Id': userProfile.tenant_id,
          },
          body: JSON.stringify({ data: items, source: 'manual-fetch' }),
        });
      }

      await loadData();
    } catch (err) {
      console.error('Error fetching from webhook:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveWebhook = async () => {
    if (!userProfile?.tenant_id) return;
    setSavingWebhook(true);
    setWebhookSaveStatus('idle');
    try {
      const { error } = await supabase
        .from('tenants')
        .update({ tracking_webhook_url: webhookInput.trim() })
        .eq('id', userProfile.tenant_id);

      if (error) throw error;
      setWebhookUrl(webhookInput.trim());
      setWebhookSaveStatus('success');
      setTimeout(() => setWebhookSaveStatus('idle'), 3000);
    } catch (err) {
      console.error('Error saving webhook URL:', err);
      setWebhookSaveStatus('error');
      setTimeout(() => setWebhookSaveStatus('idle'), 3000);
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from('appointment_tracking')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setRecords(prev => prev.filter(r => r.id !== id));
    } catch (err) {
      console.error('Error deleting record:', err);
    }
  };

  const getStatusConfig = (status: string) => {
    return STATUS_CONFIG[status?.toLowerCase()] || DEFAULT_STATUS;
  };

  const filteredRecords = records.filter(record => {
    const parsed = parseRecordData(record);
    const smartStatus = deriveSmartStatus(record);
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = searchQuery === '' ||
      (record.candidate_name || '').toLowerCase().includes(searchLower) ||
      (record.candidate_phone || '').toLowerCase().includes(searchLower) ||
      (record.candidate_email || '').toLowerCase().includes(searchLower) ||
      parsed.fullAddress.toLowerCase().includes(searchLower) ||
      parsed.province.toLowerCase().includes(searchLower) ||
      parsed.district.toLowerCase().includes(searchLower) ||
      parsed.neighborhood.toLowerCase().includes(searchLower) ||
      parsed.notes.toLowerCase().includes(searchLower) ||
      JSON.stringify(record.data).toLowerCase().includes(searchLower);

    const matchesStatus = statusFilter === 'all' || smartStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const statusCounts = records.reduce((acc, r) => {
    const s = deriveSmartStatus(r);
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US', {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
      });
    } catch { return dateStr; }
  };

  return (
    <div>
      <div className="space-y-6 max-w-[100vw]">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-cyan-600 bg-clip-text text-transparent">
                {language === 'tr' ? 'Randevu Takip' : 'Appointment Tracking'}
              </h1>
              <p className="text-slate-600 mt-1 text-sm">
                {language === 'tr'
                  ? 'Gelen randevu sonuçlarını takip edin'
                  : 'Track incoming appointment results'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {webhookUrl && (
                <button
                  onClick={handleFetchFromWebhook}
                  disabled={refreshing}
                  className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 text-white rounded-xl text-sm font-semibold hover:bg-teal-700 transition-all shadow-lg disabled:opacity-50"
                >
                  {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
                  {language === 'tr' ? 'Verileri Çek' : 'Fetch Data'}
                </button>
              )}
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                {language === 'tr' ? 'Yenile' : 'Refresh'}
              </button>
              {isSuperAdmin && (
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    showSettings ? 'bg-slate-900 text-white shadow-lg' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  {language === 'tr' ? 'Ayarlar' : 'Settings'}
                </button>
              )}
              <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-lg">
                <ClipboardList className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Settings Panel */}
        {isSuperAdmin && showSettings && (
          <div className="bg-white rounded-xl shadow-lg border-2 border-slate-900 overflow-hidden">
            <div className="bg-slate-900 p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center backdrop-blur-sm">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    {language === 'tr' ? 'Webhook Ayarları' : 'Webhook Settings'}
                    <span className="text-[10px] uppercase tracking-wider bg-amber-500 text-slate-900 px-2 py-0.5 rounded-full font-bold">SuperAdmin</span>
                  </h2>
                  <p className="text-sm text-slate-400">
                    {language === 'tr'
                      ? 'Randevu takip verilerini almak ve yönetmek için webhook yapılandırması'
                      : 'Configure webhooks to receive and manage appointment tracking data'}
                  </p>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-6">
              <div className="p-4 bg-teal-50 border-2 border-teal-200 rounded-xl">
                <div className="flex items-center gap-2 mb-3">
                  <Webhook className="w-5 h-5 text-teal-700" />
                  <h3 className="text-sm font-bold text-teal-800">
                    {language === 'tr' ? 'Gelen Webhook URL (Veri Alma)' : 'Incoming Webhook URL (Receive Data)'}
                  </h3>
                </div>
                <p className="text-xs text-teal-700 mb-3">
                  {language === 'tr'
                    ? 'Bu URL\'yi n8n workflow\'unuzda "HTTP Request" adımı olarak ekleyin. n8n webhook\'tan gelen verileri bu URL\'ye POST ile gönderin.'
                    : 'Add this URL as an "HTTP Request" step in your n8n workflow. POST the data from your n8n webhook to this URL.'}
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white px-3 py-2.5 rounded-lg text-xs font-mono text-teal-900 border border-teal-300 overflow-x-auto">
                    {incomingWebhookUrl}
                  </code>
                  <button
                    onClick={() => handleCopyUrl(incomingWebhookUrl)}
                    className="flex items-center gap-1.5 px-3 py-2.5 bg-teal-600 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-all flex-shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? (language === 'tr' ? 'Kopyalandı' : 'Copied') : (language === 'tr' ? 'Kopyala' : 'Copy')}
                  </button>
                </div>
                {userProfile?.tenant_id && (
                  <div className="mt-3 p-3 bg-white rounded-lg border border-teal-200">
                    <p className="text-[11px] font-bold text-teal-800 mb-1.5">
                      {language === 'tr' ? 'n8n HTTP Request Ayarları:' : 'n8n HTTP Request Settings:'}
                    </p>
                    <div className="space-y-1 text-[11px] font-mono text-slate-600">
                      <p><span className="font-bold text-slate-800">Method:</span> POST</p>
                      <p><span className="font-bold text-slate-800">URL:</span> {incomingWebhookUrl}</p>
                      <p><span className="font-bold text-slate-800">Header:</span> X-Tenant-Id: <span className="text-teal-700">{userProfile.tenant_id}</span>
                        <button onClick={() => handleCopyUrl(userProfile.tenant_id!)} className="ml-1 text-teal-600 hover:text-teal-800 inline-flex"><Copy className="w-3 h-3" /></button>
                      </p>
                      <p><span className="font-bold text-slate-800">Content-Type:</span> application/json</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-6">
                <div className="flex items-center gap-2 mb-3">
                  <ExternalLink className="w-5 h-5 text-slate-600" />
                  <h3 className="text-sm font-bold text-slate-700">
                    {language === 'tr' ? 'Kaynak Webhook URL (Veri Çekme)' : 'Source Webhook URL (Fetch Data)'}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mb-3">
                  {language === 'tr'
                    ? 'Opsiyonel: Verileri manuel olarak çekmek için kullanılacak harici URL.'
                    : 'Optional: External URL to manually fetch data from.'}
                </p>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2"><Link2 className="w-4 h-4 text-slate-400" /></div>
                  <input
                    type={showWebhookUrl ? 'text' : 'password'}
                    value={webhookInput}
                    onChange={(e) => setWebhookInput(e.target.value)}
                    placeholder="https://your-webhook-url.com/webhook/..."
                    className="w-full pl-10 pr-12 py-3 border-2 border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-all"
                  />
                  <button onClick={() => setShowWebhookUrl(!showWebhookUrl)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                    {showWebhookUrl ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex items-center gap-3 mt-3">
                  <button
                    onClick={handleSaveWebhook}
                    disabled={savingWebhook || webhookInput === webhookUrl}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${savingWebhook || webhookInput === webhookUrl ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-teal-600 text-white hover:bg-teal-700 shadow-lg'}`}
                  >
                    {savingWebhook ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {language === 'tr' ? 'Kaydet' : 'Save'}
                  </button>
                  {webhookSaveStatus === 'success' && (
                    <span className="flex items-center gap-1 text-sm text-emerald-600 font-medium"><CheckCircle className="w-4 h-4" />{language === 'tr' ? 'Kaydedildi' : 'Saved'}</span>
                  )}
                  {webhookSaveStatus === 'error' && (
                    <span className="flex items-center gap-1 text-sm text-red-600 font-medium"><AlertCircle className="w-4 h-4" />{language === 'tr' ? 'Hata oluştu' : 'Error occurred'}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Status Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          <button
            onClick={() => setStatusFilter('all')}
            className={`p-4 rounded-xl border-2 transition-all ${statusFilter === 'all' ? 'border-teal-500 bg-teal-50 shadow-md' : 'border-slate-200 bg-white hover:border-slate-300'}`}
          >
            <p className="text-2xl font-bold text-slate-900">{records.length}</p>
            <p className="text-xs font-medium text-slate-500">{language === 'tr' ? 'Toplam' : 'Total'}</p>
          </button>
          {Object.entries(STATUS_CONFIG).map(([key, config]) => {
            const StatusIcon = config.icon;
            return (
              <button
                key={key}
                onClick={() => setStatusFilter(statusFilter === key ? 'all' : key)}
                className={`p-4 rounded-xl border-2 transition-all ${statusFilter === key ? `${config.border} ${config.bg} shadow-md` : 'border-slate-200 bg-white hover:border-slate-300'}`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-2xl font-bold text-slate-900">{statusCounts[key] || 0}</p>
                  <StatusIcon className={`w-4 h-4 ${config.color}`} />
                </div>
                <p className={`text-xs font-medium ${config.color}`}>{language === 'tr' ? config.label_tr : config.label_en}</p>
              </button>
            );
          })}
        </div>

        {/* Search & Filter */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={language === 'tr' ? 'Ad, telefon, adres, il, ilçe ile arama...' : 'Search by name, phone, address, city...'}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-all"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-teal-500 transition-all"
              >
                <option value="all">{language === 'tr' ? 'Tüm Durumlar' : 'All Statuses'}</option>
                {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                  <option key={key} value={key}>{language === 'tr' ? config.label_tr : config.label_en}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Records */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="bg-white rounded-xl shadow-lg border border-slate-200 flex flex-col items-center justify-center py-20 text-slate-400">
            <ClipboardList className="w-12 h-12 mb-3" />
            <p className="text-base font-medium">{language === 'tr' ? 'Henüz randevu verisi yok' : 'No appointment data yet'}</p>
            <p className="text-sm mt-1">{language === 'tr' ? 'Veri geldiğinde burada görünecektir' : 'Incoming data will appear here'}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredRecords.map((record) => {
              const smartStatus = deriveSmartStatus(record);
              const sc = getStatusConfig(smartStatus);
              const StatusIcon = sc.icon;
              const isExpanded = expandedRow === record.id;
              const parsed = parseRecordData(record);
              const callConfig = CALL_STATUS_CONFIG[parsed.callStatus] || null;
              const slaConfig = SLA_CONFIG[parsed.slaStatus] || null;

              return (
                <div key={record.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-shadow">
                  {/* Card Header */}
                  <div
                    className="p-5 cursor-pointer"
                    onClick={() => setExpandedRow(isExpanded ? null : record.id)}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        <div className={`w-11 h-11 rounded-xl ${sc.bg} ${sc.border} border-2 flex items-center justify-center flex-shrink-0 mt-0.5`}>
                          <StatusIcon className={`w-5 h-5 ${sc.color}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          {/* Name & Status Row */}
                          <div className="flex items-center gap-3 flex-wrap">
                            <h3 className="text-base font-bold text-slate-900">
                              {record.candidate_name || (parsed.fullAddress ? parsed.district + ', ' + parsed.province : (language === 'tr' ? 'Adsız Kayıt' : 'Unnamed Record'))}
                            </h3>
                            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${sc.bg} ${sc.color} ${sc.border} border`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                              {language === 'tr' ? sc.label_tr : sc.label_en}
                            </span>
                            {slaConfig && (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${slaConfig.bg} ${slaConfig.color}`}>
                                {language === 'tr' ? slaConfig.label_tr : slaConfig.label_en}
                              </span>
                            )}
                          </div>

                          {/* Info Row */}
                          <div className="flex items-center gap-4 mt-2 flex-wrap">
                            {record.candidate_phone && (
                              <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                <span>{record.candidate_phone}</span>
                              </div>
                            )}
                            {record.candidate_email && (
                              <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                <Mail className="w-3.5 h-3.5 text-slate-400" />
                                <span>{record.candidate_email}</span>
                              </div>
                            )}
                            {(parsed.province || parsed.district) && (
                              <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                <span>{[parsed.district, parsed.province].filter(Boolean).join(', ')}</span>
                              </div>
                            )}
                            {parsed.timeWindow && (
                              <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span>{parsed.timeWindow}</span>
                              </div>
                            )}
                            {callConfig && (
                              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${callConfig.bg} ${callConfig.color}`}>
                                <PhoneCall className="w-3 h-3 inline mr-1" />
                                {language === 'tr' ? callConfig.label_tr : callConfig.label_en}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs text-slate-400 hidden md:block">{formatDate(record.created_at)}</span>
                        {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Detail */}
                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50/50">
                      <div className="p-5 space-y-4">
                        {/* Detail Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {/* Address Card */}
                          {parsed.fullAddress && (
                            <div className="bg-white rounded-lg border border-slate-200 p-4">
                              <div className="flex items-center gap-2 mb-3">
                                <Home className="w-4 h-4 text-teal-600" />
                                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                  {language === 'tr' ? 'Adres Bilgileri' : 'Address Info'}
                                </h4>
                              </div>
                              <p className="text-sm text-slate-800 font-medium leading-relaxed">{parsed.fullAddress}</p>
                              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                                {parsed.province && (
                                  <div><span className="text-slate-400">{language === 'tr' ? 'İl' : 'Province'}:</span> <span className="font-medium text-slate-700">{parsed.province}</span></div>
                                )}
                                {parsed.district && (
                                  <div><span className="text-slate-400">{language === 'tr' ? 'İlçe' : 'District'}:</span> <span className="font-medium text-slate-700">{parsed.district}</span></div>
                                )}
                                {parsed.neighborhood && (
                                  <div><span className="text-slate-400">{language === 'tr' ? 'Mahalle' : 'Neighborhood'}:</span> <span className="font-medium text-slate-700">{parsed.neighborhood}</span></div>
                                )}
                                {parsed.street && (
                                  <div><span className="text-slate-400">{language === 'tr' ? 'Sokak' : 'Street'}:</span> <span className="font-medium text-slate-700">{parsed.street}</span></div>
                                )}
                                {parsed.buildingNo && (
                                  <div><span className="text-slate-400">{language === 'tr' ? 'Daire' : 'Apt'}:</span> <span className="font-medium text-slate-700">{parsed.buildingNo}</span></div>
                                )}
                                {parsed.apartmentNo && (
                                  <div><span className="text-slate-400">{language === 'tr' ? 'No' : 'No'}:</span> <span className="font-medium text-slate-700">{parsed.apartmentNo}</span></div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Verification Card */}
                          <div className="bg-white rounded-lg border border-slate-200 p-4">
                            <div className="flex items-center gap-2 mb-3">
                              <ShieldCheck className="w-4 h-4 text-teal-600" />
                              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                {language === 'tr' ? 'Doğrulama Durumu' : 'Verification Status'}
                              </h4>
                            </div>
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-slate-500">{language === 'tr' ? 'Randevu Onay' : 'Appointment'}</span>
                                <BooleanBadge
                                  value={parsed.appointmentConfirmed}
                                  trueLabel={language === 'tr' ? 'Onaylandı' : 'Confirmed'}
                                  falseLabel={language === 'tr' ? 'Onaylanmadı' : 'Not Confirmed'}
                                  unknownLabel={language === 'tr' ? 'Bilinmiyor' : 'Unknown'}
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-slate-500">{language === 'tr' ? 'Adres Onay' : 'Address'}</span>
                                <BooleanBadge
                                  value={parsed.addressConfirmed}
                                  trueLabel={language === 'tr' ? 'Doğrulandı' : 'Verified'}
                                  falseLabel={language === 'tr' ? 'Doğrulanmadı' : 'Not Verified'}
                                  unknownLabel={language === 'tr' ? 'Bilinmiyor' : 'Unknown'}
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-slate-500">{language === 'tr' ? 'Adres Değişikliği' : 'Address Changed'}</span>
                                <BooleanBadge
                                  value={parsed.addressChanged}
                                  trueLabel={language === 'tr' ? 'Değişti' : 'Changed'}
                                  falseLabel={language === 'tr' ? 'Değişmedi' : 'Unchanged'}
                                  unknownLabel={language === 'tr' ? 'Bilinmiyor' : 'Unknown'}
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-slate-500">{language === 'tr' ? 'Telefon Doğrulama' : 'Phone Verified'}</span>
                                <BooleanBadge
                                  value={parsed.phoneLast4Verified}
                                  trueLabel={language === 'tr' ? `Doğrulandı (${parsed.phoneLast4Value})` : `Verified (${parsed.phoneLast4Value})`}
                                  falseLabel={language === 'tr' ? 'Doğrulanmadı' : 'Not Verified'}
                                  unknownLabel={language === 'tr' ? 'Bilinmiyor' : 'Unknown'}
                                />
                              </div>
                              {parsed.subscriberPresent && (
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-slate-500">{language === 'tr' ? 'Abone Mevcut' : 'Subscriber Present'}</span>
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                    parsed.subscriberPresent.toLowerCase() === 'evet' || parsed.subscriberPresent.toLowerCase() === 'yes'
                                      ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                                  }`}>
                                    <UserCheck className="w-3 h-3" />
                                    {parsed.subscriberPresent}
                                  </span>
                                </div>
                              )}
                              {parsed.eGovApproval && (
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-slate-500">{language === 'tr' ? 'e-Devlet Onay' : 'e-Gov Approval'}</span>
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                    parsed.eGovApproval === 'completed' ? 'bg-emerald-50 text-emerald-700'
                                    : parsed.eGovApproval === 'unknown' ? 'bg-slate-100 text-slate-500'
                                    : 'bg-amber-50 text-amber-700'
                                  }`}>
                                    <Building2 className="w-3 h-3" />
                                    {parsed.eGovApproval === 'completed' ? (language === 'tr' ? 'Tamamlandı' : 'Completed')
                                     : parsed.eGovApproval === 'unknown' ? (language === 'tr' ? 'Bilinmiyor' : 'Unknown')
                                     : parsed.eGovApproval}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Notes & Meta Card */}
                          <div className="bg-white rounded-lg border border-slate-200 p-4">
                            <div className="flex items-center gap-2 mb-3">
                              <FileText className="w-4 h-4 text-teal-600" />
                              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                {language === 'tr' ? 'Notlar ve Bilgiler' : 'Notes & Info'}
                              </h4>
                            </div>
                            {parsed.notes && (
                              <p className="text-sm text-slate-700 leading-relaxed mb-3 p-3 bg-slate-50 rounded-lg">{parsed.notes}</p>
                            )}
                            <div className="space-y-2 text-xs">
                              {parsed.preferredDate && (
                                <div className="flex items-center gap-2">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                  <span className="text-slate-500">{language === 'tr' ? 'Tercih Edilen Tarih:' : 'Preferred Date:'}</span>
                                  <span className="font-medium text-slate-700">{parsed.preferredDate || '-'}</span>
                                </div>
                              )}
                              {parsed.timeWindow && (
                                <div className="flex items-center gap-2">
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                  <span className="text-slate-500">{language === 'tr' ? 'Saat Aralığı:' : 'Time Window:'}</span>
                                  <span className="font-medium text-slate-700">{parsed.timeWindow}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span className="text-slate-500">{language === 'tr' ? 'Tarih:' : 'Date:'}</span>
                                <span className="font-medium text-slate-700">{formatDate(record.created_at)}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Actions Row */}
                        <div className="flex items-center justify-between pt-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); setShowRawJson(showRawJson === record.id ? null : record.id); }}
                            className="text-xs text-slate-500 hover:text-slate-700 font-medium transition-colors flex items-center gap-1"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {showRawJson === record.id
                              ? (language === 'tr' ? 'JSON Gizle' : 'Hide JSON')
                              : (language === 'tr' ? 'Ham JSON Göster' : 'Show Raw JSON')}
                          </button>
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] text-slate-400 font-mono">ID: {record.id.slice(0, 8)}</span>
                            {isAdmin && (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleDelete(record.id); }}
                                className="flex items-center gap-1 text-xs text-red-400 hover:text-red-600 font-medium transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {language === 'tr' ? 'Sil' : 'Delete'}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Raw JSON */}
                        {showRawJson === record.id && (
                          <div className="p-3 bg-slate-900 rounded-lg">
                            <pre className="text-xs text-emerald-400 overflow-x-auto max-h-64 whitespace-pre-wrap break-all font-mono">
                              {JSON.stringify(record.data, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
