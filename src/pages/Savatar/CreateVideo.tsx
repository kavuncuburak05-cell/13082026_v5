import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Loader2, ArrowLeft, Key, Save, X, Grid2x2 as Grid, List, Play, Mic, Video, FileText, Image as ImageIcon, Palette, User, MessageSquare, Layers, Settings, ChevronDown, ChevronUp } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';

interface ColossyanAvatar {
  avatar_id: string;
  avatar_name: string;
  preview_image_url?: string;
  gender?: string;
  type?: string;
  age?: string;
  ethnicity?: string;
  features?: any;
}

interface ColossyanVoice {
  voice_id: string;
  display_name: string;
  language: string;
  gender?: string;
  style?: string;
  sample?: string;
  isClonedVoice?: boolean;
}

interface Template {
  id: string;
  name: string;
  category: string;
  thumbnail: string;
  description: string;
}

const categories = [
  'All',
  'Communications',
  'Compliance',
  'Conversation',
  'E-Learning',
  'Marketing',
  'Onboarding',
  'Sales',
  'Software'
];

const templates: Template[] = [
  {
    id: '1',
    name: 'Product Launch',
    category: 'Marketing',
    thumbnail: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    description: 'Professional product launch video template'
  },
  {
    id: '2',
    name: 'Training Module',
    category: 'E-Learning',
    thumbnail: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    description: 'Interactive training and learning content'
  },
  {
    id: '3',
    name: 'Company News',
    category: 'Communications',
    thumbnail: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    description: 'Internal communications and updates'
  },
  {
    id: '4',
    name: 'Policy Update',
    category: 'Compliance',
    thumbnail: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
    description: 'Compliance and policy documentation'
  },
  {
    id: '5',
    name: 'Sales Pitch',
    category: 'Sales',
    thumbnail: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    description: 'Engaging sales presentation'
  },
  {
    id: '6',
    name: 'Team Onboarding',
    category: 'Onboarding',
    thumbnail: 'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
    description: 'Welcome new team members'
  },
  {
    id: '7',
    name: 'Feature Demo',
    category: 'Software',
    thumbnail: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
    description: 'Software feature demonstration'
  },
  {
    id: '8',
    name: 'Customer Story',
    category: 'Marketing',
    thumbnail: 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
    description: 'Customer testimonial and success story'
  }
];

export function CreateVideo() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const isSuperAdmin = userProfile?.role === 'superadmin';

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [savingApiKey, setSavingApiKey] = useState(false);

  const [avatars, setAvatars] = useState<ColossyanAvatar[]>([]);
  const [voices, setVoices] = useState<ColossyanVoice[]>([]);

  const [title, setTitle] = useState('');
  const [script, setScript] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<string>('');
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');

  const [colossyanApiKey, setColossyanApiKey] = useState('');
  const [groqApiKey, setGroqApiKey] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [hasGroqKey, setHasGroqKey] = useState(false);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const [showApiSettings, setShowApiSettings] = useState(false);

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showAvatarSelector, setShowAvatarSelector] = useState(false);
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const checkApiKey = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data: tenant } = await supabase
        .from('tenants')
        .select('colossyan_api_key, groq_api_key, gemini_api_key')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (tenant?.colossyan_api_key) {
        setHasApiKey(true);
        setColossyanApiKey(tenant.colossyan_api_key);
      } else {
        setHasApiKey(false);
        setShowApiKeyInput(true);
      }

      if (tenant?.groq_api_key) {
        setHasGroqKey(true);
        setGroqApiKey(tenant.groq_api_key);
      } else {
        setHasGroqKey(false);
      }

      if (tenant?.gemini_api_key) {
        setHasGeminiKey(true);
        setGeminiApiKey(tenant.gemini_api_key);
      } else {
        setHasGeminiKey(false);
      }
    } catch (error) {
      console.error('Error checking API key:', error);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        navigate('/login');
        return;
      }

      await checkApiKey();

      const avatarsUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/list-colossyan-avatars`;
      const avatarsResponse = await fetch(avatarsUrl, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });
      const avatarsData = await avatarsResponse.json();

      if (avatarsData.success && avatarsData.avatars) {
        setAvatars(avatarsData.avatars);
        if (avatarsData.avatars.length > 0 && !selectedAvatar) {
          setSelectedAvatar(avatarsData.avatars[0].avatar_id);
        }
      } else {
        if (!hasApiKey) {
          setShowApiKeyInput(true);
        }
      }

      const voicesUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/list-colossyan-voices`;
      const voicesResponse = await fetch(voicesUrl, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });
      const voicesData = await voicesResponse.json();

      if (voicesData.success && voicesData.voices) {
        const allVoices = voicesData.voices;
        setVoices(allVoices);
        if (allVoices.length > 0 && !selectedVoice) {
          const turkishVoice = allVoices.find((v: ColossyanVoice) =>
            v.language && (v.language.toLowerCase().includes('turkish') || v.language.toLowerCase().includes('tr'))
          );
          setSelectedVoice(turkishVoice ? turkishVoice.voice_id : allVoices[0].voice_id);
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
      setShowApiKeyInput(true);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (!colossyanApiKey.trim() || !userProfile?.tenant_id) {
      alert(language === 'tr' ? 'Lütfen Colossyan API key girin' : 'Please enter Colossyan API key');
      return;
    }

    try {
      setSavingApiKey(true);

      const updateData: any = { colossyan_api_key: colossyanApiKey.trim() };
      if (groqApiKey.trim()) {
        updateData.groq_api_key = groqApiKey.trim();
      }
      if (geminiApiKey.trim()) {
        updateData.gemini_api_key = geminiApiKey.trim();
      }

      const { error } = await supabase
        .from('tenants')
        .update(updateData)
        .eq('id', userProfile.tenant_id);

      if (error) throw error;

      setHasApiKey(true);
      if (groqApiKey.trim()) {
        setHasGroqKey(true);
      }
      if (geminiApiKey.trim()) {
        setHasGeminiKey(true);
      }
      setShowApiKeyInput(false);

      alert(language === 'tr'
        ? '✅ API Anahtarları kaydedildi! Avatarlar ve sesler yükleniyor...'
        : '✅ API Keys saved! Loading avatars and voices...');

      await loadData();
    } catch (error: any) {
      console.error('Error saving API key:', error);
      alert(error.message || (language === 'tr' ? 'API Key kaydedilirken hata oluştu' : 'Error saving API key'));
    } finally {
      setSavingApiKey(false);
    }
  };

  const handleCreateVideo = async () => {
    if (!title || !script || !selectedAvatar || !selectedVoice) {
      alert(language === 'tr' ? 'Lütfen tüm alanları doldurun' : 'Please fill all fields');
      return;
    }

    try {
      setCreating(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const dimensions = {
        '16:9': { width: 1920, height: 1080 },
        '9:16': { width: 1080, height: 1920 },
        '1:1': { width: 1080, height: 1080 },
      };

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-colossyan-video`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          avatar_id: selectedAvatar,
          voice_id: selectedVoice,
          script: script,
          title: title,
          dimension: dimensions[aspectRatio],
        }),
      });

      const result = await response.json();
      console.log('Create video response:', result);

      if (!response.ok || !result.success) {
        const errorMessage = result.error || `Failed to create video (${response.status})`;
        console.error('Video creation failed:', errorMessage);
        throw new Error(errorMessage);
      }

      alert(language === 'tr'
        ? '✅ Video oluşturma başlatıldı! Birkaç dakika içinde hazır olacak.'
        : '✅ Video creation started! It will be ready in a few minutes.');

      navigate('/savatar/videos');
    } catch (error: any) {
      console.error('Error creating video:', error);
      alert(error.message || (language === 'tr' ? 'Video oluşturulurken hata oluştu' : 'Error creating video'));
    } finally {
      setCreating(false);
    }
  };

  const filteredTemplates = selectedCategory === 'All'
    ? templates
    : templates.filter(t => t.category === selectedCategory);

  const selectedAvatarData = avatars.find(a => a.avatar_id === selectedAvatar);
  const selectedVoiceData = voices.find(v => v.voice_id === selectedVoice);

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div>
      <div className="border-b bg-white shadow-sm">
        <div className="max-w-[1800px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/savatar')}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {language === 'tr' ? 'Video Oluştur' : 'Create Video'}
              </h1>
              <p className="text-sm text-slate-500">
                {language === 'tr' ? 'AI ile profesyonel video oluşturun' : 'Create professional videos with AI'}
              </p>
            </div>
          </div>
          <button
            onClick={handleCreateVideo}
            disabled={creating || !title || !script || !selectedAvatar || !selectedVoice}
            className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all shadow-sm"
          >
            {creating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {language === 'tr' ? 'Oluşturuluyor...' : 'Creating...'}
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                {language === 'tr' ? 'Video Oluştur' : 'Generate Video'}
              </>
            )}
          </button>
        </div>
      </div>

      {!hasApiKey && showApiKeyInput && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-[1800px] mx-auto px-6 py-4">
            <div className="flex items-start gap-4">
              <Key className="w-6 h-6 text-amber-600 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="text-lg font-bold text-amber-900 mb-2">
                  {language === 'tr' ? 'Colossyan API Key Gerekli' : 'Colossyan API Key Required'}
                </h3>
                <p className="text-sm text-amber-800 mb-4">
                  {language === 'tr'
                    ? 'Video oluşturmak için Colossyan API key\'inizi eklemeniz gerekiyor.'
                    : 'You need to add your Colossyan API key to create videos.'}
                </p>
                <div className="flex gap-3">
                  <input
                    type="password"
                    value={colossyanApiKey}
                    onChange={(e) => setColossyanApiKey(e.target.value)}
                    placeholder="Colossyan API Key"
                    disabled={!isSuperAdmin}
                    className="flex-1 max-w-md px-4 py-2.5 rounded-lg border-2 border-amber-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                  <button
                    onClick={handleSaveApiKey}
                    disabled={savingApiKey || !colossyanApiKey.trim() || !isSuperAdmin}
                    className="px-6 py-2.5 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all"
                  >
                    {savingApiKey ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {language === 'tr' ? 'Kaydediliyor...' : 'Saving...'}
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        {language === 'tr' ? 'Kaydet' : 'Save'}
                      </>
                    )}
                  </button>
                  <a
                    href="https://app.colossyan.com/account"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-6 py-2.5 bg-white border-2 border-amber-300 text-amber-700 rounded-lg font-semibold hover:bg-amber-50 transition-all"
                  >
                    {language === 'tr' ? 'API Key Al' : 'Get API Key'}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-[1800px] mx-auto px-6 py-12">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <Video className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-slate-900 mb-4">
            {language === 'tr' ? 'Profesyonel Video Studio' : 'Professional Video Studio'}
          </h2>
          <p className="text-lg text-slate-600 mb-8">
            {language === 'tr'
              ? 'Gelişmiş video editörümüzde avatarlar, metinler, görseller ve daha fazlasıyla profesyonel videolar oluşturun.'
              : 'Create professional videos with avatars, text, images and more in our advanced video editor.'}
          </p>

          {/* API Settings Toggle Button */}
          <div className="mb-6">
            <button
              onClick={() => setShowApiSettings(!showApiSettings)}
              className="w-full flex items-center justify-between px-6 py-4 bg-white rounded-xl border-2 border-slate-200 hover:border-slate-300 transition-all"
            >
              <div className="flex items-center gap-3">
                <Settings className="w-5 h-5 text-slate-700" />
                <h3 className="text-lg font-semibold text-slate-900">
                  {language === 'tr' ? 'API Yapılandırması' : 'API Configuration'}
                </h3>
                {!isSuperAdmin && (
                  <span className="px-2 py-1 text-xs font-semibold bg-amber-100 text-amber-700 rounded-full">
                    {language === 'tr' ? 'Sadece Süper Admin' : 'Superadmin Only'}
                  </span>
                )}
              </div>
              {showApiSettings ? (
                <ChevronUp className="w-5 h-5 text-slate-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-slate-500" />
              )}
            </button>
          </div>

          {/* API Settings Collapsible Section */}
          {showApiSettings && (
            <div className="mb-8 space-y-6">
              {/* Superadmin Warning */}
              {!isSuperAdmin && (
                <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4 flex items-start gap-3">
                  <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Key className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-amber-900 mb-1">
                      {language === 'tr' ? 'Sadece Süper Admin Erişimi' : 'Superadmin Access Only'}
                    </h3>
                    <p className="text-sm text-amber-800">
                      {language === 'tr'
                        ? 'API anahtarlarını yalnızca Süper Admin rolüne sahip kullanıcılar ekleyebilir ve düzenleyebilir. Lütfen sistem yöneticinizle iletişime geçin.'
                        : 'Only users with Superadmin role can add and edit API keys. Please contact your system administrator.'}
                    </p>
                  </div>
                </div>
              )}

          {/* API Key Section */}
          <div className="bg-white rounded-xl border-2 border-slate-200 p-6 mb-8 text-left">
            <div className="flex items-center gap-3 mb-4">
              <Key className="w-5 h-5 text-slate-700" />
              <h3 className="text-lg font-semibold text-slate-900">
                {language === 'tr' ? 'Colossyan API Anahtarı' : 'Colossyan API Key'}
              </h3>
            </div>
            <div className="flex gap-3">
              <input
                type={hasApiKey ? "password" : "text"}
                value={colossyanApiKey}
                onChange={(e) => setColossyanApiKey(e.target.value)}
                placeholder={hasApiKey
                  ? '••••••••••••••••'
                  : (language === 'tr' ? 'Colossyan API anahtarınızı girin' : 'Enter your Colossyan API key')}
                disabled={!isSuperAdmin}
                className="flex-1 px-4 py-3 rounded-lg border-2 border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              />
              <button
                onClick={handleSaveApiKey}
                disabled={savingApiKey || !colossyanApiKey.trim() || !isSuperAdmin}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all"
              >
                {savingApiKey ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {language === 'tr' ? 'Kaydediliyor...' : 'Saving...'}
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {language === 'tr' ? 'Kaydet' : 'Save'}
                  </>
                )}
              </button>
              <a
                href="https://app.colossyan.com/account"
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 bg-slate-100 text-slate-700 rounded-lg font-semibold hover:bg-slate-200 transition-all flex items-center gap-2"
              >
                <Key className="w-4 h-4" />
                {language === 'tr' ? 'API Key Al' : 'Get API Key'}
              </a>
            </div>
            {hasApiKey && (
              <p className="text-sm text-green-600 mt-3 flex items-center gap-2">
                <span className="w-2 h-2 bg-green-600 rounded-full"></span>
                {language === 'tr' ? 'API anahtarı aktif' : 'API key is active'}
              </p>
            )}
          </div>

          {/* Groq API Key Section */}
          <div className="bg-white rounded-xl border-2 border-green-200 p-6 mb-8 text-left">
            <div className="flex items-center gap-3 mb-4">
              <Sparkles className="w-5 h-5 text-green-600" />
              <h3 className="text-lg font-semibold text-slate-900">
                {language === 'tr' ? 'Groq API Anahtarı' : 'Groq API Key'}
              </h3>
              <span className="px-2 py-1 text-xs font-semibold bg-green-100 text-green-700 rounded-full">
                {language === 'tr' ? 'Önerilen' : 'Recommended'}
              </span>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              {language === 'tr'
                ? 'Ultra hızlı AI script oluşturma için Groq API anahtarınızı girin. Cömert ücretsiz limit, kotasız kullanım.'
                : 'Enter your Groq API key for ultra-fast AI script generation. Generous free tier, no quota issues.'}
            </p>
            <div className="flex gap-3">
              <input
                type={hasGroqKey ? "password" : "text"}
                value={groqApiKey}
                onChange={(e) => setGroqApiKey(e.target.value)}
                placeholder={hasGroqKey
                  ? '••••••••••••••••'
                  : (language === 'tr' ? 'Groq API anahtarınızı girin (gsk_...)' : 'Enter your Groq API key (gsk_...)')}
                disabled={!isSuperAdmin}
                className="flex-1 px-4 py-3 rounded-lg border-2 border-slate-300 focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              />
              <button
                onClick={handleSaveApiKey}
                disabled={savingApiKey || (!colossyanApiKey.trim() && !groqApiKey.trim()) || !isSuperAdmin}
                className="px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all"
              >
                {savingApiKey ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {language === 'tr' ? 'Kaydediliyor...' : 'Saving...'}
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {language === 'tr' ? 'Kaydet' : 'Save'}
                  </>
                )}
              </button>
              <a
                href="https://console.groq.com/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 bg-slate-100 text-slate-700 rounded-lg font-semibold hover:bg-slate-200 transition-all flex items-center gap-2"
              >
                <Key className="w-4 h-4" />
                {language === 'tr' ? 'API Key Al' : 'Get API Key'}
              </a>
            </div>
            {hasGroqKey && (
              <p className="text-sm text-green-600 mt-3 flex items-center gap-2">
                <span className="w-2 h-2 bg-green-600 rounded-full"></span>
                {language === 'tr' ? 'API anahtarı aktif' : 'API key is active'}
              </p>
            )}
          </div>

          {/* Google Gemini API Key Section */}
          <div className="bg-white rounded-xl border-2 border-slate-200 p-6 mb-8 text-left">
            <div className="flex items-center gap-3 mb-4">
              <Sparkles className="w-5 h-5 text-purple-600" />
              <h3 className="text-lg font-semibold text-slate-900">
                {language === 'tr' ? 'Google Gemini API Anahtarı' : 'Google Gemini API Key'}
              </h3>
              <span className="px-2 py-1 text-xs font-semibold bg-slate-100 text-slate-600 rounded-full">
                {language === 'tr' ? 'Alternatif' : 'Alternative'}
              </span>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              {language === 'tr'
                ? 'AI destekli içerik oluşturma için Google Gemini API anahtarınızı girin.'
                : 'Enter your Google Gemini API key for AI-powered content generation.'}
            </p>
            <div className="flex gap-3">
              <input
                type={hasGeminiKey ? "password" : "text"}
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder={hasGeminiKey
                  ? '••••••••••••••••'
                  : (language === 'tr' ? 'Google Gemini API anahtarınızı girin' : 'Enter your Google Gemini API key')}
                disabled={!isSuperAdmin}
                className="flex-1 px-4 py-3 rounded-lg border-2 border-slate-300 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              />
              <button
                onClick={handleSaveApiKey}
                disabled={savingApiKey || (!colossyanApiKey.trim() && !geminiApiKey.trim()) || !isSuperAdmin}
                className="px-6 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all"
              >
                {savingApiKey ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {language === 'tr' ? 'Kaydediliyor...' : 'Saving...'}
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {language === 'tr' ? 'Kaydet' : 'Save'}
                  </>
                )}
              </button>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 bg-slate-100 text-slate-700 rounded-lg font-semibold hover:bg-slate-200 transition-all flex items-center gap-2"
              >
                <Key className="w-4 h-4" />
                {language === 'tr' ? 'API Key Al' : 'Get API Key'}
              </a>
            </div>
            {hasGeminiKey && (
              <p className="text-sm text-green-600 mt-3 flex items-center gap-2">
                <span className="w-2 h-2 bg-green-600 rounded-full"></span>
                {language === 'tr' ? 'API anahtarı aktif' : 'API key is active'}
              </p>
            )}
          </div>
            </div>
          )}

          <button
            onClick={() => navigate('/savatar/studio')}
            className="inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg text-lg"
          >
            <Sparkles className="w-6 h-6" />
            {language === 'tr' ? 'Video Studio\'yu Aç' : 'Open Video Studio'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
              <User className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              {language === 'tr' ? 'AI Avatar Seçimi' : 'AI Avatar Selection'}
            </h3>
            <p className="text-slate-600">
              {language === 'tr'
                ? 'Çeşitli avatarlar arasından seçim yapın, görünüm ve kalite ayarlarını özelleştirin.'
                : 'Choose from various avatars and customize view and quality settings.'}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
              <MessageSquare className="w-6 h-6 text-purple-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              {language === 'tr' ? 'Gelişmiş Ses Kontrolü' : 'Advanced Voice Control'}
            </h3>
            <p className="text-slate-600">
              {language === 'tr'
                ? 'Ses hızı, ton ve duraklama ayarlarıyla tam kontrol.'
                : 'Full control with voice speed, pitch and pause settings.'}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
              <Layers className="w-6 h-6 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              {language === 'tr' ? 'Çoklu Katman Desteği' : 'Multi-layer Support'}
            </h3>
            <p className="text-slate-600">
              {language === 'tr'
                ? 'Metin, görsel, arka plan ve avatar katmanlarını özgürce düzenleyin.'
                : 'Freely arrange text, image, background and avatar layers.'}
            </p>
          </div>
        </div>
      </div>

      {/* Hidden sections - keep for functionality but don't display */}
      <div className="hidden">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div
                className="relative bg-slate-900 aspect-video flex items-center justify-center overflow-hidden"
                style={{
                  aspectRatio: aspectRatio === '16:9' ? '16/9' : aspectRatio === '9:16' ? '9/16' : '1/1'
                }}
              >
                {selectedAvatarData?.preview_image_url ? (
                  <img
                    src={selectedAvatarData.preview_image_url}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center text-slate-500">
                    <Video className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p>{language === 'tr' ? 'Önizleme' : 'Preview'}</p>
                  </div>
                )}
                <div className="absolute top-4 right-4">
                  <div className="bg-black/50 backdrop-blur-sm px-3 py-1.5 rounded-lg text-white text-sm font-medium">
                    Colossyan Creator
                  </div>
                </div>
                {title && (
                  <div className="absolute bottom-8 left-8 right-8">
                    <h2 className="text-3xl font-bold text-white drop-shadow-lg">
                      {title || (language === 'tr' ? 'Video başlığınızı buraya girin' : 'Enter video title here')}
                    </h2>
                  </div>
                )}
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    {language === 'tr' ? 'Video Başlığı' : 'Video Title'}
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={language === 'tr' ? 'Video başlığınızı buraya girin' : 'Enter video title here'}
                    className="w-full px-4 py-3 rounded-lg border-2 border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-lg"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    {language === 'tr' ? 'Video Script' : 'Video Script'}
                  </label>
                  <textarea
                    value={script}
                    onChange={(e) => setScript(e.target.value)}
                    placeholder={language === 'tr' ? 'Avatarınızın söyleyeceği metni buraya yazın...' : 'Write the script your avatar will say...'}
                    rows={6}
                    className="w-full px-4 py-3 rounded-lg border-2 border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all resize-none"
                  />
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>{script.length} {language === 'tr' ? 'karakter' : 'characters'}</span>
                    <span>{language === 'tr' ? 'Tahmini süre: ~' : 'Estimated duration: ~'}{Math.ceil(script.length / 150)} {language === 'tr' ? 'dakika' : 'min'}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    {language === 'tr' ? 'Şablon Seç' : 'Choose Template'}
                  </label>
                  <button
                    onClick={() => setShowTemplateModal(true)}
                    className="w-full px-4 py-3 rounded-lg border-2 border-slate-200 hover:border-blue-500 transition-all text-left flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                        <Grid className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">
                          {selectedTemplate ? selectedTemplate.name : (language === 'tr' ? 'Şablon Seç' : 'Choose Template')}
                        </p>
                        <p className="text-xs text-slate-500">
                          {selectedTemplate ? selectedTemplate.category : (language === 'tr' ? 'Kategorilerden birini seçin' : 'Select from categories')}
                        </p>
                      </div>
                    </div>
                    <div className="text-blue-600 group-hover:translate-x-1 transition-transform">→</div>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Video className="w-5 h-5 text-blue-600" />
                {language === 'tr' ? 'Avatar Seçimi' : 'Choose Avatar'}
              </h3>
              {selectedAvatarData && (
                <div className="mb-4 p-4 bg-slate-50 rounded-lg">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold">
                      {selectedAvatarData.avatar_name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{selectedAvatarData.avatar_name}</p>
                      <p className="text-xs text-slate-500">{selectedAvatarData.type} • {selectedAvatarData.gender}</p>
                    </div>
                  </div>
                </div>
              )}
              <button
                onClick={() => setShowAvatarSelector(true)}
                className="w-full px-4 py-2.5 bg-blue-50 text-blue-600 rounded-lg font-semibold hover:bg-blue-100 transition-all"
              >
                {language === 'tr' ? 'Avatar Değiştir' : 'Change Avatar'}
              </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Mic className="w-5 h-5 text-blue-600" />
                {language === 'tr' ? 'Ses Seçimi' : 'Choose Voice'}
              </h3>
              {selectedVoiceData && (
                <div className="mb-4 p-4 bg-slate-50 rounded-lg">
                  <p className="font-semibold text-slate-900 mb-1">{selectedVoiceData.display_name}</p>
                  <p className="text-xs text-slate-500">{selectedVoiceData.language} • {selectedVoiceData.gender}</p>
                  {selectedVoiceData.style && (
                    <p className="text-xs text-slate-500 mt-1">Style: {selectedVoiceData.style}</p>
                  )}
                </div>
              )}
              <button
                onClick={() => setShowVoiceSelector(true)}
                className="w-full px-4 py-2.5 bg-blue-50 text-blue-600 rounded-lg font-semibold hover:bg-blue-100 transition-all"
              >
                {language === 'tr' ? 'Ses Değiştir' : 'Change Voice'}
              </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Palette className="w-5 h-5 text-blue-600" />
                {language === 'tr' ? 'Video Formatı' : 'Video Format'}
              </h3>
              <div className="grid grid-cols-3 gap-3">
                {(['16:9', '9:16', '1:1'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    onClick={() => setAspectRatio(ratio)}
                    className={`p-3 rounded-lg border-2 transition-all ${
                      aspectRatio === ratio
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-center">
                      <div className={`mx-auto mb-2 border-2 ${
                        aspectRatio === ratio ? 'border-blue-600' : 'border-slate-300'
                      }`} style={{
                        width: ratio === '9:16' ? '24px' : '40px',
                        height: ratio === '16:9' ? '24px' : '40px'
                      }} />
                      <p className={`text-xs font-semibold ${
                        aspectRatio === ratio ? 'text-blue-600' : 'text-slate-600'
                      }`}>{ratio}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showTemplateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {language === 'tr' ? 'Şablon Seç' : 'Choose Template'}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {language === 'tr' ? 'Video türünüze uygun şablonu seçin' : 'Select a template that fits your video type'}
                </p>
              </div>
              <button
                onClick={() => setShowTemplateModal(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex border-b overflow-x-auto">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-6 py-3 font-medium whitespace-nowrap transition-all border-b-2 ${
                    selectedCategory === category
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(80vh-200px)]">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredTemplates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => {
                      setSelectedTemplate(template);
                      setShowTemplateModal(false);
                    }}
                    className="group relative aspect-video rounded-xl overflow-hidden border-2 border-slate-200 hover:border-blue-500 transition-all"
                  >
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{ background: template.thumbnail }}
                    >
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Play className="w-12 h-12 text-white" />
                      </div>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                      <p className="text-white font-semibold text-sm">{template.name}</p>
                      <p className="text-white/80 text-xs">{template.category}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showAvatarSelector && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold text-slate-900">
                {language === 'tr' ? 'Avatar Seç' : 'Choose Avatar'}
              </h2>
              <button
                onClick={() => setShowAvatarSelector(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(80vh-120px)]">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {avatars.map((avatar) => (
                  <button
                    key={avatar.avatar_id}
                    onClick={() => {
                      setSelectedAvatar(avatar.avatar_id);
                      setShowAvatarSelector(false);
                    }}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      selectedAvatar === avatar.avatar_id
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="aspect-square bg-gradient-to-br from-slate-100 to-slate-200 rounded-lg mb-3 flex items-center justify-center">
                      <span className="text-4xl font-bold text-slate-400">
                        {avatar.avatar_name.charAt(0)}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-900 text-sm mb-1">{avatar.avatar_name}</p>
                    <p className="text-xs text-slate-500">{avatar.type} • {avatar.gender}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showVoiceSelector && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold text-slate-900">
                {language === 'tr' ? 'Ses Seç' : 'Choose Voice'}
              </h2>
              <button
                onClick={() => setShowVoiceSelector(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(80vh-120px)]">
              <div className="space-y-2">
                {voices.map((voice) => (
                  <button
                    key={voice.voice_id}
                    onClick={() => {
                      setSelectedVoice(voice.voice_id);
                      setShowVoiceSelector(false);
                    }}
                    className={`w-full p-4 rounded-xl border-2 transition-all text-left ${
                      selectedVoice === voice.voice_id
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">{voice.display_name}</p>
                        <p className="text-sm text-slate-500">{voice.language} • {voice.gender}</p>
                        {voice.style && (
                          <p className="text-xs text-slate-400 mt-1">Style: {voice.style}</p>
                        )}
                      </div>
                      <Mic className={`w-5 h-5 ${selectedVoice === voice.voice_id ? 'text-blue-600' : 'text-slate-400'}`} />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
