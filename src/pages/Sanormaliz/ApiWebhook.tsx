import { useState, useEffect } from 'react';
import { Webhook, Copy, CheckCircle2, Key, RefreshCw, Loader2, Code, Zap, Activity, Clock, ToggleLeft, ToggleRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function ApiWebhook() {
  const [apiKey, setApiKey] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [webhookCallbackUrl, setWebhookCallbackUrl] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recentCalls, setRecentCalls] = useState<any[]>([]);

  const baseUrl = import.meta.env.VITE_SUPABASE_URL;

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', session.user.id)
        .maybeSingle();

      if (profile?.tenant_id) {
        const { data: tenant } = await supabase
          .from('tenants')
          .select('normalization_webhook_url, normalization_webhook_enabled')
          .eq('id', profile.tenant_id)
          .maybeSingle();

        if (tenant) {
          setWebhookCallbackUrl(tenant.normalization_webhook_url || '');
          setWebhookEnabled(tenant.normalization_webhook_enabled || false);
        }
      }

      const { data: keys } = await supabase
        .from('api_keys')
        .select('key_value')
        .eq('user_id', session.user.id)
        .eq('service', 'normalization')
        .maybeSingle();

      if (keys?.key_value) {
        setApiKey(keys.key_value);
      }

      const { data: logs } = await supabase
        .from('normalization_sessions')
        .select('id, title, source, created_at, error_count, processing_time_ms')
        .eq('source', 'api')
        .order('created_at', { ascending: false })
        .limit(10);

      setRecentCalls(logs || []);
    } catch {} finally {
      setLoading(false);
    }
  };

  const generateApiKey = async () => {
    const newKey = 'snorm_' + Array.from(crypto.getRandomValues(new Uint8Array(24)))
      .map(b => b.toString(16).padStart(2, '0')).join('');
    setApiKey(newKey);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    await supabase.from('api_keys').upsert({
      user_id: session.user.id,
      service: 'normalization',
      key_value: newKey,
      created_at: new Date().toISOString(),
    }, { onConflict: 'user_id,service' });
  };

  const saveWebhookSettings = async () => {
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', session.user.id)
        .maybeSingle();

      if (profile?.tenant_id) {
        await supabase.from('tenants').update({
          normalization_webhook_url: webhookCallbackUrl,
          normalization_webhook_enabled: webhookEnabled,
        }).eq('id', profile.tenant_id);
      }
    } catch {} finally {
      setSaving(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const endpointUrl = `${baseUrl}/functions/v1/normalize-turkish-text`;

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">API & Webhook</h1>
        <p className="text-slate-500 text-sm mt-1">Diger sistemlerden gelen metinleri otomatik normalize edin</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* API Configuration */}
        <div className="space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Key className="w-4 h-4 text-sky-500" />
              API Anahtari
            </h3>
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={apiKey}
                  readOnly
                  placeholder="API anahtari olusturun..."
                  className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-700 focus:outline-none"
                />
                <button
                  onClick={() => copyToClipboard(apiKey, 'apikey')}
                  disabled={!apiKey}
                  className="px-3 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors disabled:opacity-40"
                >
                  {copied === 'apikey' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-slate-500" />}
                </button>
              </div>
              <button
                onClick={generateApiKey}
                className="flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-sm font-medium transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                {apiKey ? 'Yeniden Olustur' : 'API Anahtari Olustur'}
              </button>
            </div>
          </div>

          {/* Endpoint Info */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-500" />
              API Endpoint
            </h3>
            <div className="flex gap-2 mb-3">
              <code className="flex-1 px-3.5 py-2.5 bg-slate-900 text-emerald-400 rounded-xl text-xs font-mono overflow-x-auto">
                POST {endpointUrl}
              </code>
              <button
                onClick={() => copyToClipboard(endpointUrl, 'url')}
                className="px-3 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
              >
                {copied === 'url' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-slate-500" />}
              </button>
            </div>
          </div>

          {/* Webhook Configuration */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <Webhook className="w-4 h-4 text-amber-500" />
                Webhook Ayarlari
              </h3>
              <button
                onClick={() => setWebhookEnabled(!webhookEnabled)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  webhookEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'
                }`}
              >
                {webhookEnabled ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                {webhookEnabled ? 'Aktif' : 'Pasif'}
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">Normalizasyon tamamlandiginda sonuclari otomatik olarak bir URL'ye gonderin</p>
            <input
              value={webhookCallbackUrl}
              onChange={(e) => setWebhookCallbackUrl(e.target.value)}
              placeholder="https://your-service.com/webhook/normalize"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 mb-3"
            />
            <button
              onClick={saveWebhookSettings}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-sm font-medium transition-colors"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Kaydet
            </button>
          </div>
        </div>

        {/* Documentation & Recent Calls */}
        <div className="space-y-5">
          {/* Example Code */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Code className="w-4 h-4 text-sky-500" />
              Ornek Kullanim
            </h3>
            <div className="bg-slate-900 rounded-xl p-4 overflow-x-auto">
              <pre className="text-xs text-slate-300 font-mono leading-relaxed">
{`curl -X POST "${endpointUrl}" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "action": "normalize",
    "text": "bende toplantiya geldim",
    "mode": "basic",
    "source": "api"
  }'`}
              </pre>
            </div>
            <button
              onClick={() => copyToClipboard(`curl -X POST "${endpointUrl}" -H "Authorization: Bearer ${apiKey || 'YOUR_API_KEY'}" -H "Content-Type: application/json" -d '{"action":"normalize","text":"bende toplantiya geldim","mode":"basic","source":"api"}'`, 'curl')}
              className="flex items-center gap-1.5 mt-3 text-xs text-sky-600 hover:text-sky-700 font-medium transition-colors"
            >
              {copied === 'curl' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied === 'curl' ? 'Kopyalandi' : 'Komutu Kopyala'}
            </button>
          </div>

          {/* Recent API Calls */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              Son API Cagrilari
            </h3>
            {recentCalls.length > 0 ? (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {recentCalls.map(call => (
                  <div key={call.id} className="flex items-center gap-3 px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-700 truncate">{call.title || 'API Cagrisi'}</p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" />
                        {new Date(call.created_at).toLocaleString('tr-TR')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-slate-600">{call.error_count} hata</p>
                      <p className="text-[10px] text-slate-400">{call.processing_time_ms}ms</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 text-center py-6">Henuz API cagrisi yapilmamis</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
