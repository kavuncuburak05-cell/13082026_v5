import { useState, useEffect } from 'react';
import { ArrowLeft, CreditCard as Edit3, Trash2, Send, Clock, CheckCircle, XCircle, AlertCircle, Users, Mail, Eye, BarChart3, RefreshCw, Copy, Zap, Calendar, ExternalLink } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface Campaign {
  id: string;
  tenant_id: string;
  user_id: string;
  name: string;
  subject: string;
  body_html: string;
  body_text: string;
  status: string;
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

interface Recipient {
  id: string;
  email: string;
  name: string;
  status: string;
  sent_at: string | null;
  opened_at: string | null;
  error_message: string | null;
}

interface Props {
  campaign: Campaign;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRefresh: () => void;
  language: string;
  tenantWebhookUrl?: string;
}

export default function CampaignDetail({ campaign, onBack, onEdit, onDelete, onRefresh, language, tenantWebhookUrl = '' }: Props) {
  const { userProfile } = useAuth();
  const tr = language === 'tr';
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [loadingRecipients, setLoadingRecipients] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'recipients' | 'content'>('overview');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    loadRecipients();
  }, [campaign.id]);

  const loadRecipients = async () => {
    setLoadingRecipients(true);
    const { data } = await supabase
      .from('email_recipients')
      .select('id, email, name, status, sent_at, opened_at, error_message')
      .eq('campaign_id', campaign.id)
      .order('created_at', { ascending: true })
      .limit(200);
    setRecipients(data || []);
    setLoadingRecipients(false);
  };

  const handleSendNow = async () => {
    if (!tenantWebhookUrl) return;
    if (!confirm(tr ? 'Kampanyayı şimdi göndermek istiyor musunuz?' : 'Do you want to send this campaign now?')) return;

    setSending(true);
    try {
      const payload = {
        campaign_id: campaign.id,
        campaign_name: campaign.name,
        subject: campaign.subject,
        body_html: campaign.body_html,
        body_text: campaign.body_text,
        sender_name: campaign.metadata?.sender_name || '',
        reply_to: campaign.metadata?.reply_to || '',
        recipients: recipients.map(r => ({ email: r.email, name: r.name })),
        recipient_count: recipients.length,
        tenant_id: campaign.tenant_id,
        sent_at: new Date().toISOString(),
      };

      const res = await fetch(tenantWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const responseData = await res.json().catch(() => ({ status: res.status }));

      await supabase.from('email_campaigns').update({
        status: res.ok ? 'sending' : 'failed',
        sent_at: new Date().toISOString(),
        webhook_response: responseData,
      }).eq('id', campaign.id);

      onRefresh();
    } catch (err) {
      console.error('Error sending campaign:', err);
      await supabase.from('email_campaigns').update({
        status: 'failed',
        webhook_response: { error: String(err) },
      }).eq('id', campaign.id);
    } finally {
      setSending(false);
    }
  };

  const getStatusConfig = (status: string) => {
    const map: Record<string, { icon: any; color: string; bg: string; label: string }> = {
      draft: { icon: Edit3, color: 'text-slate-600', bg: 'bg-slate-100', label: tr ? 'Taslak' : 'Draft' },
      scheduled: { icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100', label: tr ? 'Zamanlanmış' : 'Scheduled' },
      sending: { icon: Zap, color: 'text-blue-600', bg: 'bg-blue-100', label: tr ? 'Gönderiliyor' : 'Sending' },
      sent: { icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-100', label: tr ? 'Gönderildi' : 'Sent' },
      failed: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-100', label: tr ? 'Başarısız' : 'Failed' },
      cancelled: { icon: XCircle, color: 'text-slate-500', bg: 'bg-slate-100', label: tr ? 'İptal' : 'Cancelled' },
    };
    return map[status] || map.draft;
  };

  const getRecipientStatusConfig = (status: string) => {
    const map: Record<string, { color: string; bg: string; label: string }> = {
      pending: { color: 'text-slate-600', bg: 'bg-slate-100', label: tr ? 'Bekliyor' : 'Pending' },
      sent: { color: 'text-blue-600', bg: 'bg-blue-50', label: tr ? 'Gönderildi' : 'Sent' },
      opened: { color: 'text-emerald-600', bg: 'bg-emerald-50', label: tr ? 'Açıldı' : 'Opened' },
      clicked: { color: 'text-teal-600', bg: 'bg-teal-50', label: tr ? 'Tıklandı' : 'Clicked' },
      failed: { color: 'text-red-600', bg: 'bg-red-50', label: tr ? 'Başarısız' : 'Failed' },
      bounced: { color: 'text-orange-600', bg: 'bg-orange-50', label: tr ? 'Geri Döndü' : 'Bounced' },
      unsubscribed: { color: 'text-slate-500', bg: 'bg-slate-50', label: tr ? 'Abonelikten Çıktı' : 'Unsubscribed' },
    };
    return map[status] || map.pending;
  };

  const formatDate = (d: string | null) => {
    if (!d) return '-';
    return new Date(d).toLocaleDateString(tr ? 'tr-TR' : 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  const sc = getStatusConfig(campaign.status);
  const StatusIcon = sc.icon;
  const isDraft = campaign.status === 'draft';
  const hasWebhook = !!tenantWebhookUrl;

  const sentPct = campaign.recipient_count > 0 ? Math.round((campaign.sent_count / campaign.recipient_count) * 100) : 0;
  const openPct = campaign.sent_count > 0 ? Math.round((campaign.opened_count / campaign.sent_count) * 100) : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/30 to-slate-50">
      <div className="max-w-5xl mx-auto p-6 space-y-6">

        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-2 hover:bg-white rounded-xl transition-colors">
              <ArrowLeft className="w-5 h-5 text-slate-600" />
            </button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-900">{campaign.name}</h1>
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${sc.bg} ${sc.color}`}>
                  <StatusIcon className="w-3 h-3" />
                  {sc.label}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-0.5">{campaign.subject || (tr ? 'Konu belirtilmemiş' : 'No subject')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isDraft && (
              <>
                <button
                  onClick={onEdit}
                  className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-sm font-medium hover:bg-white transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                  {tr ? 'Düzenle' : 'Edit'}
                </button>
                {hasWebhook && recipients.length > 0 && (
                  <button
                    onClick={handleSendNow}
                    disabled={sending}
                    className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-sm font-semibold hover:from-emerald-700 hover:to-teal-700 transition-all shadow-md disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    {sending ? (tr ? 'Gönderiliyor...' : 'Sending...') : (tr ? 'Şimdi Gönder' : 'Send Now')}
                  </button>
                )}
              </>
            )}
            <button
              onClick={onDelete}
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard
            icon={Users}
            label={tr ? 'Alıcılar' : 'Recipients'}
            value={campaign.recipient_count}
            color="blue"
          />
          <MetricCard
            icon={Send}
            label={tr ? 'Gönderilen' : 'Sent'}
            value={campaign.sent_count}
            suffix={sentPct > 0 ? `${sentPct}%` : undefined}
            color="emerald"
          />
          <MetricCard
            icon={Eye}
            label={tr ? 'Açılan' : 'Opened'}
            value={campaign.opened_count}
            suffix={openPct > 0 ? `${openPct}%` : undefined}
            color="teal"
          />
          <MetricCard
            icon={XCircle}
            label={tr ? 'Başarısız' : 'Failed'}
            value={campaign.failed_count}
            color="red"
          />
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="flex border-b border-slate-200">
            {[
              { id: 'overview' as const, label: tr ? 'Genel' : 'Overview', icon: BarChart3 },
              { id: 'recipients' as const, label: tr ? 'Alıcılar' : 'Recipients', icon: Users },
              { id: 'content' as const, label: tr ? 'İçerik' : 'Content', icon: Mail },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-5 py-3.5 text-sm font-medium transition-colors relative ${
                  activeTab === tab.id ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
                {activeTab === tab.id && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600" />}
              </button>
            ))}
          </div>

          <div className="p-6">
            {activeTab === 'overview' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InfoRow label={tr ? 'Kampanya Adı' : 'Campaign Name'} value={campaign.name} />
                  <InfoRow label={tr ? 'E-Posta Konusu' : 'Email Subject'} value={campaign.subject} />
                  <InfoRow label={tr ? 'Gönderen' : 'Sender'} value={campaign.metadata?.sender_name || '-'} />
                  <InfoRow label={tr ? 'Yanıt Adresi' : 'Reply-To'} value={campaign.metadata?.reply_to || '-'} />
                  <InfoRow label={tr ? 'Oluşturulma' : 'Created'} value={formatDate(campaign.created_at)} />
                  <InfoRow label={tr ? 'Gönderilme' : 'Sent'} value={formatDate(campaign.sent_at)} />
                </div>

                {campaign.webhook_response && (
                  <div className="bg-slate-50 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500 mb-2">
                      {tr ? 'Webhook Yanıtı' : 'Webhook Response'}
                    </p>
                    <pre className="text-xs text-slate-600 overflow-x-auto whitespace-pre-wrap">
                      {JSON.stringify(campaign.webhook_response, null, 2)}
                    </pre>
                  </div>
                )}

                {campaign.status === 'sending' && (
                  <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                    <div className="animate-spin">
                      <RefreshCw className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-blue-800">
                        {tr ? 'Kampanya gönderiliyor...' : 'Campaign is being sent...'}
                      </p>
                      <p className="text-xs text-blue-600 mt-0.5">
                        {tr ? 'Durum güncellemelerini webhook üzerinden alacaksınız' : 'Status updates will come through webhook'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'recipients' && (
              <div>
                {loadingRecipients ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
                  </div>
                ) : recipients.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p className="text-sm">{tr ? 'Alıcı bulunamadı' : 'No recipients found'}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Ad' : 'Name'}</th>
                          <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'E-Posta' : 'Email'}</th>
                          <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Durum' : 'Status'}</th>
                          <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Gönderim' : 'Sent'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recipients.map(r => {
                          const rsc = getRecipientStatusConfig(r.status);
                          return (
                            <tr key={r.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 text-slate-700">{r.name || '-'}</td>
                              <td className="px-4 py-2.5 text-slate-700 font-mono text-xs">{r.email}</td>
                              <td className="px-4 py-2.5">
                                <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${rsc.bg} ${rsc.color}`}>
                                  {rsc.label}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-500">{formatDate(r.sent_at)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'content' && (
              <div className="space-y-4">
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500 mb-1">{tr ? 'Konu' : 'Subject'}</p>
                  <p className="text-sm font-semibold text-slate-800">{campaign.subject}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">{tr ? 'İçerik Önizleme' : 'Content Preview'}</p>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex items-center gap-2">
                      <div className="flex gap-1.5">
                        <div className="w-3 h-3 rounded-full bg-red-400" />
                        <div className="w-3 h-3 rounded-full bg-amber-400" />
                        <div className="w-3 h-3 rounded-full bg-emerald-400" />
                      </div>
                      <span className="text-xs text-slate-500 ml-2">{tr ? 'E-Posta Önizleme' : 'Email Preview'}</span>
                    </div>
                    <div
                      className="p-6 bg-white prose prose-sm max-w-none min-h-[200px]"
                      dangerouslySetInnerHTML={{ __html: campaign.body_html || `<p style="color:#94a3b8">${tr ? 'İçerik yok' : 'No content'}</p>` }}
                    />
                  </div>
                </div>
                {campaign.body_text && (
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-2">{tr ? 'Düz Metin' : 'Plain Text'}</p>
                    <pre className="bg-slate-50 rounded-xl p-4 text-xs text-slate-600 whitespace-pre-wrap">
                      {campaign.body_text}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, suffix, color }: {
  icon: any; label: string; value: number; suffix?: string; color: string;
}) {
  const colorMap: Record<string, { bg: string; ic: string }> = {
    blue: { bg: 'bg-blue-50', ic: 'text-blue-500' },
    emerald: { bg: 'bg-emerald-50', ic: 'text-emerald-500' },
    teal: { bg: 'bg-teal-50', ic: 'text-teal-500' },
    red: { bg: 'bg-red-50', ic: 'text-red-500' },
  };
  const c = colorMap[color] || colorMap.blue;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-lg ${c.bg} flex items-center justify-center`}>
          <Icon className={`w-4.5 h-4.5 ${c.ic}`} />
        </div>
        <div>
          <p className="text-xs text-slate-500">{label}</p>
          <div className="flex items-baseline gap-1.5">
            <p className="text-xl font-bold text-slate-900">{value}</p>
            {suffix && <span className="text-xs font-medium text-slate-400">{suffix}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 rounded-lg p-3">
      <p className="text-xs font-medium text-slate-500 mb-0.5">{label}</p>
      <p className="text-sm font-medium text-slate-800">{value || '-'}</p>
    </div>
  );
}
