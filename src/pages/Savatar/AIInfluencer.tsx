import { useState, useEffect, useRef } from 'react';
import { Sparkles, Upload, Image as ImageIcon, Film, Palette, Send, Loader2, CheckCircle2, AlertCircle, Settings, Save, Eye, EyeOff, Ratio, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';

interface FormData {
  characterImage: File | null;
  settingImages: File[];
  itemImage: File | null;
  imageCount: number;
  videoCount: number;
  creativeDirection: string;
  aspectRatio: '9:16' | '16:9';
}

export function AIInfluencer() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const tr = language === 'tr';

  const [form, setForm] = useState<FormData>({
    characterImage: null,
    settingImages: [],
    itemImage: null,
    imageCount: 1,
    videoCount: 0,
    creativeDirection: '',
    aspectRatio: '9:16',
  });

  const [webhookUrl, setWebhookUrl] = useState('');
  const [showWebhookSettings, setShowWebhookSettings] = useState(false);
  const [showWebhookUrl, setShowWebhookUrl] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const characterRef = useRef<HTMLInputElement>(null);
  const settingRef = useRef<HTMLInputElement>(null);
  const itemRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadWebhookUrl();
  }, [userProfile?.tenant_id]);

  const loadWebhookUrl = async () => {
    if (!userProfile?.tenant_id) return;
    const { data } = await supabase
      .from('tenants')
      .select('influencer_webhook_url')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();
    if (data?.influencer_webhook_url) {
      setWebhookUrl(data.influencer_webhook_url);
    }
  };

  const saveWebhookUrl = async () => {
    if (!userProfile?.tenant_id) return;
    setSavingWebhook(true);
    await supabase
      .from('tenants')
      .update({ influencer_webhook_url: webhookUrl.trim() })
      .eq('id', userProfile.tenant_id);
    setSavingWebhook(false);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleSubmit = async () => {
    if (!webhookUrl.trim()) {
      setResult({ success: false, message: tr ? 'Webhook URL ayarlanmamis. Ayarlardan ekleyin.' : 'Webhook URL not configured. Add it in settings.' });
      return;
    }
    if (!form.characterImage) {
      setResult({ success: false, message: tr ? 'Karakter gorseli zorunludur.' : 'Character image is required.' });
      return;
    }
    if (!form.creativeDirection.trim()) {
      setResult({ success: false, message: tr ? 'Yaratici yon zorunludur.' : 'Creative direction is required.' });
      return;
    }

    setSubmitting(true);
    setResult(null);

    try {
      const characterBase64 = await fileToBase64(form.characterImage);
      const settingBase64List = await Promise.all(form.settingImages.map(f => fileToBase64(f)));
      const itemBase64 = form.itemImage ? await fileToBase64(form.itemImage) : null;

      const payload = {
        character_image: characterBase64,
        setting_images: settingBase64List,
        item_image: itemBase64,
        image_count: form.imageCount,
        video_count: form.videoCount,
        creative_direction: form.creativeDirection.trim(),
        aspect_ratio: form.aspectRatio,
        tenant_id: userProfile?.tenant_id,
        user_id: userProfile?.id,
      };

      const response = await fetch(webhookUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setResult({ success: true, message: tr ? 'Islem basariyla tetiklendi! Sonuclar hazir oldugunda bildirilecek.' : 'Process triggered successfully! You will be notified when results are ready.' });
        setForm({
          characterImage: null,
          settingImages: [],
          itemImage: null,
          imageCount: 1,
          videoCount: 0,
          creativeDirection: '',
          aspectRatio: '9:16',
        });
        if (characterRef.current) characterRef.current.value = '';
        if (settingRef.current) settingRef.current.value = '';
        if (itemRef.current) itemRef.current.value = '';
      } else {
        setResult({ success: false, message: tr ? 'Webhook cagirisi basarisiz oldu.' : 'Webhook call failed.' });
      }
    } catch {
      setResult({ success: false, message: tr ? 'Baglanti hatasi olustu.' : 'Connection error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  const removeSettingImage = (index: number) => {
    setForm(prev => ({
      ...prev,
      settingImages: prev.settingImages.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 flex items-center justify-center shadow-lg shadow-rose-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">AI Influencer</h1>
              <p className="text-sm text-slate-500">{tr ? 'Influencer Tasarla' : 'Design Influencer'}</p>
            </div>
          </div>
        </div>
        <button
          onClick={() => setShowWebhookSettings(!showWebhookSettings)}
          className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-medium text-slate-700 transition-colors"
        >
          <Settings className="w-4 h-4" />
          {tr ? 'Webhook Ayarlari' : 'Webhook Settings'}
        </button>
      </div>

      {/* Webhook Settings Panel */}
      {showWebhookSettings && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 animate-in slide-in-from-top-2 duration-200">
          <h3 className="text-sm font-bold text-slate-800 mb-3">{tr ? 'N8N Webhook URL' : 'N8N Webhook URL'}</h3>
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <input
                type={showWebhookUrl ? 'text' : 'password'}
                value={webhookUrl}
                onChange={e => setWebhookUrl(e.target.value)}
                placeholder="https://n8n.example.com/webhook/..."
                className="w-full px-4 py-2.5 pr-10 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
              />
              <button
                onClick={() => setShowWebhookUrl(!showWebhookUrl)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showWebhookUrl ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button
              onClick={saveWebhookUrl}
              disabled={savingWebhook}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
            >
              {savingWebhook ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {tr ? 'Kaydet' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Main Form */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">{tr ? 'Influencer Tasarla' : 'Design Influencer'}</h2>
          <p className="text-sm text-slate-500 mt-1">{tr ? 'Gorsellerinizi yukleyin ve yaratici yonunuzu belirleyin' : 'Upload your images and define your creative direction'}</p>
        </div>

        <div className="p-6 space-y-8">
          {/* Character Image - Required */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
              <div className="w-6 h-6 rounded-lg bg-rose-100 flex items-center justify-center">
                <ImageIcon className="w-3.5 h-3.5 text-rose-600" />
              </div>
              Character Image <span className="text-rose-500">*</span>
            </label>
            <div
              onClick={() => characterRef.current?.click()}
              className={`relative group cursor-pointer border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
                form.characterImage
                  ? 'border-rose-300 bg-rose-50/50'
                  : 'border-slate-200 hover:border-rose-300 hover:bg-rose-50/30'
              }`}
            >
              {form.characterImage ? (
                <div className="flex items-center justify-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-white shadow-sm border border-slate-100 overflow-hidden">
                    <img
                      src={URL.createObjectURL(form.characterImage)}
                      alt="Character"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-medium text-slate-800 truncate max-w-[200px]">{form.characterImage.name}</p>
                    <p className="text-xs text-slate-400">{(form.characterImage.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); setForm(p => ({ ...p, characterImage: null })); if (characterRef.current) characterRef.current.value = ''; }}
                    className="ml-2 p-1.5 rounded-lg bg-slate-100 hover:bg-red-100 text-slate-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-slate-300 mx-auto mb-3 group-hover:text-rose-400 transition-colors" />
                  <p className="text-sm font-medium text-slate-600">{tr ? 'Karakter gorselini yukleyin' : 'Upload character image'}</p>
                  <p className="text-xs text-slate-400 mt-1">{tr ? 'PNG, JPG veya WEBP' : 'PNG, JPG or WEBP'}</p>
                </>
              )}
              <input
                ref={characterRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) setForm(p => ({ ...p, characterImage: file }));
                }}
              />
            </div>
          </div>

          {/* Setting Images - Multiple */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
              <div className="w-6 h-6 rounded-lg bg-amber-100 flex items-center justify-center">
                <Palette className="w-3.5 h-3.5 text-amber-600" />
              </div>
              Setting Image
            </label>
            <div
              onClick={() => settingRef.current?.click()}
              className={`relative group cursor-pointer border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
                form.settingImages.length > 0
                  ? 'border-amber-300 bg-amber-50/50'
                  : 'border-slate-200 hover:border-amber-300 hover:bg-amber-50/30'
              }`}
            >
              {form.settingImages.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {form.settingImages.map((file, idx) => (
                      <div key={idx} className="relative group/item">
                        <div className="w-16 h-16 rounded-xl bg-white shadow-sm border border-slate-100 overflow-hidden">
                          <img src={URL.createObjectURL(file)} alt={`Setting ${idx + 1}`} className="w-full h-full object-cover" />
                        </div>
                        <button
                          onClick={e => { e.stopPropagation(); removeSettingImage(idx); }}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover/item:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400">{tr ? 'Daha fazla eklemek icin tiklayin' : 'Click to add more'}</p>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-slate-300 mx-auto mb-3 group-hover:text-amber-400 transition-colors" />
                  <p className="text-sm font-medium text-slate-600">{tr ? 'Ortam gorsellerini yukleyin' : 'Upload setting images'}</p>
                  <p className="text-xs text-slate-400 mt-1">{tr ? 'Birden fazla dosya secebilirsiniz' : 'You can select multiple files'}</p>
                </>
              )}
              <input
                ref={settingRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={e => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0) setForm(p => ({ ...p, settingImages: [...p.settingImages, ...files] }));
                }}
              />
            </div>
          </div>

          {/* Item Image */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
              <div className="w-6 h-6 rounded-lg bg-sky-100 flex items-center justify-center">
                <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
              </div>
              Item Image
            </label>
            <div
              onClick={() => itemRef.current?.click()}
              className={`relative group cursor-pointer border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
                form.itemImage
                  ? 'border-sky-300 bg-sky-50/50'
                  : 'border-slate-200 hover:border-sky-300 hover:bg-sky-50/30'
              }`}
            >
              {form.itemImage ? (
                <div className="flex items-center justify-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-white shadow-sm border border-slate-100 overflow-hidden">
                    <img
                      src={URL.createObjectURL(form.itemImage)}
                      alt="Item"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-medium text-slate-800 truncate max-w-[200px]">{form.itemImage.name}</p>
                    <p className="text-xs text-slate-400">{(form.itemImage.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); setForm(p => ({ ...p, itemImage: null })); if (itemRef.current) itemRef.current.value = ''; }}
                    className="ml-2 p-1.5 rounded-lg bg-slate-100 hover:bg-red-100 text-slate-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-slate-300 mx-auto mb-3 group-hover:text-sky-400 transition-colors" />
                  <p className="text-sm font-medium text-slate-600">{tr ? 'Urun/Obje gorseli yukleyin' : 'Upload item image'}</p>
                  <p className="text-xs text-slate-400 mt-1">{tr ? 'PNG, JPG veya WEBP' : 'PNG, JPG or WEBP'}</p>
                </>
              )}
              <input
                ref={itemRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) setForm(p => ({ ...p, itemImage: file }));
                }}
              />
            </div>
          </div>

          {/* Numbers Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
                <div className="w-6 h-6 rounded-lg bg-emerald-100 flex items-center justify-center">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                How Many Images <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                value={form.imageCount}
                onChange={e => setForm(p => ({ ...p, imageCount: parseInt(e.target.value) || 0 }))}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-all"
              />
            </div>
            <div>
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
                <div className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center">
                  <Film className="w-3.5 h-3.5 text-blue-600" />
                </div>
                How Many Videos? <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                value={form.videoCount}
                onChange={e => setForm(p => ({ ...p, videoCount: parseInt(e.target.value) || 0 }))}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-all"
              />
            </div>
          </div>

          {/* Creative Direction */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
              <div className="w-6 h-6 rounded-lg bg-fuchsia-100 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-fuchsia-600" />
              </div>
              Creative Direction <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={form.creativeDirection}
              onChange={e => setForm(p => ({ ...p, creativeDirection: e.target.value }))}
              rows={4}
              placeholder={tr ? 'Icerigin yaratici yonunu tarif edin...' : 'Describe the creative direction of the content...'}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none resize-none transition-all"
            />
          </div>

          {/* Aspect Ratio */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
              <div className="w-6 h-6 rounded-lg bg-teal-100 flex items-center justify-center">
                <Ratio className="w-3.5 h-3.5 text-teal-600" />
              </div>
              Aspect Ratio <span className="text-rose-500">*</span>
            </label>
            <div className="flex gap-4">
              {(['9:16', '16:9'] as const).map(ratio => (
                <label
                  key={ratio}
                  className={`flex items-center gap-3 px-5 py-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                    form.aspectRatio === ratio
                      ? 'border-rose-500 bg-rose-50 shadow-sm shadow-rose-500/10'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="aspectRatio"
                    value={ratio}
                    checked={form.aspectRatio === ratio}
                    onChange={() => setForm(p => ({ ...p, aspectRatio: ratio }))}
                    className="sr-only"
                  />
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    form.aspectRatio === ratio ? 'border-rose-500' : 'border-slate-300'
                  }`}>
                    {form.aspectRatio === ratio && <div className="w-2 h-2 rounded-full bg-rose-500" />}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`border border-current rounded-sm ${
                      ratio === '9:16' ? 'w-3 h-5' : 'w-5 h-3'
                    } ${form.aspectRatio === ratio ? 'text-rose-500' : 'text-slate-300'}`} />
                    <span className={`text-sm font-medium ${form.aspectRatio === ratio ? 'text-rose-700' : 'text-slate-600'}`}>
                      {ratio}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <div>
            {result && (
              <div className={`flex items-center gap-2 text-sm ${result.success ? 'text-emerald-600' : 'text-red-600'}`}>
                {result.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {result.message}
              </div>
            )}
          </div>
          <button
            onClick={handleSubmit}
            disabled={submitting || !form.characterImage || !form.creativeDirection.trim()}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-rose-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {tr ? 'Olustur' : 'Generate'}
          </button>
        </div>
      </div>
    </div>
  );
}
