import { useState, useEffect } from 'react';
import { Mail, Plus, Search, Filter, Send, Clock, CheckCircle, XCircle, AlertCircle, Eye, Trash2, CreditCard as Edit3, Copy, Users, BarChart3, Calendar, ChevronRight, FileText, Zap, ArrowLeft, X, Settings, Save, Link } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabase } from '../../lib/supabase';
import CampaignEditor from '../../components/EmailMarketing/CampaignEditor';
import CampaignDetail from '../../components/EmailMarketing/CampaignDetail';

interface Campaign {
  id: string;
  tenant_id: string;
  user_id: string;
  name: string;
  subject: string;
  body_html: string;
  body_text: string;
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'failed' | 'cancelled';
  scheduled_at: string | null;
  sent_at: string | null;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  opened_count: number;
  clicked_count: number;
  metadata: Record<string, any>;
  webhook_response: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

type ViewMode = 'list' | 'create' | 'edit' | 'detail';

export function EmailMarketing() {
  const { userProfile, hasPermission } = useAuth();
  const { language } = useLanguage();
  const tr = language === 'tr';
  const canCreate = hasPermission('saforce.email_marketing.create');
  const canDelete = hasPermission('saforce.email_marketing.delete');

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [tenantWebhookUrl, setTenantWebhookUrl] = useState('');
  const [webhookInput, setWebhookInput] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [webhookSaved, setWebhookSaved] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const isSuperAdmin = userProfile?.role === 'superadmin';

  const stats = {
    total: campaigns.length,
    draft: campaigns.filter(c => c.status === 'draft').length,
    sent: campaigns.filter(c => c.status === 'sent').length,
    scheduled: campaigns.filter(c => c.status === 'scheduled').length,
    totalRecipients: campaigns.reduce((sum, c) => sum + c.recipient_count, 0),
    totalSent: campaigns.reduce((sum, c) => sum + c.sent_count, 0),
  };

  useEffect(() => {
    fetchCampaigns();
    fetchTenantWebhook();
  }, [userProfile?.tenant_id]);

  const fetchTenantWebhook = async () => {
    if (!userProfile?.tenant_id) return;
    const { data } = await supabase
      .from('tenants')
      .select('email_webhook_url')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();
    if (data?.email_webhook_url) {
      setTenantWebhookUrl(data.email_webhook_url);
      setWebhookInput(data.email_webhook_url);
    }
  };

  const saveWebhookUrl = async () => {
    if (!userProfile?.tenant_id) return;
    setSavingWebhook(true);
    try {
      const { error } = await supabase
        .from('tenants')
        .update({ email_webhook_url: webhookInput.trim() })
        .eq('id', userProfile.tenant_id);
      if (error) throw error;
      setTenantWebhookUrl(webhookInput.trim());
      setWebhookSaved(true);
      setTimeout(() => setWebhookSaved(false), 3000);
    } catch (err) {
      console.error('Error saving webhook URL:', err);
    } finally {
      setSavingWebhook(false);
    }
  };

  const fetchCampaigns = async () => {
    if (!userProfile?.tenant_id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('email_campaigns')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCampaigns(data || []);
    } catch (err) {
      console.error('Error fetching campaigns:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(tr ? 'Bu kampanyayı silmek istediğinize emin misiniz?' : 'Are you sure you want to delete this campaign?')) return;
    try {
      const { error } = await supabase.from('email_campaigns').delete().eq('id', id);
      if (error) throw error;
      setCampaigns(prev => prev.filter(c => c.id !== id));
      if (selectedCampaign?.id === id) {
        setSelectedCampaign(null);
        setViewMode('list');
      }
    } catch (err) {
      console.error('Error deleting campaign:', err);
    }
  };

  const handleDuplicate = async (campaign: Campaign) => {
    if (!userProfile) return;
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user) return;

      const { data, error } = await supabase.from('email_campaigns').insert({
        tenant_id: userProfile.tenant_id,
        user_id: userData.user.id,
        name: `${campaign.name} (${tr ? 'Kopya' : 'Copy'})`,
        subject: campaign.subject,
        body_html: campaign.body_html,
        body_text: campaign.body_text,
        status: 'draft',
        metadata: campaign.metadata,
      }).select().maybeSingle();

      if (error) throw error;
      if (data) {
        setCampaigns(prev => [data, ...prev]);
      }
    } catch (err) {
      console.error('Error duplicating campaign:', err);
    }
  };

  const handleCampaignSaved = (campaign: Campaign) => {
    setCampaigns(prev => {
      const idx = prev.findIndex(c => c.id === campaign.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = campaign;
        return updated;
      }
      return [campaign, ...prev];
    });
    setViewMode('detail');
    setSelectedCampaign(campaign);
  };

  const filteredCampaigns = campaigns.filter(c => {
    const matchesSearch = !searchTerm ||
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.subject.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusConfig = (status: string) => {
    const map: Record<string, { icon: any; color: string; bg: string; label: string }> = {
      draft: { icon: Edit3, color: 'text-slate-600', bg: 'bg-slate-100', label: tr ? 'Taslak' : 'Draft' },
      scheduled: { icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50', label: tr ? 'Zamanlanmış' : 'Scheduled' },
      sending: { icon: Zap, color: 'text-blue-600', bg: 'bg-blue-50', label: tr ? 'Gönderiliyor' : 'Sending' },
      sent: { icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50', label: tr ? 'Gönderildi' : 'Sent' },
      failed: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50', label: tr ? 'Başarısız' : 'Failed' },
      cancelled: { icon: XCircle, color: 'text-slate-500', bg: 'bg-slate-50', label: tr ? 'İptal' : 'Cancelled' },
    };
    return map[status] || map.draft;
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString(tr ? 'tr-TR' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  if (viewMode === 'create' || viewMode === 'edit') {
    return (
      <CampaignEditor
        campaign={viewMode === 'edit' ? selectedCampaign : null}
        onSave={handleCampaignSaved}
        onCancel={() => {
          setViewMode(selectedCampaign ? 'detail' : 'list');
        }}
        language={language}
        tenantWebhookUrl={tenantWebhookUrl}
      />
    );
  }

  if (viewMode === 'detail' && selectedCampaign) {
    return (
      <CampaignDetail
        campaign={selectedCampaign}
        onBack={() => { setViewMode('list'); setSelectedCampaign(null); }}
        onEdit={() => setViewMode('edit')}
        onDelete={() => handleDelete(selectedCampaign.id)}
        onRefresh={fetchCampaigns}
        language={language}
        tenantWebhookUrl={tenantWebhookUrl}
      />
    );
  }

  return (
    <div>
      <div className="max-w-7xl mx-auto p-6 space-y-6">

        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg">
                <Mail className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {tr ? 'E-Posta Pazarlama' : 'Email Marketing'}
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  {tr ? 'Kampanyalarınızı oluşturun, yönetin ve gönderin' : 'Create, manage and send your campaigns'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isSuperAdmin && (
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-medium transition-all ${
                    showSettings
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  {tr ? 'Ayarlar' : 'Settings'}
                </button>
              )}
              {canCreate && (
                <button
                  onClick={() => { setSelectedCampaign(null); setViewMode('create'); }}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-sm font-semibold hover:from-emerald-700 hover:to-teal-700 transition-all shadow-md hover:shadow-lg"
                >
                  <Plus className="w-4 h-4" />
                  {tr ? 'Yeni Kampanya' : 'New Campaign'}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            icon={Mail}
            label={tr ? 'Toplam Kampanya' : 'Total Campaigns'}
            value={stats.total}
            color="blue"
          />
          <StatCard
            icon={Edit3}
            label={tr ? 'Taslak' : 'Drafts'}
            value={stats.draft}
            color="slate"
          />
          <StatCard
            icon={Send}
            label={tr ? 'Gönderilen' : 'Sent'}
            value={stats.sent}
            color="emerald"
          />
          <StatCard
            icon={Users}
            label={tr ? 'Toplam Alıcı' : 'Total Recipients'}
            value={stats.totalRecipients}
            color="teal"
          />
        </div>

        {showSettings && isSuperAdmin && (
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="p-2.5 bg-slate-100 rounded-xl">
                <Settings className="w-5 h-5 text-slate-600" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {tr ? 'E-Posta Pazarlama Ayarları' : 'Email Marketing Settings'}
                </h2>
                <p className="text-sm text-slate-500">
                  {tr ? 'Webhook entegrasyon ayarlarını yapılandırın' : 'Configure webhook integration settings'}
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-slate-700">
                {tr ? 'Webhook URL (n8n)' : 'Webhook URL (n8n)'}
              </label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="url"
                    value={webhookInput}
                    onChange={e => setWebhookInput(e.target.value)}
                    placeholder="https://your-n8n-instance.com/webhook/..."
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                </div>
                <button
                  onClick={saveWebhookUrl}
                  disabled={savingWebhook || webhookInput.trim() === tenantWebhookUrl}
                  className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50 flex-shrink-0"
                >
                  {webhookSaved ? (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      {tr ? 'Kaydedildi' : 'Saved'}
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      {savingWebhook ? (tr ? 'Kaydediliyor...' : 'Saving...') : (tr ? 'Kaydet' : 'Save')}
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-400">
                {tr
                  ? 'Bu URL tüm kampanyalar icin kullanilacaktir. Kampanya gonderildiginde alici listesi ve icerik bu adrese POST edilir.'
                  : 'This URL will be used for all campaigns. Recipients and content will be POSTed to this address when a campaign is sent.'}
              </p>
              {tenantWebhookUrl && (
                <div className="flex items-center gap-2 mt-2 p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <p className="text-sm text-emerald-700 font-medium">
                    {tr ? 'Webhook aktif ve yapilandirilmis' : 'Webhook is active and configured'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-lg border border-slate-200">
          <div className="p-5 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder={tr ? 'Kampanya ara...' : 'Search campaigns...'}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>
              <div className="relative">
                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="pl-10 pr-8 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white appearance-none min-w-[160px]"
                >
                  <option value="all">{tr ? 'Tüm Durumlar' : 'All Status'}</option>
                  <option value="draft">{tr ? 'Taslak' : 'Draft'}</option>
                  <option value="scheduled">{tr ? 'Zamanlanmış' : 'Scheduled'}</option>
                  <option value="sending">{tr ? 'Gönderiliyor' : 'Sending'}</option>
                  <option value="sent">{tr ? 'Gönderildi' : 'Sent'}</option>
                  <option value="failed">{tr ? 'Başarısız' : 'Failed'}</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-600" />
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="text-center py-16 px-6">
              <Mail className="w-14 h-14 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-700 mb-1">
                {campaigns.length === 0
                  ? (tr ? 'Henüz kampanya yok' : 'No campaigns yet')
                  : (tr ? 'Sonuç bulunamadı' : 'No results found')}
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                {campaigns.length === 0
                  ? (tr ? 'İlk e-posta kampanyanızı oluşturun' : 'Create your first email campaign')
                  : (tr ? 'Farklı filtreler deneyin' : 'Try different filters')}
              </p>
              {campaigns.length === 0 && (
                <button
                  onClick={() => setViewMode('create')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  {tr ? 'Kampanya Oluştur' : 'Create Campaign'}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredCampaigns.map(campaign => {
                const sc = getStatusConfig(campaign.status);
                const StatusIcon = sc.icon;
                return (
                  <div
                    key={campaign.id}
                    className="flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors cursor-pointer group"
                    onClick={() => { setSelectedCampaign(campaign); setViewMode('detail'); }}
                  >
                    <div className={`w-10 h-10 rounded-xl ${sc.bg} flex items-center justify-center flex-shrink-0`}>
                      <StatusIcon className={`w-5 h-5 ${sc.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <h3 className="font-semibold text-slate-900 truncate">{campaign.name}</h3>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${sc.bg} ${sc.color}`}>
                          {sc.label}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500 truncate">
                        {campaign.subject || (tr ? 'Konu belirtilmemiş' : 'No subject')}
                      </p>
                    </div>
                    <div className="hidden md:flex items-center gap-6 text-sm text-slate-500 flex-shrink-0">
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        <span>{campaign.recipient_count}</span>
                      </div>
                      {campaign.sent_count > 0 && (
                        <div className="flex items-center gap-1.5 text-emerald-600">
                          <Send className="w-3.5 h-3.5" />
                          <span>{campaign.sent_count}</span>
                        </div>
                      )}
                      <span className="text-xs">
                        {formatDate(campaign.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={e => { e.stopPropagation(); handleDuplicate(campaign); }}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                        title={tr ? 'Kopyala' : 'Duplicate'}
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); handleDelete(campaign.id); }}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600"
                        title={tr ? 'Sil' : 'Delete'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <ChevronRight className="w-4 h-4 text-slate-300 ml-1" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: number; color: string }) {
  const colorMap: Record<string, { bg: string; iconColor: string }> = {
    blue: { bg: 'bg-blue-50', iconColor: 'text-blue-500' },
    slate: { bg: 'bg-slate-50', iconColor: 'text-slate-500' },
    emerald: { bg: 'bg-emerald-50', iconColor: 'text-emerald-500' },
    teal: { bg: 'bg-teal-50', iconColor: 'text-teal-500' },
  };
  const c = colorMap[color] || colorMap.blue;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition-shadow">
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-lg ${c.bg} flex items-center justify-center`}>
          <Icon className={`w-4.5 h-4.5 ${c.iconColor}`} />
        </div>
        <div>
          <p className="text-xs text-slate-500 font-medium">{label}</p>
          <p className="text-xl font-bold text-slate-900">{value}</p>
        </div>
      </div>
    </div>
  );
}

export default EmailMarketing;
