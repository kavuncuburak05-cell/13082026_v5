import { useEffect, useState } from 'react';
import { Key, Save, Eye, EyeOff, ExternalLink, CheckCircle, ChevronDown } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';

export default function APIManagement() {
  const { userProfile } = useAuth();
  const { language } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [openSections, setOpenSections] = useState({
    video: true,
    ai: true,
    voice: true,
    meeting: true,
    analytics: true,
    payment: true,
    field: true,
  });
  const [showKeys, setShowKeys] = useState({
    colossyan: false,
    heygen: false,
    groq: false,
    openai: false,
    gemini: false,
    elevenlabs: false,
    vapi: false,
    vapi_public: false,
    vapi_r2_access: false,
    vapi_r2_secret: false,
    flowise: false,
    hume: false,
    iyzico_api: false,
    iyzico_secret: false,
    teknofix: false,
    recall: false,
  });

  const [apiKeys, setApiKeys] = useState({
    colossyan_api_key: '',
    heygen_api_key: '',
    groq_api_key: '',
    openai_api_key: '',
    gemini_api_key: '',
    elevenlabs_api_key: '',
    vapi_api_key: '',
    vapi_public_key: '',
    vapi_r2_access_key_id: '',
    vapi_r2_secret_access_key: '',
    flowise_api_key: '',
    hume_api_key: '',
    iyzico_api_key: '',
    iyzico_secret_key: '',
    teknofix_api_key: '',
    recall_api_key: '',
  });

  useEffect(() => {
    loadApiKeys();
  }, [userProfile?.tenant_id]);

  const loadApiKeys = async () => {
    if (!userProfile?.tenant_id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('tenants')
        .select('colossyan_api_key, heygen_api_key, groq_api_key, openai_api_key, gemini_api_key, elevenlabs_api_key, vapi_api_key, vapi_public_key, vapi_r2_access_key_id, vapi_r2_secret_access_key, flowise_api_key, hume_api_key, iyzico_api_key, iyzico_secret_key, teknofix_api_key, recall_api_key')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setApiKeys({
          colossyan_api_key: data.colossyan_api_key || '',
          heygen_api_key: data.heygen_api_key || '',
          groq_api_key: data.groq_api_key || '',
          openai_api_key: data.openai_api_key || '',
          gemini_api_key: data.gemini_api_key || '',
          elevenlabs_api_key: data.elevenlabs_api_key || '',
          vapi_api_key: data.vapi_api_key || '',
          vapi_public_key: data.vapi_public_key || '',
          vapi_r2_access_key_id: data.vapi_r2_access_key_id || '',
          vapi_r2_secret_access_key: data.vapi_r2_secret_access_key || '',
          flowise_api_key: data.flowise_api_key || '',
          hume_api_key: data.hume_api_key || '',
          iyzico_api_key: data.iyzico_api_key || '',
          iyzico_secret_key: data.iyzico_secret_key || '',
          teknofix_api_key: data.teknofix_api_key || '',
          recall_api_key: data.recall_api_key || '',
        });
      }
    } catch (error) {
      console.error('Error loading API keys:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!userProfile?.tenant_id) {
      return;
    }

    try {
      setSaving(true);

      const updateData = {
        colossyan_api_key: apiKeys.colossyan_api_key || null,
        heygen_api_key: apiKeys.heygen_api_key || null,
        groq_api_key: apiKeys.groq_api_key || null,
        openai_api_key: apiKeys.openai_api_key || null,
        gemini_api_key: apiKeys.gemini_api_key || null,
        elevenlabs_api_key: apiKeys.elevenlabs_api_key || null,
        vapi_api_key: apiKeys.vapi_api_key || null,
        vapi_public_key: apiKeys.vapi_public_key || null,
        vapi_r2_access_key_id: apiKeys.vapi_r2_access_key_id || null,
        vapi_r2_secret_access_key: apiKeys.vapi_r2_secret_access_key || null,
        flowise_api_key: apiKeys.flowise_api_key || null,
        hume_api_key: apiKeys.hume_api_key || null,
        iyzico_api_key: apiKeys.iyzico_api_key || null,
        iyzico_secret_key: apiKeys.iyzico_secret_key || null,
        teknofix_api_key: apiKeys.teknofix_api_key || null,
        recall_api_key: apiKeys.recall_api_key || null,
      };

      const { error } = await supabase
        .from('tenants')
        .update(updateData)
        .eq('id', userProfile.tenant_id);

      if (error) throw error;

      setSuccessMessage(language === 'tr' ? 'API anahtarları başarıyla kaydedildi!' : 'API keys saved successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error: any) {
      console.error('Error saving API keys:', error);
    } finally {
      setSaving(false);
    }
  };

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const toggleShowKey = (key: keyof typeof showKeys) => {
    setShowKeys(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const renderKeyInput = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    showKey: boolean,
    toggleShow: () => void,
    placeholder: string,
    link?: string
  ) => (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-2">
        <label className="block text-sm font-medium text-slate-700">{label}</label>
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            {language === 'tr' ? 'Nasıl alınır?' : 'How to get?'}
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
      <div className="relative">
        <input
          type={showKey ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-4 py-2.5 pr-12 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <button
          type="button"
          onClick={toggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        >
          {showKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">{language === 'tr' ? 'Yükleniyor...' : 'Loading...'}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center shadow-lg">
              <Key className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                {language === 'tr' ? 'API Yönetimi' : 'API Management'}
              </h1>
              <p className="text-slate-600 mt-1">
                {language === 'tr'
                  ? 'Üçüncü taraf servislerin API anahtarlarını yönetin'
                  : 'Manage API keys for third-party services'}
              </p>
            </div>
          </div>
        </div>

        {successMessage && (
          <div className="mb-6 bg-green-50 border-2 border-green-200 rounded-xl p-4 flex items-center gap-3">
            <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
            <p className="text-green-800 font-medium">{successMessage}</p>
          </div>
        )}

        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => toggleSection('video')}
              className="w-full px-6 py-4 flex items-center justify-between bg-gradient-to-r from-purple-50 to-white border-b border-slate-200 hover:from-purple-100 transition-colors"
            >
              <h2 className="text-xl font-bold text-slate-900">
                {language === 'tr' ? 'Video & Avatar Servisleri' : 'Video & Avatar Services'}
              </h2>
              <ChevronDown
                className={`w-5 h-5 text-slate-600 transition-transform ${
                  openSections.video ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.video && (
              <div className="p-6">
                {renderKeyInput(
                  'Colossyan API Key',
                  apiKeys.colossyan_api_key,
                  (value) => setApiKeys({ ...apiKeys, colossyan_api_key: value }),
                  showKeys.colossyan,
                  () => toggleShowKey('colossyan'),
                  'Colossyan API anahtarınızı girin',
                  'https://www.colossyan.com/api'
                )}
                {renderKeyInput(
                  'HeyGen API Key',
                  apiKeys.heygen_api_key,
                  (value) => setApiKeys({ ...apiKeys, heygen_api_key: value }),
                  showKeys.heygen,
                  () => toggleShowKey('heygen'),
                  'HeyGen API anahtarınızı girin',
                  'https://www.heygen.com/api'
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => toggleSection('ai')}
              className="w-full px-6 py-4 flex items-center justify-between bg-gradient-to-r from-blue-50 to-white border-b border-slate-200 hover:from-blue-100 transition-colors"
            >
              <h2 className="text-xl font-bold text-slate-900">
                {language === 'tr' ? 'AI Model Servisleri' : 'AI Model Services'}
              </h2>
              <ChevronDown
                className={`w-5 h-5 text-slate-600 transition-transform ${
                  openSections.ai ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.ai && (
              <div className="p-6">
                {renderKeyInput(
                  'Groq API Key',
                  apiKeys.groq_api_key,
                  (value) => setApiKeys({ ...apiKeys, groq_api_key: value }),
                  showKeys.groq,
                  () => toggleShowKey('groq'),
                  'Groq API anahtarınızı girin',
                  'https://console.groq.com/keys'
                )}
                {renderKeyInput(
                  'OpenAI API Key',
                  apiKeys.openai_api_key,
                  (value) => setApiKeys({ ...apiKeys, openai_api_key: value }),
                  showKeys.openai,
                  () => toggleShowKey('openai'),
                  'OpenAI API anahtarınızı girin',
                  'https://platform.openai.com/api-keys'
                )}
                {renderKeyInput(
                  'Gemini API Key',
                  apiKeys.gemini_api_key,
                  (value) => setApiKeys({ ...apiKeys, gemini_api_key: value }),
                  showKeys.gemini,
                  () => toggleShowKey('gemini'),
                  'Google Gemini API anahtarınızı girin',
                  'https://makersuite.google.com/app/apikey'
                )}
                {renderKeyInput(
                  'Flowise API Key',
                  apiKeys.flowise_api_key,
                  (value) => setApiKeys({ ...apiKeys, flowise_api_key: value }),
                  showKeys.flowise,
                  () => toggleShowKey('flowise'),
                  'Flowise API anahtarınızı girin',
                  'https://docs.flowiseai.com/'
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => toggleSection('voice')}
              className="w-full px-6 py-4 flex items-center justify-between bg-gradient-to-r from-green-50 to-white border-b border-slate-200 hover:from-green-100 transition-colors"
            >
              <h2 className="text-xl font-bold text-slate-900">
                {language === 'tr' ? 'Ses & Konuşma Servisleri' : 'Voice & Conversation Services'}
              </h2>
              <ChevronDown
                className={`w-5 h-5 text-slate-600 transition-transform ${
                  openSections.voice ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.voice && (
              <div className="p-6">
                {renderKeyInput(
                  'ElevenLabs API Key',
                  apiKeys.elevenlabs_api_key,
                  (value) => setApiKeys({ ...apiKeys, elevenlabs_api_key: value }),
                  showKeys.elevenlabs,
                  () => toggleShowKey('elevenlabs'),
                  'ElevenLabs API anahtarınızı girin',
                  'https://elevenlabs.io/api'
                )}
                {renderKeyInput(
                  'Vapi API Key',
                  apiKeys.vapi_api_key,
                  (value) => setApiKeys({ ...apiKeys, vapi_api_key: value }),
                  showKeys.vapi,
                  () => toggleShowKey('vapi'),
                  'Vapi private API anahtarınızı girin',
                  'https://vapi.ai/'
                )}
                {renderKeyInput(
                  'Vapi Public Key',
                  apiKeys.vapi_public_key,
                  (value) => setApiKeys({ ...apiKeys, vapi_public_key: value }),
                  showKeys.vapi_public,
                  () => toggleShowKey('vapi_public'),
                  'Vapi public anahtarınızı girin',
                  'https://vapi.ai/'
                )}
                <div className="mt-6 mb-3 border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-slate-800 mb-1">
                    {language === 'tr' ? 'Ses Kaydı Erişimi (HIPAA / Özel R2)' : 'Recording Access (HIPAA / Private R2)'}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {language === 'tr'
                      ? 'Vapi hesabınızda HIPAA modu açıksa veya kayıtlar özel bir Cloudflare R2 kovasına yazılıyorsa, ses kaydı çalabilmek için R2 API kimlik bilgilerinizi buraya girin.'
                      : 'If your Vapi account uses HIPAA mode or stores recordings in a private Cloudflare R2 bucket, enter your R2 API credentials here to enable audio playback.'}
                  </p>
                </div>
                {renderKeyInput(
                  'R2 Access Key ID',
                  apiKeys.vapi_r2_access_key_id,
                  (value) => setApiKeys({ ...apiKeys, vapi_r2_access_key_id: value }),
                  showKeys.vapi_r2_access,
                  () => toggleShowKey('vapi_r2_access'),
                  language === 'tr' ? 'R2 Access Key ID girin' : 'Enter R2 Access Key ID',
                  'https://dash.cloudflare.com/?to=/:account/r2/api-tokens'
                )}
                {renderKeyInput(
                  'R2 Secret Access Key',
                  apiKeys.vapi_r2_secret_access_key,
                  (value) => setApiKeys({ ...apiKeys, vapi_r2_secret_access_key: value }),
                  showKeys.vapi_r2_secret,
                  () => toggleShowKey('vapi_r2_secret'),
                  language === 'tr' ? 'R2 Secret Access Key girin' : 'Enter R2 Secret Access Key',
                  'https://dash.cloudflare.com/?to=/:account/r2/api-tokens'
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => toggleSection('analytics')}
              className="w-full px-6 py-4 flex items-center justify-between bg-gradient-to-r from-teal-50 to-white border-b border-slate-200 hover:from-teal-100 transition-colors"
            >
              <h2 className="text-xl font-bold text-slate-900">
                {language === 'tr' ? 'Ses Analizi & Duygu Tanima' : 'Voice Analytics & Emotion'}
              </h2>
              <ChevronDown
                className={`w-5 h-5 text-slate-600 transition-transform ${
                  openSections.analytics ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.analytics && (
              <div className="p-6">
                <div className="mb-4 bg-teal-50 border border-teal-200 rounded-xl p-4">
                  <p className="text-sm text-teal-800">
                    {language === 'tr'
                      ? 'Hume AI, ses tonundan gercek zamanli duygu analizi yapar. Stres, ozguven, enerji ve 48+ duygu boyutunu olcer. API anahtarinizi platform.hume.ai adresinden alabilirsiniz.'
                      : 'Hume AI performs real-time emotion analysis from voice tone. It measures stress, confidence, energy and 48+ emotion dimensions. Get your API key from platform.hume.ai.'}
                  </p>
                </div>
                {renderKeyInput(
                  'Hume AI API Key',
                  apiKeys.hume_api_key,
                  (value) => setApiKeys({ ...apiKeys, hume_api_key: value }),
                  showKeys.hume,
                  () => toggleShowKey('hume'),
                  'Hume AI API anahtarinizi girin',
                  'https://platform.hume.ai/settings/keys'
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => toggleSection('payment')}
              className="w-full px-6 py-4 flex items-center justify-between bg-gradient-to-r from-emerald-50 to-white border-b border-slate-200 hover:from-emerald-100 transition-colors"
            >
              <h2 className="text-xl font-bold text-slate-900">
                {language === 'tr' ? 'Odeme Servisleri' : 'Payment Services'}
              </h2>
              <ChevronDown
                className={`w-5 h-5 text-slate-600 transition-transform ${
                  openSections.payment ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.payment && (
              <div className="p-6">
                <div className="mb-4 bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="text-sm text-amber-800">
                    {language === 'tr'
                      ? 'iyzico API anahtarlarinizi iyzico merchant panelinden alabilirsiniz. Sandbox anahtarlari test ortami, canli anahtarlar uretim ortami icindir.'
                      : 'You can get your iyzico API keys from the iyzico merchant panel. Sandbox keys are for testing, live keys are for production.'}
                  </p>
                </div>
                {renderKeyInput(
                  'iyzico API Key',
                  apiKeys.iyzico_api_key,
                  (value) => setApiKeys({ ...apiKeys, iyzico_api_key: value }),
                  showKeys.iyzico_api,
                  () => toggleShowKey('iyzico_api'),
                  'iyzico API anahtarinizi girin',
                  'https://merchant.iyzipay.com/settings/api-keys'
                )}
                {renderKeyInput(
                  'iyzico Secret Key',
                  apiKeys.iyzico_secret_key,
                  (value) => setApiKeys({ ...apiKeys, iyzico_secret_key: value }),
                  showKeys.iyzico_secret,
                  () => toggleShowKey('iyzico_secret'),
                  'iyzico Secret Key anahtarinizi girin',
                  'https://merchant.iyzipay.com/settings/api-keys'
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => toggleSection('field')}
              className="w-full px-6 py-4 flex items-center justify-between bg-gradient-to-r from-orange-50 to-white border-b border-slate-200 hover:from-orange-100 transition-colors"
            >
              <h2 className="text-xl font-bold text-slate-900">
                {language === 'tr' ? 'Saha Operasyonu Servisleri' : 'Field Operation Services'}
              </h2>
              <ChevronDown
                className={`w-5 h-5 text-slate-600 transition-transform ${
                  openSections.field ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.field && (
              <div className="p-6">
                <div className="mb-4 bg-orange-50 border border-orange-200 rounded-xl p-4">
                  <p className="text-sm text-orange-800">
                    {language === 'tr'
                      ? 'TeknoFix saha API anahtari, kurulum operasyonundaki "Ara" butonundan tetiklenen otomatik cagri servisi icin kullanilir.'
                      : 'The TeknoFix field API key is used for the auto-call service triggered by the "Call" button in the installation operation view.'}
                  </p>
                </div>
                {renderKeyInput(
                  'TeknoFix API Key',
                  apiKeys.teknofix_api_key,
                  (value) => setApiKeys({ ...apiKeys, teknofix_api_key: value }),
                  showKeys.teknofix,
                  () => toggleShowKey('teknofix'),
                  'TeknoFix x-api-key degerini girin',
                )}
              </div>
            )}
          </div>

          {/* Meeting & Recording Services */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
            <button
              onClick={() => setOpenSections(s => ({ ...s, meeting: !s.meeting }))}
              className="w-full flex items-center justify-between p-6 hover:bg-slate-50 transition-colors"
            >
              <h2 className="text-xl font-bold text-slate-900">
                {language === 'tr' ? 'Toplanti & Kayit Servisleri' : 'Meeting & Recording Services'}
              </h2>
              <ChevronDown
                className={`w-5 h-5 text-slate-600 transition-transform ${
                  openSections.meeting ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.meeting && (
              <div className="p-6">
                <div className="mb-4 bg-cyan-50 border border-cyan-200 rounded-xl p-4">
                  <p className="text-sm text-cyan-800">
                    {language === 'tr'
                      ? 'Recall.ai API anahtari, Teams/Zoom/Google Meet toplantilarina otomatik bot gondererek kayit yapmak icin kullanilir. recall.ai adresinden bir hesap olusturup API anahtarinizi alin.'
                      : 'The Recall.ai API key is used to automatically send a bot to Teams/Zoom/Google Meet meetings for recording. Create an account at recall.ai and get your API key.'}
                  </p>
                </div>
                {renderKeyInput(
                  'Recall.ai API Key',
                  apiKeys.recall_api_key,
                  (value) => setApiKeys({ ...apiKeys, recall_api_key: value }),
                  showKeys.recall,
                  () => toggleShowKey('recall'),
                  'Recall.ai Token degerini girin',
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-8 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg font-medium hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Save className="w-5 h-5" />
            {saving
              ? language === 'tr'
                ? 'Kaydediliyor...'
                : 'Saving...'
              : language === 'tr'
              ? 'Değişiklikleri Kaydet'
              : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
