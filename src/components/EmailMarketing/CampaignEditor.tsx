import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft, Save, Send, Plus, Trash2, Upload, Users, Mail, FileText,
  Bold, Italic, Underline, Link, Image, AlignLeft, AlignCenter, AlignRight,
  List, Type, Clock, X, Check, AlertCircle, Database, Search, CheckSquare, Square, Filter, Sparkles
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import AIEmailAssistant from './AIEmailAssistant';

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
  email: string;
  name: string;
}

interface Props {
  campaign: Campaign | null;
  onSave: (campaign: Campaign) => void;
  onCancel: () => void;
  language: string;
  tenantWebhookUrl?: string;
}

export default function CampaignEditor({ campaign, onSave, onCancel, language, tenantWebhookUrl = '' }: Props) {
  const { userProfile } = useAuth();
  const tr = language === 'tr';

  const [activeStep, setActiveStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(campaign?.name || '');
  const [subject, setSubject] = useState(campaign?.subject || '');
  const [bodyHtml, setBodyHtml] = useState(campaign?.body_html || '');
  const [senderName, setSenderName] = useState(campaign?.metadata?.sender_name || '');
  const [replyTo, setReplyTo] = useState(campaign?.metadata?.reply_to || '');
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [bulkEmails, setBulkEmails] = useState('');
  const [showBulkInput, setShowBulkInput] = useState(false);
  const [existingRecipientCount, setExistingRecipientCount] = useState(0);

  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [showCustomerImport, setShowCustomerImport] = useState(false);
  const [customers, setCustomers] = useState<{ id: string; name: string; email: string; company: string; status: string; tags: string[] }[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState('all');
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<Set<string>>(new Set());

  const webhookUrl = tenantWebhookUrl;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertAtCursor = (before: string, after = '') => {
    const ta = textareaRef.current;
    if (!ta) {
      setBodyHtml(prev => prev + before + after);
      return;
    }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const text = ta.value;
    const selected = text.substring(start, end);
    const replacement = before + selected + after;
    const newValue = text.substring(0, start) + replacement + text.substring(end);
    setBodyHtml(newValue);
    requestAnimationFrame(() => {
      ta.focus();
      const cursorPos = selected ? start + replacement.length : start + before.length;
      ta.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const steps = [
    { label: tr ? 'Kampanya Bilgileri' : 'Campaign Info', icon: FileText },
    { label: tr ? 'İçerik Oluştur' : 'Create Content', icon: Mail },
    { label: tr ? 'Alıcılar' : 'Recipients', icon: Users },
    { label: tr ? 'Gözden Geçir' : 'Review', icon: Check },
  ];

  useEffect(() => {
    if (campaign?.id) {
      loadExistingRecipients();
    }
  }, [campaign?.id]);

  const loadExistingRecipients = async () => {
    if (!campaign?.id) return;
    const { count } = await supabase
      .from('email_recipients')
      .select('*', { count: 'exact', head: true })
      .eq('campaign_id', campaign.id);
    setExistingRecipientCount(count || 0);

    const { data } = await supabase
      .from('email_recipients')
      .select('email, name')
      .eq('campaign_id', campaign.id)
      .limit(500);
    if (data) setRecipients(data);
  };

  const addRecipient = () => {
    const email = newEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) return;
    if (recipients.some(r => r.email === email)) return;
    setRecipients(prev => [...prev, { email, name: newName.trim() }]);
    setNewEmail('');
    setNewName('');
  };

  const removeRecipient = (email: string) => {
    setRecipients(prev => prev.filter(r => r.email !== email));
  };

  const handleBulkAdd = () => {
    const lines = bulkEmails.split(/[\n,;]+/).map(l => l.trim()).filter(Boolean);
    const newRecipients: Recipient[] = [];
    for (const line of lines) {
      const emailMatch = line.match(/([^\s<]+@[^\s>]+)/);
      if (emailMatch) {
        const email = emailMatch[1].toLowerCase();
        if (!recipients.some(r => r.email === email) && !newRecipients.some(r => r.email === email)) {
          const nameMatch = line.match(/^([^<@]+)/);
          const name = nameMatch ? nameMatch[1].replace(/[<>"]/g, '').trim() : '';
          newRecipients.push({ email, name: name === email ? '' : name });
        }
      }
    }
    setRecipients(prev => [...prev, ...newRecipients]);
    setBulkEmails('');
    setShowBulkInput(false);
  };

  const openCustomerImport = async () => {
    setShowCustomerImport(true);
    setSelectedCustomerIds(new Set());
    setCustomerSearch('');
    setCustomerStatusFilter('all');
    if (customers.length === 0) {
      await loadCustomers();
    }
  };

  const loadCustomers = async () => {
    if (!userProfile?.tenant_id) return;
    setLoadingCustomers(true);
    try {
      const { data } = await supabase
        .from('saforce_customers')
        .select('id, name, email, company, status, tags')
        .eq('tenant_id', userProfile.tenant_id)
        .not('email', 'is', null)
        .neq('email', '')
        .order('name');
      setCustomers(data || []);
    } catch (err) {
      console.error('Error loading customers:', err);
    } finally {
      setLoadingCustomers(false);
    }
  };

  const toggleCustomer = (id: string) => {
    setSelectedCustomerIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllFiltered = () => {
    const filtered = filteredCustomers;
    const allSelected = filtered.every(c => selectedCustomerIds.has(c.id));
    setSelectedCustomerIds(prev => {
      const next = new Set(prev);
      if (allSelected) {
        filtered.forEach(c => next.delete(c.id));
      } else {
        filtered.forEach(c => next.add(c.id));
      }
      return next;
    });
  };

  const importSelectedCustomers = () => {
    const selected = customers.filter(c => selectedCustomerIds.has(c.id));
    const newRecipients: Recipient[] = [];
    for (const c of selected) {
      const email = c.email.trim().toLowerCase();
      if (email && !recipients.some(r => r.email === email) && !newRecipients.some(r => r.email === email)) {
        newRecipients.push({ email, name: c.name || '' });
      }
    }
    setRecipients(prev => [...prev, ...newRecipients]);
    setShowCustomerImport(false);
    setSelectedCustomerIds(new Set());
  };

  const customerStatuses = [...new Set(customers.map(c => c.status).filter(Boolean))];

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = !customerSearch ||
      c.name?.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.email?.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.company?.toLowerCase().includes(customerSearch.toLowerCase());
    const matchesStatus = customerStatusFilter === 'all' || c.status === customerStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleSave = async (sendNow = false) => {
    if (!userProfile?.tenant_id || !name.trim()) return;
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user) return;

      const campaignData = {
        tenant_id: userProfile.tenant_id,
        user_id: userData.user.id,
        name: name.trim(),
        subject: subject.trim(),
        body_html: bodyHtml,
        body_text: bodyHtml.replace(/<[^>]+>/g, ''),
        status: sendNow ? 'scheduled' : 'draft',
        scheduled_at: sendNow ? new Date().toISOString() : null,
        recipient_count: recipients.length,
        metadata: {
          sender_name: senderName.trim(),
          reply_to: replyTo.trim(),
        },
      };

      let savedCampaign: Campaign;

      if (campaign?.id) {
        const { data, error } = await supabase
          .from('email_campaigns')
          .update(campaignData)
          .eq('id', campaign.id)
          .select()
          .maybeSingle();
        if (error) throw error;
        savedCampaign = data!;
      } else {
        const { data, error } = await supabase
          .from('email_campaigns')
          .insert(campaignData)
          .select()
          .maybeSingle();
        if (error) throw error;
        savedCampaign = data!;
      }

      if (recipients.length > 0) {
        if (campaign?.id) {
          await supabase.from('email_recipients').delete().eq('campaign_id', campaign.id);
        }
        const recipientRows = recipients.map(r => ({
          campaign_id: savedCampaign.id,
          tenant_id: userProfile.tenant_id,
          email: r.email,
          name: r.name,
        }));
        const batchSize = 500;
        for (let i = 0; i < recipientRows.length; i += batchSize) {
          const batch = recipientRows.slice(i, i + batchSize);
          await supabase.from('email_recipients').insert(batch);
        }
      }

      if (sendNow && webhookUrl) {
        try {
          const webhookPayload = {
            campaign_id: savedCampaign.id,
            campaign_name: savedCampaign.name,
            subject: savedCampaign.subject,
            body_html: savedCampaign.body_html,
            body_text: savedCampaign.body_text,
            sender_name: senderName.trim(),
            reply_to: replyTo.trim(),
            recipients: recipients.map(r => ({ email: r.email, name: r.name })),
            recipient_count: recipients.length,
            tenant_id: userProfile.tenant_id,
            sent_at: new Date().toISOString(),
          };

          const res = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(webhookPayload),
          });

          const responseData = await res.json().catch(() => ({ status: res.status }));

          await supabase.from('email_campaigns').update({
            status: res.ok ? 'sending' : 'failed',
            sent_at: new Date().toISOString(),
            webhook_response: responseData,
          }).eq('id', savedCampaign.id);

          savedCampaign.status = res.ok ? 'sending' : 'failed';
          savedCampaign.webhook_response = responseData;
        } catch (webhookErr) {
          await supabase.from('email_campaigns').update({
            status: 'failed',
            webhook_response: { error: String(webhookErr) },
          }).eq('id', savedCampaign.id);
          savedCampaign.status = 'failed';
        }
      }

      onSave(savedCampaign);
    } catch (err) {
      console.error('Error saving campaign:', err);
    } finally {
      setSaving(false);
    }
  };

  const canProceed = (step: number) => {
    if (step === 0) return name.trim().length > 0;
    if (step === 1) return subject.trim().length > 0 && bodyHtml.trim().length > 0;
    if (step === 2) return recipients.length > 0;
    return true;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/30 to-slate-50">
      <div className={`mx-auto p-6 space-y-6 transition-all duration-300 ${showAiAssistant && activeStep === 1 ? 'max-w-7xl' : 'max-w-4xl'}`}>

        <div className="flex items-center gap-3">
          <button onClick={onCancel} className="p-2 hover:bg-white rounded-xl transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <h1 className="text-xl font-bold text-slate-900">
            {campaign ? (tr ? 'Kampanyayı Düzenle' : 'Edit Campaign') : (tr ? 'Yeni Kampanya' : 'New Campaign')}
          </h1>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            {steps.map((step, idx) => {
              const StepIcon = step.icon;
              const isActive = idx === activeStep;
              const isDone = idx < activeStep;
              return (
                <button
                  key={idx}
                  onClick={() => { if (idx <= activeStep || canProceed(activeStep)) setActiveStep(idx); }}
                  className="flex items-center gap-2 flex-1 group"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                    isActive ? 'bg-emerald-600 text-white shadow-md' :
                    isDone ? 'bg-emerald-100 text-emerald-700' :
                    'bg-slate-100 text-slate-400'
                  }`}>
                    {isDone ? <Check className="w-4 h-4" /> : <StepIcon className="w-4 h-4" />}
                  </div>
                  <span className={`text-sm font-medium hidden sm:block ${
                    isActive ? 'text-emerald-700' : isDone ? 'text-slate-700' : 'text-slate-400'
                  }`}>
                    {step.label}
                  </span>
                  {idx < steps.length - 1 && (
                    <div className={`flex-1 h-px mx-2 ${isDone ? 'bg-emerald-300' : 'bg-slate-200'}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
          {activeStep === 0 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {tr ? 'Kampanya Adı' : 'Campaign Name'} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder={tr ? 'Örn: Mayıs Bülteni' : 'E.g. May Newsletter'}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {tr ? 'Gönderen Adı' : 'Sender Name'}
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={e => setSenderName(e.target.value)}
                    placeholder={tr ? 'Şirket adınız' : 'Your company name'}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {tr ? 'Yanıt Adresi' : 'Reply-To'}
                  </label>
                  <input
                    type="email"
                    value={replyTo}
                    onChange={e => setReplyTo(e.target.value)}
                    placeholder="info@sirketiniz.com"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>
          )}

          {activeStep === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-slate-700">
                  {tr ? 'İçerik Oluştur' : 'Create Content'}
                </label>
                <button
                  onClick={() => setShowAiAssistant(!showAiAssistant)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    showAiAssistant
                      ? 'bg-slate-800 text-emerald-400 shadow-lg'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md hover:shadow-lg hover:from-emerald-600 hover:to-teal-700'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  {showAiAssistant
                    ? (tr ? 'AI Asistanı Kapat' : 'Close AI Assistant')
                    : (tr ? 'AI Asistan' : 'AI Assistant')}
                </button>
              </div>
            </div>
          )}

          {activeStep === 1 && (
            <div className={`grid gap-5 ${showAiAssistant ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {tr ? 'E-Posta Konusu' : 'Email Subject'} *
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder={tr ? 'Dikkat çekici bir konu satırı yazın' : 'Write an attention-grabbing subject line'}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {tr ? 'E-Posta İçeriği (HTML)' : 'Email Content (HTML)'}
                  </label>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="flex items-center gap-0.5 px-3 py-2 bg-slate-50 border-b border-slate-200 flex-wrap">
                      {[
                        { icon: Bold, tag: 'b' },
                        { icon: Italic, tag: 'i' },
                        { icon: Underline, tag: 'u' },
                      ].map(({ icon: Icon, tag }) => (
                        <button
                          key={tag}
                          type="button"
                          onMouseDown={e => e.preventDefault()}
                          onClick={() => insertAtCursor(`<${tag}>`, `</${tag}>`)}
                          className="p-1.5 rounded hover:bg-slate-200 text-slate-600 transition-colors"
                          title={tag === 'b' ? (tr ? 'Kalın' : 'Bold') : tag === 'i' ? (tr ? 'İtalik' : 'Italic') : (tr ? 'Altı Çizili' : 'Underline')}
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      ))}
                      <div className="w-px h-5 bg-slate-200 mx-1" />
                      <button
                        type="button"
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => insertAtCursor('<a href="', '">link</a>')}
                        className="p-1.5 rounded hover:bg-slate-200 text-slate-600 transition-colors"
                        title={tr ? 'Bağlantı' : 'Link'}
                      >
                        <Link className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => insertAtCursor('<img src="', '" alt="" />')}
                        className="p-1.5 rounded hover:bg-slate-200 text-slate-600 transition-colors"
                        title={tr ? 'Görsel' : 'Image'}
                      >
                        <Image className="w-4 h-4" />
                      </button>
                      <div className="w-px h-5 bg-slate-200 mx-1" />
                      <button
                        type="button"
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => insertAtCursor('<h2>', '</h2>')}
                        className="p-1.5 rounded hover:bg-slate-200 text-slate-600 transition-colors"
                        title={tr ? 'Başlık' : 'Heading'}
                      >
                        <Type className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => insertAtCursor('<ul>\n  <li>', '</li>\n</ul>')}
                        className="p-1.5 rounded hover:bg-slate-200 text-slate-600 transition-colors"
                        title={tr ? 'Liste' : 'List'}
                      >
                        <List className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      ref={textareaRef}
                      value={bodyHtml}
                      onChange={e => setBodyHtml(e.target.value)}
                      rows={showAiAssistant ? 18 : 14}
                      placeholder={tr
                        ? '<h2>Merhaba {{name}},</h2>\n<p>İçeriğinizi buraya yazın...</p>'
                        : '<h2>Hello {{name}},</h2>\n<p>Write your content here...</p>'}
                      className="w-full px-4 py-3 text-sm font-mono focus:outline-none resize-none"
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5">
                    {tr
                      ? 'Kişiselleştirme için {{name}}, {{email}} gibi değişkenler kullanabilirsiniz'
                      : 'Use variables like {{name}}, {{email}} for personalization'}
                  </p>
                </div>
                {bodyHtml.trim() && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      {tr ? 'Önizleme' : 'Preview'}
                    </label>
                    <div
                      className="border border-slate-200 rounded-xl p-5 bg-white text-sm prose prose-sm max-w-none"
                      dangerouslySetInnerHTML={{ __html: bodyHtml }}
                    />
                  </div>
                )}
              </div>

              {showAiAssistant && (
                <div className="lg:sticky lg:top-6 lg:self-start">
                  <AIEmailAssistant
                    language={language}
                    onInsertHtml={(html) => setBodyHtml(html)}
                    onInsertSubject={(s) => setSubject(s)}
                    currentHtml={bodyHtml}
                    currentSubject={subject}
                  />
                </div>
              )}
            </div>
          )}

          {activeStep === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">
                  {tr ? `Alıcılar (${recipients.length})` : `Recipients (${recipients.length})`}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={openCustomerImport}
                    className="text-sm text-teal-600 hover:text-teal-700 font-medium flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 rounded-lg hover:bg-teal-100 transition-colors"
                  >
                    <Database className="w-4 h-4" />
                    {tr ? 'Müşterilerden Aktar' : 'Import from Customers'}
                  </button>
                  <button
                    onClick={() => setShowBulkInput(!showBulkInput)}
                    className="text-sm text-emerald-600 hover:text-emerald-700 font-medium flex items-center gap-1"
                  >
                    <Upload className="w-4 h-4" />
                    {tr ? 'Toplu Ekle' : 'Bulk Add'}
                  </button>
                </div>
              </div>

              {showBulkInput && (
                <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                  <textarea
                    value={bulkEmails}
                    onChange={e => setBulkEmails(e.target.value)}
                    rows={5}
                    placeholder={tr
                      ? 'Her satıra bir e-posta adresi yazın:\nAhmet Yılmaz <ahmet@ornek.com>\nmehmet@ornek.com\nayse@ornek.com'
                      : 'Enter one email per line:\nJohn Doe <john@example.com>\njane@example.com'}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleBulkAdd}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
                    >
                      {tr ? 'Ekle' : 'Add'}
                    </button>
                    <button
                      onClick={() => { setShowBulkInput(false); setBulkEmails(''); }}
                      className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm font-medium transition-colors"
                    >
                      {tr ? 'İptal' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder={tr ? 'Ad Soyad' : 'Name'}
                  className="w-36 px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addRecipient();
                    }
                  }}
                />
                <input
                  type="text"
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                  placeholder={tr ? 'E-posta adresi' : 'Email address'}
                  className="flex-1 px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addRecipient();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={addRecipient}
                  className="px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 transition-colors flex-shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {recipients.length > 0 ? (
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[320px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-semibold text-slate-600">
                          {tr ? 'Ad' : 'Name'}
                        </th>
                        <th className="text-left px-4 py-2.5 font-semibold text-slate-600">
                          {tr ? 'E-Posta' : 'Email'}
                        </th>
                        <th className="w-12" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recipients.map((r, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-4 py-2 text-slate-700">{r.name || '-'}</td>
                          <td className="px-4 py-2 text-slate-700 font-mono text-xs">{r.email}</td>
                          <td className="px-2">
                            <button
                              onClick={() => removeRecipient(r.email)}
                              className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400">
                  <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">{tr ? 'Henüz alıcı eklenmedi' : 'No recipients added yet'}</p>
                </div>
              )}
            </div>
          )}

          {activeStep === 3 && (
            <div className="space-y-5">
              <h3 className="text-lg font-bold text-slate-900">
                {tr ? 'Kampanya Özeti' : 'Campaign Summary'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SummaryCard label={tr ? 'Kampanya Adı' : 'Campaign Name'} value={name} />
                <SummaryCard label={tr ? 'Konu' : 'Subject'} value={subject} />
                <SummaryCard label={tr ? 'Gönderen' : 'Sender'} value={senderName || '-'} />
                <SummaryCard label={tr ? 'Yanıt Adresi' : 'Reply-To'} value={replyTo || '-'} />
                <SummaryCard label={tr ? 'Alıcı Sayısı' : 'Recipients'} value={String(recipients.length)} />
                <SummaryCard
                  label={tr ? 'Webhook' : 'Webhook'}
                  value={webhookUrl ? (tr ? 'Aktif' : 'Active') : (tr ? 'Yapılandırılmadı' : 'Not configured')}
                />
              </div>

              {bodyHtml.trim() && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    {tr ? 'İçerik Önizleme' : 'Content Preview'}
                  </label>
                  <div
                    className="border border-slate-200 rounded-xl p-5 bg-white text-sm prose prose-sm max-w-none max-h-48 overflow-y-auto"
                    dangerouslySetInnerHTML={{ __html: bodyHtml }}
                  />
                </div>
              )}

              {!webhookUrl && (
                <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                  <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-amber-800">
                      {tr ? 'Webhook URL tanımlanmadı' : 'No webhook URL configured'}
                    </p>
                    <p className="text-xs text-amber-600 mt-0.5">
                      {tr
                        ? 'Kampanya taslak olarak kaydedilecek. Göndermek için superadmin tarafından Ayarlar bölümünden webhook URL tanımlanmalıdır.'
                        : 'Campaign will be saved as draft. A superadmin must configure the webhook URL in Settings to send campaigns.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <button
            onClick={() => activeStep > 0 ? setActiveStep(activeStep - 1) : onCancel()}
            className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-white rounded-xl transition-colors"
          >
            {activeStep > 0 ? (tr ? 'Geri' : 'Back') : (tr ? 'İptal' : 'Cancel')}
          </button>
          <div className="flex gap-2">
            <button
              onClick={() => handleSave(false)}
              disabled={saving || !name.trim()}
              className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 text-slate-700 rounded-xl text-sm font-medium hover:bg-white transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? (tr ? 'Kaydediliyor...' : 'Saving...') : (tr ? 'Taslak Kaydet' : 'Save Draft')}
            </button>
            {activeStep < steps.length - 1 ? (
              <button
                onClick={() => setActiveStep(activeStep + 1)}
                disabled={!canProceed(activeStep)}
                className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                {tr ? 'Devam' : 'Next'}
              </button>
            ) : (
              <button
                onClick={() => handleSave(true)}
                disabled={saving || !webhookUrl || recipients.length === 0}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-sm font-semibold hover:from-emerald-700 hover:to-teal-700 transition-all shadow-md disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {saving ? (tr ? 'Gönderiliyor...' : 'Sending...') : (tr ? 'Gönder' : 'Send Now')}
              </button>
            )}
          </div>
        </div>
        {showCustomerImport && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col">
              <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-teal-100 rounded-xl">
                    <Database className="w-5 h-5 text-teal-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {tr ? 'Müşterilerden İçe Aktar' : 'Import from Customers'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {tr
                        ? `${customers.length} müşteri mevcut, ${selectedCustomerIds.size} seçili`
                        : `${customers.length} customers available, ${selectedCustomerIds.size} selected`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCustomerImport(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              <div className="p-4 border-b border-slate-100 space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={e => setCustomerSearch(e.target.value)}
                      placeholder={tr ? 'Ad, e-posta veya şirket ara...' : 'Search name, email or company...'}
                      className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    />
                  </div>
                  <select
                    value={customerStatusFilter}
                    onChange={e => setCustomerStatusFilter(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent bg-white"
                  >
                    <option value="all">{tr ? 'Tüm Durumlar' : 'All Statuses'}</option>
                    {customerStatuses.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <button
                    onClick={toggleAllFiltered}
                    className="text-xs text-teal-600 hover:text-teal-700 font-medium flex items-center gap-1.5"
                  >
                    {filteredCustomers.length > 0 && filteredCustomers.every(c => selectedCustomerIds.has(c.id))
                      ? <CheckSquare className="w-3.5 h-3.5" />
                      : <Square className="w-3.5 h-3.5" />}
                    {tr
                      ? `Tümünü Seç (${filteredCustomers.length})`
                      : `Select All (${filteredCustomers.length})`}
                  </button>
                  <span className="text-xs text-slate-400">
                    {tr
                      ? `${filteredCustomers.length} / ${customers.length} gösteriliyor`
                      : `Showing ${filteredCustomers.length} of ${customers.length}`}
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto min-h-0">
                {loadingCustomers ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-teal-600 border-t-transparent" />
                  </div>
                ) : filteredCustomers.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">
                      {tr ? 'Müşteri bulunamadı' : 'No customers found'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredCustomers.map(c => {
                      const isSelected = selectedCustomerIds.has(c.id);
                      const alreadyAdded = recipients.some(r => r.email === c.email.trim().toLowerCase());
                      return (
                        <button
                          key={c.id}
                          onClick={() => !alreadyAdded && toggleCustomer(c.id)}
                          disabled={alreadyAdded}
                          className={`w-full flex items-center gap-3 px-5 py-3 text-left transition-colors ${
                            alreadyAdded
                              ? 'bg-slate-50 opacity-50 cursor-not-allowed'
                              : isSelected
                                ? 'bg-teal-50 hover:bg-teal-100'
                                : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex-shrink-0">
                            {alreadyAdded ? (
                              <div className="w-5 h-5 rounded border-2 border-slate-300 bg-slate-200 flex items-center justify-center">
                                <Check className="w-3 h-3 text-slate-400" />
                              </div>
                            ) : isSelected ? (
                              <CheckSquare className="w-5 h-5 text-teal-600" />
                            ) : (
                              <Square className="w-5 h-5 text-slate-300" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-slate-800 truncate">
                                {c.name || c.email}
                              </span>
                              {c.company && (
                                <span className="text-xs text-slate-400 truncate">
                                  - {c.company}
                                </span>
                              )}
                              {alreadyAdded && (
                                <span className="text-[10px] px-1.5 py-0.5 bg-slate-200 text-slate-500 rounded font-medium">
                                  {tr ? 'Zaten ekli' : 'Already added'}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 font-mono truncate">{c.email}</p>
                          </div>
                          {c.status && (
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${
                              c.status === 'active' || c.status === 'qualified'
                                ? 'bg-emerald-100 text-emerald-700'
                                : c.status === 'lead' || c.status === 'new'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}>
                              {c.status}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-slate-200 flex items-center justify-between bg-slate-50 rounded-b-2xl">
                <p className="text-sm text-slate-600">
                  <span className="font-semibold text-teal-700">{selectedCustomerIds.size}</span>
                  {tr ? ' müşteri seçildi' : ' customers selected'}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowCustomerImport(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
                  >
                    {tr ? 'İptal' : 'Cancel'}
                  </button>
                  <button
                    onClick={importSelectedCustomers}
                    disabled={selectedCustomerIds.size === 0}
                    className="flex items-center gap-2 px-5 py-2 bg-teal-600 text-white rounded-xl text-sm font-semibold hover:bg-teal-700 transition-colors disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    {tr
                      ? `${selectedCustomerIds.size} Kişiyi Ekle`
                      : `Add ${selectedCustomerIds.size} People`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 rounded-xl p-3">
      <p className="text-xs font-medium text-slate-500 mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-slate-800 truncate">{value}</p>
    </div>
  );
}
