import { useEffect, useState, useRef } from 'react';
import { Phone, Mic, MicOff, Volume2, Sparkles, Radio, FormInput, ImagePlus, Pencil, Check, X, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import Vapi from '@vapi-ai/web';

interface AIAgent {
  id: string;
  name: string;
  description: string;
  vapi_assistant_id: string;
  platform: string;
}

interface TenantCustomization {
  logo_url: string | null;
  background_image_url: string | null;
  client_logo_url: string | null;
  voice_bridge_title: string | null;
}

interface TranscriptMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  isFinal: boolean;
}

export function VoiceBridge() {
  const { userProfile } = useAuth();
  const [agents, setAgents] = useState<AIAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState<string>('');
  const [callStatus, setCallStatus] = useState<'idle' | 'connecting' | 'connected' | 'ended'>('idle');
  const [vapi, setVapi] = useState<any>(null);
  const [vapiPublicKey, setVapiPublicKey] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0);
  const [customization, setCustomization] = useState<TenantCustomization>({ logo_url: null, background_image_url: null, client_logo_url: null, voice_bridge_title: null });
  const [currentBenefitIndex, setCurrentBenefitIndex] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [currentUserText, setCurrentUserText] = useState<string>('');
  const [currentAssistantText, setCurrentAssistantText] = useState<string>('');
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const benefits = [
    {
      icon: '⚡',
      title: '7/24 Kesintisiz Hizmet',
      description: 'AI asistanınız hiç dinlenmeden müşterilerinize her zaman hizmet verir'
    },
    {
      icon: '💰',
      title: '%80 Maliyet Tasarrufu',
      description: 'Çağrı merkezi maliyetlerinizi önemli ölçüde azaltın'
    },
    {
      icon: '🎯',
      title: 'Anında Yanıt',
      description: 'Müşterileriniz beklemeden anında destek alır, memnuniyet artar'
    },
    {
      icon: '📈',
      title: 'Sınırsız Ölçeklendirme',
      description: 'Aynı anda binlerce aramayı eş zamanlı olarak yönetin'
    },
    {
      icon: '🌍',
      title: 'Çok Dilli Destek',
      description: 'Birden fazla dilde müşterilerinizle doğal konuşmalar yapın'
    },
    {
      icon: '🧠',
      title: 'Akıllı Öğrenme',
      description: 'Her görüşmeden öğrenerek sürekli kendini geliştir'
    },
    {
      icon: '📊',
      title: 'Detaylı Raporlama',
      description: 'Tüm görüşmeleri analiz edin ve değerli içgörüler elde edin'
    },
    {
      icon: '🎨',
      title: 'Özelleştirilebilir',
      description: 'Markanıza özel ses tonu ve konuşma tarzı oluşturun'
    }
  ];

  useEffect(() => {
    fetchAgents();
    fetchVapiKey();
    fetchCustomization();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBenefitIndex((prev) => (prev + 1) % benefits.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [benefits.length]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, currentUserText, currentAssistantText]);

  const fetchCustomization = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (profile?.tenant_id) {
        const { data: tenant } = await supabase
          .from('tenants')
          .select('logo_url, background_image_url, client_logo_url, voice_bridge_title')
          .eq('id', profile.tenant_id)
          .single();

        if (tenant) {
          setCustomization({
            logo_url: tenant.logo_url,
            background_image_url: tenant.background_image_url,
            client_logo_url: tenant.client_logo_url,
            voice_bridge_title: tenant.voice_bridge_title
          });
        }
      }
    } catch (error) {
      console.error('Error fetching customization:', error);
    }
  };

  const fetchVapiKey = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (profile?.tenant_id) {
        const { data: tenant } = await supabase
          .from('tenants')
          .select('vapi_public_key')
          .eq('id', profile.tenant_id)
          .single();

        if (tenant?.vapi_public_key) {
          setVapiPublicKey(tenant.vapi_public_key);
          const vapiInstance = new Vapi(tenant.vapi_public_key);
          setVapi(vapiInstance);

          vapiInstance.on('speech-start', () => setIsSpeaking(true));
          vapiInstance.on('speech-end', () => setIsSpeaking(false));
          vapiInstance.on('volume-level', (level: number) => setVolume(level));

          vapiInstance.on('call-start', () => {
            setTranscript([]);
            setCurrentUserText('');
            setCurrentAssistantText('');
          });

          vapiInstance.on('call-end', () => {
            setCallStatus('ended');
            setTimeout(() => setCallStatus('idle'), 2000);
          });

          vapiInstance.on('message', (message: any) => {
            if (message.type === 'transcript' && message.transcriptType === 'partial') {
              if (message.role === 'user') {
                setCurrentUserText(message.transcript || '');
              } else if (message.role === 'assistant') {
                setCurrentAssistantText(message.transcript || '');
              }
            } else if (message.type === 'transcript' && message.transcriptType === 'final') {
              if (message.role === 'user' && message.transcript) {
                setTranscript(prev => [...prev, {
                  role: 'user',
                  text: message.transcript,
                  timestamp: new Date(),
                  isFinal: true
                }]);
                setCurrentUserText('');
              } else if (message.role === 'assistant' && message.transcript) {
                setTranscript(prev => [...prev, {
                  role: 'assistant',
                  text: message.transcript,
                  timestamp: new Date(),
                  isFinal: true
                }]);
                setCurrentAssistantText('');
              }
            }
          });
        }
      }
    } catch (error) {
      console.error('Error fetching Vapi key:', error);
    }
  };

  const fetchAgents = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile?.tenant_id) return;

      const { data, error } = await supabase
        .from('ai_agents')
        .select('id, name, description, vapi_assistant_id, platform')
        .eq('tenant_id', profile.tenant_id)
        .eq('platform', 'vapi')
        .not('vapi_assistant_id', 'is', null);

      if (error) throw error;
      setAgents(data || []);
      if (data && data.length > 0) {
        setSelectedAgent(data[0].id);
      }
    } catch (error) {
      console.error('Error fetching agents:', error);
    } finally {
      setLoading(false);
    }
  };

  const startCall = async () => {
    if (!selectedAgent || !vapi) return;

    const agent = agents.find(a => a.id === selectedAgent);
    if (!agent?.vapi_assistant_id) return;

    try {
      setCallStatus('connecting');
      await vapi.start(agent.vapi_assistant_id);
      setCallStatus('connected');
    } catch (error) {
      console.error('Error starting call:', error);
      setCallStatus('idle');
    }
  };

  const endCall = () => {
    if (vapi) {
      vapi.stop();
      setCallStatus('ended');
      setTimeout(() => setCallStatus('idle'), 2000);
    }
  };

  const toggleMute = () => {
    if (!vapi) return;
    const next = !isMuted;
    vapi.setMuted(next);
    setIsMuted(next);
  };

  const handleSaveTitle = async () => {
    if (!userProfile?.tenant_id) return;
    setSavingTitle(true);
    try {
      await supabase.from('tenants').update({ voice_bridge_title: titleDraft.trim() || null }).eq('id', userProfile.tenant_id);
      setCustomization(prev => ({ ...prev, voice_bridge_title: titleDraft.trim() || null }));
      setEditingTitle(false);
    } catch { /* ignore */ } finally {
      setSavingTitle(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userProfile?.tenant_id) return;
    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        await supabase.from('tenants').update({ logo_url: base64 }).eq('id', userProfile.tenant_id);
        setCustomization(prev => ({ ...prev, logo_url: base64 }));
        setUploadingLogo(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setUploadingLogo(false);
    }
    e.target.value = '';
  };

  const handleRemoveLogo = async () => {
    if (!userProfile?.tenant_id) return;
    setUploadingLogo(true);
    try {
      await supabase.from('tenants').update({ logo_url: null }).eq('id', userProfile.tenant_id);
      setCustomization(prev => ({ ...prev, logo_url: null }));
    } catch { /* ignore */ } finally {
      setUploadingLogo(false);
    }
  };

  const selectedAgentData = agents.find(a => a.id === selectedAgent);

  return (
    <div
      className="min-h-screen relative overflow-hidden"
      style={customization.background_image_url ? {
        backgroundImage: `url(${customization.background_image_url})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      } : {
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)'
      }}
    >
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-400/20 rounded-full blur-3xl animate-pulse delay-700"></div>
        <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-pink-400/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
      </div>

      {/* Overlay for better readability */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900/40 via-slate-900/30 to-slate-900/40 backdrop-blur-[2px]"></div>

      {/* Header with Glass Effect */}
      <header className="relative z-10 border-b border-white/10 bg-white/5 backdrop-blur-lg">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            {/* Left - Logo + Title */}
            <div className="flex items-center gap-4">
              <div className="relative group">
                {customization.logo_url ? (
                  <img
                    src={customization.logo_url}
                    alt="Logo"
                    className="h-12 w-auto object-contain drop-shadow-lg rounded-lg"
                  />
                ) : (
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 via-cyan-500 to-teal-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
                    <Radio className="w-6 h-6 text-white" />
                  </div>
                )}
                {isAdmin && (
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                    <button
                      onClick={() => logoInputRef.current?.click()}
                      className="w-full h-full bg-black/50 rounded-xl flex items-center justify-center backdrop-blur-sm"
                      title="Logo Yukle"
                    >
                      {uploadingLogo ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <ImagePlus className="w-5 h-5 text-white" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              <div className="border-l border-white/20 pl-4">
                {editingTitle ? (
                  <div className="flex items-center gap-2">
                    <input
                      value={titleDraft}
                      onChange={e => setTitleDraft(e.target.value)}
                      className="bg-white/15 backdrop-blur-md text-white font-bold text-lg px-3 py-1 rounded-lg border border-white/30 focus:outline-none focus:border-white/60 w-48"
                      autoFocus
                      onKeyDown={e => { if (e.key === 'Enter') handleSaveTitle(); if (e.key === 'Escape') setEditingTitle(false); }}
                      placeholder="AI Agent"
                    />
                    <button
                      onClick={handleSaveTitle}
                      disabled={savingTitle}
                      className="w-8 h-8 bg-emerald-500/80 backdrop-blur-md rounded-lg flex items-center justify-center text-white hover:bg-emerald-500 transition-colors"
                    >
                      {savingTitle ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => setEditingTitle(false)}
                      className="w-8 h-8 bg-white/15 backdrop-blur-md rounded-lg flex items-center justify-center text-white hover:bg-white/25 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 group/title">
                    <h1 className="text-white font-bold text-xl drop-shadow-lg tracking-tight">
                      {customization.voice_bridge_title || 'AI Agent'}
                    </h1>
                    {isAdmin && (
                      <button
                        onClick={() => { setTitleDraft(customization.voice_bridge_title || ''); setEditingTitle(true); }}
                        className="w-6 h-6 rounded-md flex items-center justify-center text-white/40 hover:text-white hover:bg-white/15 transition-all opacity-0 group-hover/title:opacity-100"
                        title="Basligi Duzenle"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
                <p className="text-white/60 text-xs font-medium mt-0.5">SAI Demos</p>
              </div>
            </div>

            {/* Center - Client Logo */}
            <div className="hidden sm:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              {customization.client_logo_url && (
                <div className="bg-white/95 backdrop-blur-xl rounded-2xl px-8 py-3 shadow-xl border border-white/20">
                  <img
                    src={customization.client_logo_url}
                    alt="Client Brand"
                    className="h-10 w-auto object-contain"
                  />
                </div>
              )}
            </div>

            {/* Right - Admin logo actions */}
            <div className="flex items-center gap-2">
              {isAdmin && customization.logo_url && (
                <button
                  onClick={handleRemoveLogo}
                  className="text-[10px] text-white/40 hover:text-red-300 transition-colors px-2 py-1 rounded-md hover:bg-white/10"
                  title="Logoyu Kaldir"
                >
                  {uploadingLogo ? (
                    <div className="w-3 h-3 border-2 border-white/40 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <X className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Left Side - Agent Selection */}
          <div className="bg-white/20 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/30 transform transition-all duration-300 hover:shadow-2xl">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <h2 className="text-xl font-bold text-white drop-shadow-lg">
                  {selectedAgentData?.name || 'AI Asistan'}
                </h2>
              </div>
              <p className="text-white/90 text-sm leading-relaxed">
                {selectedAgentData?.description || 'Asistan seçin ve aramayı başlatın'}
              </p>
            </div>

            {/* Agent Selection Dropdown */}
            <div className="mb-6">
              <label className="block text-xs font-semibold text-white/90 mb-2 uppercase tracking-wide">
                Select Voice Assistant
              </label>
              <div className="relative">
                <select
                  value={selectedAgent}
                  onChange={(e) => setSelectedAgent(e.target.value)}
                  disabled={loading || callStatus !== 'idle'}
                  className="w-full px-4 py-3 border-2 border-white/30 rounded-xl focus:ring-2 focus:ring-white/40 focus:border-white/50 bg-white/10 backdrop-blur-md disabled:bg-white/5 disabled:cursor-not-allowed appearance-none text-white font-medium shadow-sm transition-all duration-200 hover:border-white/40 text-sm placeholder-white/60"
                >
                  {loading ? (
                    <option>Yükleniyor...</option>
                  ) : agents.length === 0 ? (
                    <option>Agent bulunamadı</option>
                  ) : (
                    agents.map((agent) => (
                      <option key={agent.id} value={agent.id}>
                        {agent.name}
                      </option>
                    ))
                  )}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg className="w-4 h-4 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Call Controls */}
            {callStatus === 'connected' ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleMute}
                  className={`flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 active:scale-95 ${
                    isMuted
                      ? 'bg-gradient-to-br from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 ring-2 ring-red-400/50'
                      : 'bg-gradient-to-br from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 ring-2 ring-green-400/50'
                  }`}
                  title={isMuted ? 'Mikrofonu Aç' : 'Mikrofonu Kapat'}
                >
                  {isMuted ? (
                    <MicOff className="w-6 h-6 text-white" />
                  ) : (
                    <Mic className="w-6 h-6 text-white" />
                  )}
                </button>
                <button
                  onClick={endCall}
                  className="flex-1 py-3.5 px-6 rounded-xl font-bold text-base text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg hover:shadow-xl relative overflow-hidden group bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700"
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                    Aramayı Bitir
                  </span>
                </button>
              </div>
            ) : (
              <button
                onClick={startCall}
                disabled={!selectedAgent || !vapiPublicKey || loading || callStatus === 'connecting'}
                className={`w-full py-3.5 px-6 rounded-xl font-bold text-base text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg hover:shadow-xl relative overflow-hidden group bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 hover:from-blue-700 hover:via-purple-700 hover:to-pink-700`}
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {callStatus === 'idle' && (
                    <>
                      <Phone className="w-5 h-5" />
                      Aramayı Başlat
                    </>
                  )}
                  {callStatus === 'connecting' && (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Bağlanıyor...
                    </>
                  )}
                  {callStatus === 'ended' && 'Arama Sonlandı'}
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
              </button>
            )}

            {/* Mute Status Label */}
            {callStatus === 'connected' && isMuted && (
              <div className="mt-2 flex items-center justify-center gap-2 bg-red-500/20 backdrop-blur-md px-4 py-1.5 rounded-full border border-red-400/30">
                <MicOff className="w-3.5 h-3.5 text-red-300" />
                <span className="text-red-200 text-xs font-medium">Mikrofon kapalı - sesi açmak için butona tıklayın</span>
              </div>
            )}

            {/* Status Info */}
            <div className="mt-5 flex items-center justify-center gap-2 text-sm font-medium">
              {callStatus === 'idle' && (
                <div className="flex items-center gap-2 bg-white/20 backdrop-blur-md px-4 py-2 rounded-full border border-white/30">
                  <div className="w-2 h-2 bg-white/60 rounded-full"></div>
                  <span className="text-white/90">Hazır</span>
                </div>
              )}
              {callStatus === 'connecting' && (
                <div className="flex items-center gap-2 bg-yellow-500/20 backdrop-blur-md px-4 py-2 rounded-full border border-yellow-400/30">
                  <div className="w-2 h-2 bg-yellow-300 rounded-full animate-pulse"></div>
                  <span className="text-yellow-100">Bağlanıyor...</span>
                </div>
              )}
              {callStatus === 'connected' && (
                <div className="flex items-center gap-2 bg-green-500/20 backdrop-blur-md px-4 py-2 rounded-full border border-green-400/30">
                  <div className="w-2 h-2 bg-green-300 rounded-full animate-pulse"></div>
                  <span className="text-green-100">Arama Aktif</span>
                </div>
              )}
            </div>

            {/* Instructions */}
            {callStatus === 'idle' && (
              <div className="mt-6 p-4 bg-white/10 backdrop-blur-md rounded-xl border border-white/20">
                <h3 className="font-bold text-white mb-2 flex items-center gap-2 text-sm drop-shadow">
                  <Sparkles className="w-4 h-4 text-white" />
                  Nasıl Kullanılır
                </h3>
                <ul className="space-y-1.5 text-white/90 text-xs">
                  <li className="flex items-start gap-2">
                    <span className="flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-white text-xs font-bold flex-shrink-0 mt-0.5">1</span>
                    <span>AI asistanı seçin</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-white text-xs font-bold flex-shrink-0 mt-0.5">2</span>
                    <span>"Aramayı Başlat" butonuna tıklayın</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-white text-xs font-bold flex-shrink-0 mt-0.5">3</span>
                    <span>Mikrofon izni verin</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-white text-xs font-bold flex-shrink-0 mt-0.5">4</span>
                    <span>Konuşmaya başlayın</span>
                  </li>
                </ul>
              </div>
            )}
          </div>

          {/* Right Side - Voice Animation & Live Transcript */}
          <div className="bg-white/20 backdrop-blur-xl rounded-2xl shadow-xl border border-white/30 flex flex-col transform transition-all duration-300 hover:shadow-2xl overflow-hidden">
            {/* Voice Animation Section */}
            <div className="p-6 border-b border-white/20">
              {callStatus === 'idle' || callStatus === 'ended' ? (
                <div className="space-y-4">
                  <div className="relative w-32 h-32 mx-auto">
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-400 via-purple-400 to-pink-400 rounded-full blur-xl opacity-30 animate-pulse"></div>
                    <div className="relative w-full h-full bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-full flex items-center justify-center shadow-xl">
                      <Phone className="w-16 h-16 text-white drop-shadow-lg" />
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-base font-bold text-white mb-1 drop-shadow">Hazır</p>
                    <p className="text-white/80 text-xs">AI asistanınız bekliyor</p>
                  </div>
                </div>
              ) : callStatus === 'connecting' ? (
                <div className="space-y-4">
                  <div className="relative w-32 h-32 mx-auto">
                    <div className="absolute inset-0 bg-gradient-to-br from-yellow-400 to-orange-400 rounded-full blur-xl opacity-40 animate-pulse"></div>
                    <div className="relative w-full h-full bg-gradient-to-br from-yellow-500 to-orange-500 rounded-full flex items-center justify-center shadow-xl animate-pulse">
                      <div className="relative">
                        <Phone className="w-16 h-16 text-white drop-shadow-lg" />
                        <div className="absolute -top-1 -right-1 w-4 h-4 bg-white rounded-full animate-ping"></div>
                      </div>
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-base font-bold text-white mb-1 drop-shadow">Bağlanıyor...</p>
                    <p className="text-white/80 text-xs">Lütfen bekleyin</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Voice Wave Animation */}
                  <div className="relative w-full h-32 flex items-center justify-center">
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-400 via-purple-400 to-pink-400 rounded-2xl blur-2xl opacity-20 animate-pulse"></div>
                    <div className="relative flex items-end justify-center gap-1.5 h-24">
                      {[...Array(20)].map((_, i) => {
                        const height = isSpeaking
                          ? Math.random() * 100 + 20
                          : 20 + volume * 100;
                        return (
                          <div
                            key={i}
                            className="w-2 bg-gradient-to-t from-blue-600 via-purple-500 to-pink-500 rounded-full transition-all duration-100 shadow-md"
                            style={{
                              height: `${height}%`,
                              animationDelay: `${i * 0.05}s`,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Status Icons */}
                  <div className="flex items-center justify-center gap-8">
                    <div className={`flex flex-col items-center transition-all duration-300 ${isSpeaking ? 'scale-110' : 'scale-100'}`}>
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-lg transition-all duration-300 ${
                        isSpeaking
                          ? 'bg-gradient-to-br from-blue-500 to-purple-600 scale-110'
                          : 'bg-slate-100'
                      }`}>
                        <Volume2 className={`w-6 h-6 ${isSpeaking ? 'text-white' : 'text-slate-400'}`} />
                      </div>
                      <span className={`text-xs font-semibold mt-2 ${isSpeaking ? 'text-blue-600' : 'text-slate-500'}`}>
                        AI Asistan
                      </span>
                      {isSpeaking && (
                        <span className="text-[10px] text-blue-500 mt-0.5 animate-pulse">Konuşuyor</span>
                      )}
                    </div>

                    <div className="flex-shrink-0">
                      <div className="w-0.5 h-10 bg-gradient-to-b from-slate-200 via-slate-300 to-slate-200 rounded-full"></div>
                    </div>

                    <div className="flex flex-col items-center">
                      <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg relative">
                        <Mic className="w-6 h-6 text-white" />
                        <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-green-400 rounded-full animate-pulse border-2 border-white"></div>
                      </div>
                      <span className="text-xs font-semibold text-green-600 mt-2">Siz</span>
                      <span className="text-[10px] text-green-500 mt-0.5">Dinleniyor</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Live Transcript Section */}
            <div className="flex-1 flex flex-col bg-white/5 backdrop-blur-sm">
              <div className="px-4 py-2 border-b border-white/20">
                <h3 className="font-bold text-white flex items-center gap-2 text-xs drop-shadow">
                  <FormInput className="w-3.5 h-3.5 text-white" />
                  Canlı Konuşma Metni
                </h3>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[200px] max-h-[250px]">
                {callStatus === 'idle' || callStatus === 'ended' ? (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-xs text-white/70">Konuşma başladığında metin burada görünecek</p>
                  </div>
                ) : callStatus === 'connecting' ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <div className="w-8 h-8 border-3 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-2"></div>
                      <p className="text-xs text-white/90">Bağlanıyor...</p>
                    </div>
                  </div>
                ) : (
                  <>
                    {transcript.length === 0 && !currentUserText && !currentAssistantText ? (
                      <div className="flex items-center justify-center h-full">
                        <div className="text-center space-y-2">
                          <Mic className="w-8 h-8 text-white/80 mx-auto animate-pulse" />
                          <p className="text-xs text-white/90">Konuşmaya başlayın...</p>
                        </div>
                      </div>
                    ) : (
                      <>
                        {transcript.map((msg, idx) => (
                          <div key={idx} className={`flex gap-2 animate-fade-in ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] rounded-xl px-3 py-2 shadow-sm ${
                              msg.role === 'user'
                                ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-tr-sm'
                                : 'bg-white/90 backdrop-blur-md text-slate-800 rounded-tl-sm border border-white/30'
                            }`}>
                              <div className="flex items-center gap-1.5 mb-0.5">
                                {msg.role === 'user' ? (
                                  <Mic className="w-2.5 h-2.5" />
                                ) : (
                                  <Volume2 className="w-2.5 h-2.5" />
                                )}
                                <span className="text-[9px] font-semibold opacity-75">
                                  {msg.role === 'user' ? 'Siz' : 'AI'}
                                </span>
                              </div>
                              <p className="text-xs leading-relaxed">{msg.text}</p>
                              <span className="text-[8px] opacity-60 mt-0.5 block">
                                {msg.timestamp.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        ))}

                        {currentUserText && (
                          <div className="flex gap-2 justify-end animate-pulse">
                            <div className="max-w-[85%] rounded-xl px-3 py-2 bg-gradient-to-br from-blue-400 to-blue-500 text-white rounded-tr-sm opacity-70">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <Mic className="w-2.5 h-2.5" />
                                <span className="text-[9px] font-semibold">Siz...</span>
                              </div>
                              <p className="text-xs leading-relaxed">{currentUserText}</p>
                            </div>
                          </div>
                        )}

                        {currentAssistantText && (
                          <div className="flex gap-2 justify-start animate-pulse">
                            <div className="max-w-[85%] rounded-xl px-3 py-2 bg-white/70 backdrop-blur-md text-slate-800 rounded-tl-sm opacity-70 border border-white/30">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <Volume2 className="w-2.5 h-2.5" />
                                <span className="text-[9px] font-semibold">AI...</span>
                              </div>
                              <p className="text-xs leading-relaxed">{currentAssistantText}</p>
                            </div>
                          </div>
                        )}

                        <div ref={transcriptEndRef} />
                      </>
                    )}
                  </>
                )}
              </div>

              {callStatus === 'connected' && (
                <div className="px-3 py-2 border-t border-white/20 bg-white/10 backdrop-blur-md">
                  <div className="flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-1.5 h-1.5 rounded-full ${isSpeaking ? 'bg-blue-400 animate-pulse' : 'bg-green-400 animate-pulse'}`}></div>
                      <span className="text-white/90 font-medium">
                        {isSpeaking ? 'AI konuşuyor' : 'Dinleniyor'}
                      </span>
                    </div>
                    <span className="text-white/70">{transcript.length} mesaj</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Benefits Sidebar - Scrolling One by One */}
        <div className="mt-8">
          <div className="text-center mb-6">
            <h2 className="text-3xl font-bold text-white drop-shadow-lg mb-3">
              AI Agent ile İşinizi Dönüştürün
            </h2>
            <p className="text-white/90 max-w-2xl mx-auto drop-shadow">
              Sesli asistanınız müşterilerinize 7/24 profesyonel hizmet sunarak işletmenizi bir üst seviyeye taşır
            </p>
          </div>

          <div className="relative">
            <div className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 rounded-2xl shadow-2xl p-6 min-h-[140px] flex items-center relative overflow-hidden">
              {/* Decorative background elements */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>

              {benefits.map((benefit, index) => (
                <div
                  key={index}
                  className={`absolute inset-6 flex items-start gap-4 transition-all duration-700 z-10 ${
                    index === currentBenefitIndex
                      ? 'opacity-100 translate-x-0'
                      : index < currentBenefitIndex
                      ? 'opacity-0 -translate-x-full'
                      : 'opacity-0 translate-x-full'
                  }`}
                >
                  <div className="text-5xl flex-shrink-0">{benefit.icon}</div>
                  <div>
                    <h3 className="font-bold text-white mb-2 text-xl drop-shadow">{benefit.title}</h3>
                    <p className="text-white/95 text-base leading-relaxed">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Progress Indicators */}
            <div className="flex justify-center gap-2 mt-4">
              {benefits.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentBenefitIndex(index)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    index === currentBenefitIndex
                      ? 'w-8 bg-white'
                      : 'w-2 bg-white/40 hover:bg-white/60'
                  }`}
                  aria-label={`Go to benefit ${index + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      </main>

      <style>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fade-in {
          animation: fade-in 0.3s ease-out;
        }
      `}</style>

      {/* Floating Form Search Button */}
      <button
        onClick={() => window.open('https://primary-production-4731.up.railway.app/form/10f302cb-8fb2-456b-83bc-a3ebe56f86bf', '_blank')}
        className="fixed bottom-20 right-6 p-4 bg-gradient-to-r from-green-600 to-emerald-500 text-white rounded-full shadow-2xl hover:shadow-3xl transition-all transform hover:scale-110 z-30 flex items-center gap-2"
      >
        <FormInput className="w-6 h-6" />
        <span className="font-bold pr-2">Form Araması</span>
      </button>
    </div>
  );
}
