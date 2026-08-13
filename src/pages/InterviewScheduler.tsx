import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Calendar, Phone, Bot, CheckCircle, AlertCircle, Play, Zap, Users, Clock, Trash2, User, Volume2, X, Settings, Save, Link2, Eye, EyeOff, Shield, Loader2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import Vapi from '@vapi-ai/web';

interface AgentOption {
  id: string;
  name: string;
  description: string;
  category?: string;
  created_at?: string;
  user_email?: string;
  user_name?: string;
  tenant_name?: string;
  elevenlabs_agent_id?: string;
  vapi_assistant_id?: string;
  platform?: string;
}

export function InterviewScheduler() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const [selectedAgent, setSelectedAgent] = useState<string>('');
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [phoneNumbers, setPhoneNumbers] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [aiAgents, setAiAgents] = useState<AgentOption[]>([]);
  const [loadingAgents, setLoadingAgents] = useState(true);
  const [showTestModal, setShowTestModal] = useState(false);
  const [testingAgent, setTestingAgent] = useState<AgentOption | null>(null);
  const [isVapiCallActive, setIsVapiCallActive] = useState(false);
  const [vapiPublicKey, setVapiPublicKey] = useState('');
  const vapiInstanceRef = useRef<any>(null);

  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookInput, setWebhookInput] = useState('');
  const [loadingWebhook, setLoadingWebhook] = useState(true);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [webhookSaveStatus, setWebhookSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [showWebhookUrl, setShowWebhookUrl] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const isSuperAdmin = userProfile?.role === 'superadmin';

  useEffect(() => {
    loadAiAgents();
    loadVapiPublicKey();
    loadWebhookUrl();
  }, [userProfile?.tenant_id]);

  const loadVapiPublicKey = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('tenants')
        .select('vapi_public_key')
        .eq('id', userProfile.tenant_id)
        .single();

      if (error) throw error;
      if (data?.vapi_public_key) {
        setVapiPublicKey(data.vapi_public_key);
      }
    } catch (error) {
      console.error('Error loading VAPI public key:', error);
    }
  };

  const loadWebhookUrl = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoadingWebhook(true);
      const { data, error } = await supabase
        .from('tenants')
        .select('interview_webhook_url')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      const url = data?.interview_webhook_url || '';
      setWebhookUrl(url);
      setWebhookInput(url);
    } catch (err) {
      console.error('Error loading webhook URL:', err);
    } finally {
      setLoadingWebhook(false);
    }
  };

  const handleSaveWebhook = async () => {
    if (!userProfile?.tenant_id) return;
    setSavingWebhook(true);
    setWebhookSaveStatus('idle');
    try {
      const { error } = await supabase
        .from('tenants')
        .update({ interview_webhook_url: webhookInput.trim() })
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

  const loadAiAgents = async () => {
    try {
      setLoadingAgents(true);
      const { data, error } = await supabase
        .from('ai_agents')
        .select(`
          id,
          name,
          description,
          created_at,
          status,
          user_id,
          tenant_id,
          elevenlabs_agent_id,
          vapi_assistant_id,
          platform
        `)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      console.log('AI Agents Query Result:', { data, error });

      if (error) throw error;

      if (data && data.length > 0) {
        // Fetch user and tenant details separately
        const userIds = [...new Set(data.map(agent => agent.user_id))];
        const tenantIds = [...new Set(data.map(agent => agent.tenant_id))];

        const { data: users } = await supabase
          .from('user_profiles')
          .select('id, email, full_name')
          .in('id', userIds);

        const { data: tenants } = await supabase
          .from('tenants')
          .select('id, tenant_name')
          .in('id', tenantIds);

        const userMap = new Map(users?.map(u => [u.id, u]) || []);
        const tenantMap = new Map(tenants?.map(t => [t.id, t]) || []);

        const mappedAgents = data.map((agent: any) => {
          const user = userMap.get(agent.user_id);
          const tenant = tenantMap.get(agent.tenant_id);

          return {
            id: agent.id,
            name: agent.name,
            description: agent.description || (language === 'tr' ? 'Açıklama eklenmemiş' : 'No description available'),
            created_at: agent.created_at,
            user_email: user?.email,
            user_name: user?.full_name,
            tenant_name: tenant?.tenant_name,
            elevenlabs_agent_id: agent.elevenlabs_agent_id,
            vapi_assistant_id: agent.vapi_assistant_id,
            platform: agent.platform,
          };
        });

        console.log('Mapped AI Agents:', mappedAgents);
        setAiAgents(mappedAgents);
      } else {
        console.log('No AI agents found');
        setAiAgents([]);
      }
    } catch (error) {
      console.error('Error loading AI agents:', error);
      setAiAgents([]);
    } finally {
      setLoadingAgents(false);
    }
  };

  const handleTestAgent = (agent: AgentOption, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!agent.elevenlabs_agent_id && !agent.vapi_assistant_id) {
      alert(language === 'tr'
        ? 'Bu asistan test edilemiyor. Agent ID bulunamadı.'
        : 'This assistant cannot be tested. Agent ID not found.');
      return;
    }

    setTestingAgent(agent);
    setShowTestModal(true);
  };

  const handleVapiCall = () => {
    if (!testingAgent?.vapi_assistant_id || !vapiPublicKey) {
      alert(language === 'tr'
        ? 'VAPI yapılandırması eksik'
        : 'VAPI configuration missing');
      return;
    }

    if (!vapiInstanceRef.current) {
      vapiInstanceRef.current = new Vapi(vapiPublicKey);
    }

    const vapi = vapiInstanceRef.current;

    vapi.start(testingAgent.vapi_assistant_id);
    setIsVapiCallActive(true);

    vapi.on('call-end', () => {
      setIsVapiCallActive(false);
    });

    vapi.on('error', (error: any) => {
      console.error('VAPI error:', error);
      setIsVapiCallActive(false);
    });
  };

  const handleVapiHangup = () => {
    if (vapiInstanceRef.current) {
      vapiInstanceRef.current.stop();
      setIsVapiCallActive(false);
    }
  };

  const handleDeleteAgent = async (agentId: string, agentName: string, e: React.MouseEvent) => {
    e.stopPropagation();

    try {
      const { error } = await supabase
        .from('ai_agents')
        .delete()
        .eq('id', agentId);

      if (error) throw error;

      setAiAgents(prevAgents => prevAgents.filter(agent => agent.id !== agentId));

      if (selectedAgent === agentId) {
        setSelectedAgent('');
      }
    } catch (error) {
      console.error('Error deleting agent:', error);
      alert(language === 'tr'
        ? 'Asistan silinirken bir hata oluştu.'
        : 'An error occurred while deleting the assistant.');
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const newFiles = Array.from(files);
    const allFiles = [...uploadedFiles, ...newFiles];
    setUploadedFiles(allFiles);
    setUploadStatus('idle');

    const allNumbers: string[] = [...phoneNumbers];
    let parsed = 0;

    newFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        const phoneRegex = /(\+?\d{1,4}[\s-]?)?(\(?\d{3}\)?[\s-]?)?\d{3}[\s-]?\d{4}/g;
        const numbers = text.match(phoneRegex) || [];
        allNumbers.push(...numbers);
        parsed++;

        if (parsed === newFiles.length) {
          setPhoneNumbers([...new Set(allNumbers)]);
          setUploadStatus('success');
        }
      };
      reader.readAsText(file);
    });

    event.target.value = '';
  };

  const handleRemoveFile = (index: number) => {
    const newFiles = uploadedFiles.filter((_, i) => i !== index);
    setUploadedFiles(newFiles);

    if (newFiles.length === 0) {
      setPhoneNumbers([]);
      setUploadStatus('idle');
      return;
    }

    const allNumbers: string[] = [];
    let parsed = 0;

    newFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        const phoneRegex = /(\+?\d{1,4}[\s-]?)?(\(?\d{3}\)?[\s-]?)?\d{3}[\s-]?\d{4}/g;
        const numbers = text.match(phoneRegex) || [];
        allNumbers.push(...numbers);
        parsed++;

        if (parsed === newFiles.length) {
          setPhoneNumbers([...new Set(allNumbers)]);
        }
      };
      reader.readAsText(file);
    });
  };

  const handleStartInterviews = async () => {
    if (!selectedAgent || phoneNumbers.length === 0 || uploadedFiles.length === 0) {
      setUploadStatus('error');
      return;
    }

    if (!webhookUrl) {
      alert(language === 'tr'
        ? 'Webhook URL ayarlanmamış. Lütfen yöneticiye başvurun.'
        : 'Webhook URL is not configured. Please contact your administrator.');
      return;
    }

    setIsProcessing(true);

    try {
      const formData = new FormData();
      uploadedFiles.forEach((file) => {
        formData.append('files', file, file.name);
      });
      formData.append('file_count', uploadedFiles.length.toString());
      formData.append('tenant_id', userProfile?.tenant_id || '');
      formData.append('user_id', userProfile?.id || '');
      formData.append('user_email', userProfile?.email || '');
      formData.append('agent_id', selectedAgent);
      formData.append('agent_name', aiAgents.find(a => a.id === selectedAgent)?.name || '');
      formData.append('phone_numbers', JSON.stringify(phoneNumbers));
      formData.append('phone_count', phoneNumbers.length.toString());

      const response = await fetch(webhookUrl, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`Webhook request failed: HTTP ${response.status} ${errorText}`);
      }

      let result;
      try {
        result = await response.json();
      } catch {
        result = await response.text().catch(() => 'OK');
      }
      console.log('Webhook response:', result);

      alert(language === 'tr'
        ? `${uploadedFiles.length} dosya ve ${phoneNumbers.length} adaya ${aiAgents.find(a => a.id === selectedAgent)?.name} ile otomatik arama başlatıldı!`
        : `Automated calls started with ${uploadedFiles.length} file(s) for ${phoneNumbers.length} candidates with ${aiAgents.find(a => a.id === selectedAgent)?.name}!`
      );
    } catch (error) {
      console.error('Error sending to webhook:', error);
      alert(language === 'tr'
        ? 'Aramalar başlatılırken bir hata oluştu. Lütfen tekrar deneyin.'
        : 'An error occurred while starting calls. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div>
      <div className="w-full">
        {/* Settings Button for SuperAdmin */}
        {isSuperAdmin && (
          <div className="px-3 mb-4 flex justify-end">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                showSettings
                  ? 'bg-slate-900 text-white shadow-lg'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Settings className="w-4 h-4" />
              {language === 'tr' ? 'Ayarlar' : 'Settings'}
            </button>
          </div>
        )}

        {/* Webhook Settings Panel */}
        {isSuperAdmin && showSettings && (
          <div className="px-3 mb-6">
            <div className="bg-white rounded-xl shadow-lg border-2 border-slate-900 overflow-hidden">
              <div className="bg-slate-900 p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center backdrop-blur-sm">
                    <Shield className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      {language === 'tr' ? 'Webhook Ayarları' : 'Webhook Settings'}
                      <span className="text-[10px] uppercase tracking-wider bg-amber-500 text-slate-900 px-2 py-0.5 rounded-full font-bold">
                        SuperAdmin
                      </span>
                    </h2>
                    <p className="text-sm text-slate-400">
                      {language === 'tr'
                        ? 'Arama planlama için tetiklenecek webhook URL\'ini yapılandırın'
                        : 'Configure the webhook URL to be triggered for interview scheduling'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Webhook URL
                    </label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2">
                        <Link2 className="w-4 h-4 text-slate-400" />
                      </div>
                      <input
                        type={showWebhookUrl ? 'text' : 'password'}
                        value={webhookInput}
                        onChange={(e) => setWebhookInput(e.target.value)}
                        placeholder="https://your-webhook-url.com/webhook/..."
                        className="w-full pl-10 pr-12 py-3 border-2 border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                      />
                      <button
                        onClick={() => setShowWebhookUrl(!showWebhookUrl)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showWebhookUrl ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      {language === 'tr'
                        ? 'Excel dosyası yüklendiğinde bu URL tetiklenecektir. FormData olarak dosya ve kullanıcı bilgileri gönderilir.'
                        : 'This URL will be triggered when an Excel file is uploaded. File and user info are sent as FormData.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleSaveWebhook}
                      disabled={savingWebhook || webhookInput === webhookUrl}
                      className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                        savingWebhook || webhookInput === webhookUrl
                          ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                          : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg hover:shadow-xl'
                      }`}
                    >
                      {savingWebhook ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      {language === 'tr' ? 'Kaydet' : 'Save'}
                    </button>

                    {webhookSaveStatus === 'success' && (
                      <span className="flex items-center gap-1 text-sm text-emerald-600 font-medium">
                        <CheckCircle className="w-4 h-4" />
                        {language === 'tr' ? 'Kaydedildi' : 'Saved'}
                      </span>
                    )}
                    {webhookSaveStatus === 'error' && (
                      <span className="flex items-center gap-1 text-sm text-red-600 font-medium">
                        <AlertCircle className="w-4 h-4" />
                        {language === 'tr' ? 'Hata oluştu' : 'Error occurred'}
                      </span>
                    )}
                  </div>

                  {webhookUrl && (
                    <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                      <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <p className="text-xs text-emerald-700 font-medium">
                        {language === 'tr' ? 'Webhook URL aktif ve yapılandırılmış' : 'Webhook URL is active and configured'}
                      </p>
                    </div>
                  )}

                  {!webhookUrl && !loadingWebhook && (
                    <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <p className="text-xs text-amber-700 font-medium">
                        {language === 'tr' ? 'Webhook URL henüz ayarlanmamış' : 'Webhook URL is not yet configured'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6 px-3">
          <div className="bg-white rounded-xl p-6 shadow-lg border border-blue-100 hover:shadow-xl transition-all">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">
                  {language === 'tr' ? 'Hızlı Kurulum' : 'Quick Setup'}
                </p>
                <p className="text-3xl font-bold text-blue-600">&lt; 2 {language === 'tr' ? 'dk' : 'min'}</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                <Clock className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-lg border border-green-100 hover:shadow-xl transition-all">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">
                  {language === 'tr' ? 'Otomatik Arama' : 'Auto Dialing'}
                </p>
                <p className="text-3xl font-bold text-green-600">7/24</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg">
                <Zap className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-lg border border-orange-100 hover:shadow-xl transition-all">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">
                  {language === 'tr' ? 'Toplu Arama' : 'Bulk Calling'}
                </p>
                <p className="text-3xl font-bold text-orange-600">1000+</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
                <Users className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>
          {userProfile && (
            <div className="bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl p-6 shadow-lg hover:shadow-xl transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-cyan-50 uppercase tracking-wide mb-2">
                    {language === 'tr' ? 'Kalan Analiz' : 'Remaining'}
                  </p>
                  <p className="text-3xl font-bold text-white">
                    {userProfile.cv_analyses_limit - userProfile.cv_analyses_used}
                    <span className="text-lg text-cyan-100">/{userProfile.cv_analyses_limit}</span>
                  </p>
                </div>
                <div className="w-14 h-14 bg-white bg-opacity-20 rounded-xl flex items-center justify-center">
                  <Phone className="w-7 h-7 text-white" />
                </div>
              </div>
            </div>
          )}
        </div>

      <div className="grid lg:grid-cols-2 gap-3 mb-6 px-3">
        {/* AI Agent Selection */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden hover:shadow-2xl transition-all duration-300">
          <div className="bg-gradient-to-r from-blue-600 to-cyan-600 p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white bg-opacity-20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                <Bot className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">
                  {language === 'tr' ? 'AI Asistanı Seçin' : 'Select AI Assistant'}
                </h2>
                <p className="text-sm text-blue-50">
                  {language === 'tr' ? 'Arama türüne uygun asistan seçin' : 'Choose assistant for call type'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">

          <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar">
            {loadingAgents ? (
              <div className="text-center py-12">
                <div className="inline-block w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-slate-600 mt-4 font-medium">
                  {language === 'tr' ? 'Asistanlar yükleniyor...' : 'Loading assistants...'}
                </p>
              </div>
            ) : aiAgents.length === 0 ? (
              <div className="text-center py-12 px-4">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-cyan-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Bot className="w-10 h-10 text-blue-600" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">
                  {language === 'tr' ? 'Henüz Asistan Oluşturulmamış' : 'No Assistants Created Yet'}
                </h3>
                <p className="text-sm text-slate-600 mb-6 max-w-sm mx-auto">
                  {language === 'tr'
                    ? 'Arama planlamak için önce "Asistan Tasarla" bölümünden bir AI asistanı oluşturun.'
                    : 'Create an AI assistant from the "Agent Designer" section first to schedule calls.'}
                </p>
                <Link
                  to="/agent-designer"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:from-blue-700 hover:to-cyan-700 transition-all font-semibold shadow-lg hover:shadow-xl"
                >
                  <Bot className="w-5 h-5" />
                  {language === 'tr' ? 'Asistan Tasarla' : 'Design Assistant'}
                </Link>
              </div>
            ) : (
              aiAgents.map((agent) => (
                <div
                  key={agent.id}
                  className={`group relative p-4 rounded-xl border-2 transition-all duration-200 cursor-pointer ${
                    selectedAgent === agent.id
                      ? 'border-blue-500 bg-gradient-to-br from-blue-50 to-cyan-50 shadow-lg'
                      : 'border-slate-200 hover:border-blue-400 hover:bg-slate-50 hover:shadow-md'
                  }`}
                  onClick={() => setSelectedAgent(agent.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          selectedAgent === agent.id
                            ? 'bg-gradient-to-br from-blue-500 to-cyan-500'
                            : 'bg-gradient-to-br from-slate-400 to-slate-500'
                        }`}>
                          <Bot className="w-4 h-4 text-white" />
                        </div>
                        <h3 className="font-bold text-slate-900 text-base">{agent.name}</h3>
                        {selectedAgent === agent.id && (
                          <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-sm text-slate-600 mb-3 ml-10">{agent.description}</p>
                      <div className="flex flex-col gap-1">
                        {agent.created_at && (
                          <div className="flex items-center gap-1 text-xs text-gray-500">
                            <Calendar className="w-3 h-3" />
                            <span>{formatDate(agent.created_at)}</span>
                          </div>
                        )}
                        {(agent.user_name || agent.user_email) && (
                          <div className="flex items-center gap-1 text-xs text-gray-500">
                            <User className="w-3 h-3" />
                            <span>
                              {agent.user_name || agent.user_email}
                              {agent.tenant_name && ` (${agent.tenant_name})`}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      {(agent.elevenlabs_agent_id || agent.vapi_assistant_id) && (
                        <button
                          onClick={(e) => handleTestAgent(agent, e)}
                          className="p-2 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                          title={language === 'tr' ? 'Test Et' : 'Test'}
                        >
                          <Play className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => handleDeleteAgent(agent.id, agent.name, e)}
                        className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        title={language === 'tr' ? 'Sil' : 'Delete'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Data Upload Section */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden hover:shadow-2xl transition-all duration-300">
          <div className="bg-gradient-to-r from-green-600 to-emerald-600 p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white bg-opacity-20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                <Upload className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">
                  {language === 'tr' ? 'Aday Verilerini Yükle' : 'Upload Candidate Data'}
                </h2>
                <p className="text-sm text-green-50">
                  {language === 'tr' ? 'Telefon numaraları içeren dosya yükleyin' : 'Upload file with phone numbers'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">

          {/* File Upload Area */}
          <div className="mb-6">
            <label
              htmlFor="file-upload"
              className={`group block w-full p-8 border-2 border-dashed rounded-xl text-center cursor-pointer transition-all duration-300 ${
                uploadedFiles.length > 0
                  ? 'border-green-500 bg-gradient-to-br from-green-50 to-emerald-50 shadow-inner'
                  : 'border-slate-300 hover:border-green-400 hover:bg-slate-50'
              }`}
            >
              <div className={`w-14 h-14 mx-auto mb-3 rounded-2xl flex items-center justify-center transition-all ${
                uploadedFiles.length > 0
                  ? 'bg-gradient-to-br from-green-500 to-emerald-500'
                  : 'bg-gradient-to-br from-slate-300 to-slate-400 group-hover:from-green-400 group-hover:to-emerald-400'
              }`}>
                <Upload className="w-7 h-7 text-white" />
              </div>
              <p className="text-base font-bold text-slate-900 mb-1">
                {uploadedFiles.length > 0
                  ? (language === 'tr' ? 'Daha fazla dosya eklemek icin tiklayin' : 'Click to add more files')
                  : language === 'tr'
                  ? 'Dosya yuklemek icin tiklayin veya surukleyin'
                  : 'Click or drag files to upload'}
              </p>
              <p className="text-sm text-slate-500">
                {language === 'tr' ? 'CSV, TXT, PDF veya Excel dosyasi (birden fazla secebilirsiniz)' : 'CSV, TXT, PDF or Excel files (multiple selection allowed)'}
              </p>
              <input
                id="file-upload"
                type="file"
                className="hidden"
                accept=".csv,.txt,.xlsx,.xls,.pdf"
                multiple
                onChange={handleFileUpload}
              />
            </label>

            {uploadedFiles.length > 0 && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    {language === 'tr' ? `${uploadedFiles.length} dosya yuklendi` : `${uploadedFiles.length} file(s) uploaded`}
                  </p>
                  <button
                    onClick={() => {
                      setUploadedFiles([]);
                      setPhoneNumbers([]);
                      setUploadStatus('idle');
                    }}
                    className="text-xs text-red-500 hover:text-red-700 font-semibold flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    {language === 'tr' ? 'Tumunu Kaldir' : 'Remove All'}
                  </button>
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {uploadedFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-3 py-2 group/file hover:border-slate-300 transition-colors">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                          <Upload className="w-3.5 h-3.5 text-green-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
                          <p className="text-[10px] text-slate-400">{(file.size / 1024).toFixed(1)} KB</p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleRemoveFile(idx)}
                        className="p-1 text-slate-300 hover:text-red-500 rounded transition-colors opacity-0 group-hover/file:opacity-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Status Messages */}
          {uploadStatus === 'success' && phoneNumbers.length > 0 && (
            <div className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-lg mb-4">
              <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-emerald-800">
                  {language === 'tr'
                    ? `${phoneNumbers.length} telefon numarası tespit edildi`
                    : `${phoneNumbers.length} phone numbers detected`}
                </p>
                <div className="mt-2 max-h-32 overflow-y-auto">
                  <ul className="text-xs text-emerald-700 space-y-1">
                    {phoneNumbers.slice(0, 5).map((num, idx) => (
                      <li key={idx}>• {num}</li>
                    ))}
                    {phoneNumbers.length > 5 && (
                      <li className="font-semibold">
                        {language === 'tr' ? `+${phoneNumbers.length - 5} daha fazla` : `+${phoneNumbers.length - 5} more`}
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {uploadStatus === 'error' && (
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg mb-4">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-800">
                  {language === 'tr'
                    ? 'Lütfen AI asistanı seçin ve aday verilerini yükleyin'
                    : 'Please select AI assistant and upload candidate data'}
                </p>
              </div>
            </div>
          )}

          {/* Webhook Warning */}
          {!webhookUrl && !loadingWebhook && (
            <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-800">
                  {language === 'tr'
                    ? 'Webhook URL henüz ayarlanmamış. Dosya gönderilemez.'
                    : 'Webhook URL is not configured yet. Files cannot be sent.'}
                </p>
                {isSuperAdmin && (
                  <button
                    onClick={() => setShowSettings(true)}
                    className="text-xs text-amber-700 underline mt-1 hover:text-amber-900"
                  >
                    {language === 'tr' ? 'Ayarlara git' : 'Go to settings'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Start Button */}
          <button
            onClick={handleStartInterviews}
            disabled={!selectedAgent || phoneNumbers.length === 0 || uploadedFiles.length === 0 || isProcessing || !webhookUrl}
            className={`w-full py-4 px-8 rounded-xl font-bold text-base text-white transition-all duration-300 flex items-center justify-center gap-3 shadow-lg ${
              !selectedAgent || phoneNumbers.length === 0 || uploadedFiles.length === 0 || isProcessing || !webhookUrl
                ? 'bg-slate-300 cursor-not-allowed'
                : 'bg-gradient-to-r from-blue-600 via-cyan-600 to-green-600 hover:from-blue-700 hover:via-cyan-700 hover:to-green-700 hover:shadow-xl hover:scale-[1.02]'
            }`}
          >
            {isProcessing ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                {language === 'tr' ? 'Başlatılıyor...' : 'Starting...'}
              </>
            ) : (
              <>
                <Phone className="w-5 h-5" />
                {language === 'tr' ? 'Aramaları Başlat' : 'Start Calls'}
              </>
            )}
          </button>
          </div>
        </div>
      </div>

      {/* Info Section */}
      <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-xl mx-3 mb-6">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg">
            <Calendar className="w-7 h-7 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-slate-900">
              {language === 'tr' ? 'Nasıl Çalışır?' : 'How It Works?'}
            </h3>
            <p className="text-sm text-slate-600">
              {language === 'tr' ? '4 basit adımda aramalarınızı başlatın' : 'Start your calls in 4 simple steps'}
            </p>
          </div>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="group relative">
            <div className="flex flex-col items-center text-center p-6 bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl border-2 border-blue-200 hover:border-blue-400 transition-all hover:shadow-lg">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center text-white text-xl font-bold shadow-lg mb-4 group-hover:scale-110 transition-transform">
                1
              </div>
              <Bot className="w-10 h-10 text-blue-600 mb-3" />
              <p className="text-sm font-semibold text-slate-800">
                {language === 'tr'
                  ? 'AI Asistanı Seçin'
                  : 'Select AI Assistant'}
              </p>
            </div>
          </div>
          <div className="group relative">
            <div className="flex flex-col items-center text-center p-6 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border-2 border-green-200 hover:border-green-400 transition-all hover:shadow-lg">
              <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center text-white text-xl font-bold shadow-lg mb-4 group-hover:scale-110 transition-transform">
                2
              </div>
              <Upload className="w-10 h-10 text-green-600 mb-3" />
              <p className="text-sm font-semibold text-slate-800">
                {language === 'tr'
                  ? 'Telefon Listesini Yükleyin'
                  : 'Upload Phone List'}
              </p>
            </div>
          </div>
          <div className="group relative">
            <div className="flex flex-col items-center text-center p-6 bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl border-2 border-orange-200 hover:border-orange-400 transition-all hover:shadow-lg">
              <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl flex items-center justify-center text-white text-xl font-bold shadow-lg mb-4 group-hover:scale-110 transition-transform">
                3
              </div>
              <Phone className="w-10 h-10 text-orange-600 mb-3" />
              <p className="text-sm font-semibold text-slate-800">
                {language === 'tr'
                  ? 'Aramaları Başlatın'
                  : 'Start Calling'}
              </p>
            </div>
          </div>
          <div className="group relative">
            <div className="flex flex-col items-center text-center p-6 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border-2 border-purple-200 hover:border-purple-400 transition-all hover:shadow-lg">
              <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center text-white text-xl font-bold shadow-lg mb-4 group-hover:scale-110 transition-transform">
                4
              </div>
              <CheckCircle className="w-10 h-10 text-purple-600 mb-3" />
              <p className="text-sm font-semibold text-slate-800">
                {language === 'tr'
                  ? 'Sonuçları Görüntüleyin'
                  : 'View Results'}
              </p>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>

      {showTestModal && testingAgent && (testingAgent.elevenlabs_agent_id || testingAgent.vapi_assistant_id) && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => {
            if (isVapiCallActive) {
              handleVapiHangup();
            }
            setShowTestModal(false);
          }}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                    <Play className="w-7 h-7 text-blue-600" />
                    {language === 'tr' ? 'Asistanı Test Et' : 'Test Assistant'}
                  </h2>
                  <p className="text-gray-600 mt-1">
                    {testingAgent.name}
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (isVapiCallActive) {
                      handleVapiHangup();
                    }
                    setShowTestModal(false);
                  }}
                  className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-8">
              <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200 rounded-xl p-6 mb-6">
                <div className="flex items-start gap-3">
                  <Volume2 className="w-6 h-6 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">
                      {language === 'tr' ? '🎤 Sesli konuşma hazır!' : '🎤 Voice conversation ready!'}
                    </h3>
                    <p className="text-sm text-gray-700 mb-2">
                      {language === 'tr'
                        ? 'Aşağıdaki butona tıklayarak asistanınızla konuşmaya başlayın.'
                        : 'Click the button below to start talking to your assistant.'}
                    </p>
                    <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                      <li>{language === 'tr' ? 'Mikrofon erişimine izin verin' : 'Allow microphone access'}</li>
                      <li>{language === 'tr' ? 'Doğal bir şekilde konuşun' : 'Speak naturally'}</li>
                      <li>{language === 'tr' ? 'Asistan gerçek zamanlı yanıt verecek' : 'Assistant will respond in real-time'}</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center py-8">
                <div className="w-full max-w-md">
                  {testingAgent.elevenlabs_agent_id ? (
                    <elevenlabs-convai agent-id={testingAgent.elevenlabs_agent_id}></elevenlabs-convai>
                  ) : testingAgent.vapi_assistant_id ? (
                    <div className="flex flex-col items-center gap-4">
                      <button
                        onClick={isVapiCallActive ? handleVapiHangup : handleVapiCall}
                        className={`px-8 py-4 rounded-full font-semibold text-lg shadow-lg transition-all ${
                          isVapiCallActive
                            ? 'bg-red-500 hover:bg-red-600 text-white'
                            : 'bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white'
                        }`}
                      >
                        {isVapiCallActive
                          ? (language === 'tr' ? '📞 Aramayı Sonlandır' : '📞 End Call')
                          : (language === 'tr' ? '📞 Aramayı Başlat' : '📞 Start Call')}
                      </button>
                      {isVapiCallActive && (
                        <div className="flex items-center gap-2 text-green-600 animate-pulse">
                          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                          <span className="font-semibold">
                            {language === 'tr' ? 'Arama aktif...' : 'Call active...'}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="mt-6 bg-gray-50 border border-gray-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                      <span className="text-blue-600 font-bold text-sm">💡</span>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 text-sm mb-1">
                      {language === 'tr' ? 'İpuçları' : 'Tips'}
                    </h4>
                    <ul className="text-xs text-gray-600 space-y-1">
                      <li>• {language === 'tr' ? 'Sessiz bir ortamda test edin' : 'Test in a quiet environment'}</li>
                      <li>• {language === 'tr' ? 'Mikrofonunuzun çalıştığından emin olun' : 'Make sure your microphone is working'}</li>
                      <li>• {language === 'tr' ? 'Farklı senaryolar deneyin' : 'Try different scenarios'}</li>
                      <li>• {language === 'tr' ? 'Asistanın yanıtlarını değerlendirin' : 'Evaluate the assistant\'s responses'}</li>
                    </ul>
                  </div>
                </div>
              </div>

              {testingAgent.description && (
                <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <h4 className="font-semibold text-gray-900 text-sm mb-2">
                    {language === 'tr' ? 'Asistan Açıklaması' : 'Assistant Description'}
                  </h4>
                  <p className="text-sm text-gray-700">{testingAgent.description}</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => {
                  if (isVapiCallActive) {
                    handleVapiHangup();
                  }
                  setShowTestModal(false);
                }}
                className="w-full px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all font-semibold shadow-lg"
              >
                {language === 'tr' ? 'Kapat' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
