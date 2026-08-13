import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Settings as SettingsIcon, Key, Save, Eye, EyeOff } from 'lucide-react';

export function SavatarSettings() {
  const { userProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [showColossyan, setShowColossyan] = useState(false);
  const [showGroq, setShowGroq] = useState(false);
  const [showOpenAI, setShowOpenAI] = useState(false);
  const [showGemini, setShowGemini] = useState(false);
  const [apiKeys, setApiKeys] = useState({
    colossyan_api_key: '',
    groq_api_key: '',
    openai_api_key: '',
    gemini_api_key: '',
  });

  useEffect(() => {
    loadApiKeys();
  }, [userProfile?.tenant_id]);

  const loadApiKeys = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('tenants')
        .select('colossyan_api_key, groq_api_key, openai_api_key, gemini_api_key')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setApiKeys({
          colossyan_api_key: data.colossyan_api_key || '',
          groq_api_key: data.groq_api_key || '',
          openai_api_key: data.openai_api_key || '',
          gemini_api_key: data.gemini_api_key || '',
        });
      }
    } catch (error) {
      console.error('Error loading API keys:', error);
    }
  };

  const handleSave = async () => {
    if (!userProfile?.tenant_id) {
      alert('Tenant ID bulunamadı');
      return;
    }

    try {
      setSaving(true);

      const { error } = await supabase
        .from('tenants')
        .update({
          colossyan_api_key: apiKeys.colossyan_api_key || null,
          groq_api_key: apiKeys.groq_api_key || null,
          openai_api_key: apiKeys.openai_api_key || null,
          gemini_api_key: apiKeys.gemini_api_key || null,
        })
        .eq('id', userProfile.tenant_id);

      if (error) throw error;

      alert('API anahtarları başarıyla kaydedildi!');
    } catch (error: any) {
      console.error('Error saving API keys:', error);
      alert(`Hata: ${error.message || 'API anahtarları kaydedilemedi'}`);
    } finally {
      setSaving(false);
    }
  };

  const isSuperAdmin = userProfile?.role === 'superadmin';

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center space-x-3 mb-8">
        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center">
          <SettingsIcon className="w-7 h-7 text-white" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Ayarlar</h1>
          <p className="text-slate-600 mt-1">API anahtarlarınızı yönetin</p>
        </div>
      </div>

      {!isSuperAdmin && (
        <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <Key className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h3 className="font-semibold text-amber-900 mb-1">Sadece Süper Admin Erişimi</h3>
            <p className="text-sm text-amber-800">
              API anahtarlarını yalnızca Süper Admin rolüne sahip kullanıcılar ekleyebilir ve düzenleyebilir.
              Lütfen sistem yöneticinizle iletişime geçin.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="space-y-8">
          <div>
            <div className="flex items-center space-x-2 mb-6">
              <Key className="w-5 h-5 text-slate-700" />
              <h2 className="text-xl font-bold text-slate-900">API Anahtarları</h2>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Colossyan API Key
                </label>
                <p className="text-sm text-slate-500 mb-3">
                  Avatar videoları oluşturmak için Colossyan API anahtarınızı girin.
                  <a
                    href="https://app.colossyan.com/settings/api-keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-700 ml-1"
                  >
                    API anahtarı alın
                  </a>
                </p>
                <div className="relative">
                  <input
                    type={showColossyan ? 'text' : 'password'}
                    value={apiKeys.colossyan_api_key}
                    onChange={(e) => setApiKeys({ ...apiKeys, colossyan_api_key: e.target.value })}
                    placeholder="Colossyan API anahtarınızı girin"
                    disabled={!isSuperAdmin}
                    className="w-full px-4 py-3 pr-12 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowColossyan(!showColossyan)}
                    disabled={!isSuperAdmin}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 disabled:cursor-not-allowed"
                  >
                    {showColossyan ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Groq API Key
                  <span className="ml-2 text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full">Ultra Hızlı - Önerilen</span>
                </label>
                <p className="text-sm text-slate-500 mb-3">
                  Ultra hızlı AI destekli içerik oluşturma için Groq API anahtarınızı girin. Cömert ücretsiz limit.
                  <a
                    href="https://console.groq.com/keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-700 ml-1"
                  >
                    API anahtarı alın
                  </a>
                </p>
                <div className="relative">
                  <input
                    type={showGroq ? 'text' : 'password'}
                    value={apiKeys.groq_api_key}
                    onChange={(e) => setApiKeys({ ...apiKeys, groq_api_key: e.target.value })}
                    placeholder="Groq API anahtarınızı girin (gsk_...)"
                    disabled={!isSuperAdmin}
                    className="w-full px-4 py-3 pr-12 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGroq(!showGroq)}
                    disabled={!isSuperAdmin}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 disabled:cursor-not-allowed"
                  >
                    {showGroq ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  OpenAI API Key
                  <span className="ml-2 text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full">Alternatif</span>
                </label>
                <p className="text-sm text-slate-500 mb-3">
                  AI destekli içerik oluşturma için OpenAI API anahtarınızı girin.
                  <a
                    href="https://platform.openai.com/api-keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-700 ml-1"
                  >
                    API anahtarı alın
                  </a>
                </p>
                <div className="relative">
                  <input
                    type={showOpenAI ? 'text' : 'password'}
                    value={apiKeys.openai_api_key}
                    onChange={(e) => setApiKeys({ ...apiKeys, openai_api_key: e.target.value })}
                    placeholder="OpenAI API anahtarınızı girin (sk-...)"
                    disabled={!isSuperAdmin}
                    className="w-full px-4 py-3 pr-12 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOpenAI(!showOpenAI)}
                    disabled={!isSuperAdmin}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 disabled:cursor-not-allowed"
                  >
                    {showOpenAI ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Google Gemini API Key
                  <span className="ml-2 text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full">Alternatif</span>
                </label>
                <p className="text-sm text-slate-500 mb-3">
                  AI destekli içerik oluşturma için Google Gemini API anahtarınızı girin.
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-700 ml-1"
                  >
                    API anahtarı alın
                  </a>
                </p>
                <div className="relative">
                  <input
                    type={showGemini ? 'text' : 'password'}
                    value={apiKeys.gemini_api_key}
                    onChange={(e) => setApiKeys({ ...apiKeys, gemini_api_key: e.target.value })}
                    placeholder="Google Gemini API anahtarınızı girin"
                    disabled={!isSuperAdmin}
                    className="w-full px-4 py-3 pr-12 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGemini(!showGemini)}
                    disabled={!isSuperAdmin}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 disabled:cursor-not-allowed"
                  >
                    {showGemini ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200">
            <button
              onClick={handleSave}
              disabled={saving || !isSuperAdmin}
              className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-5 h-5" />
              <span>{saving ? 'Kaydediliyor...' : 'Kaydet'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
