import { useEffect, useState } from 'react';
import { Key, Copy, Trash2, Plus, Eye, EyeOff, CheckCircle, AlertCircle, RefreshCw, Shield, Clock, Activity, FileText, Book } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';

interface APIKey {
  id: string;
  key_name: string;
  key_value: string;
  key_prefix: string;
  description?: string;
  permissions: string[];
  rate_limit: number;
  total_requests: number;
  expires_at: string | null;
  created_at: string;
  last_used_at: string | null;
  is_active: boolean;
}

interface NewKeyData {
  name: string;
  description: string;
  permissions: string[];
  rateLimit: number;
  expiresInDays: number | null;
}

const AVAILABLE_MODULES = [
  { id: 'customers', label: 'Customers', icon: '👥', description: 'Müşteri yönetimi - oluşturma, güncelleme, listeleme' },
  { id: 'agents', label: 'AI Agents', icon: '🤖', description: 'AI agent oluşturma ve yönetimi' },
  { id: 'analytics', label: 'Analytics', icon: '📊', description: 'Analytics verilerini okuma' },
  { id: 'deals', label: 'Deals', icon: '💼', description: 'Satış fırsatları yönetimi' },
  { id: 'tasks', label: 'Tasks', icon: '✓', description: 'Görev yönetimi' },
  { id: 'emails', label: 'Emails', icon: '✉️', description: 'Email kampanyaları' },
  { id: 'pipeline', label: 'Pipeline', icon: '🎯', description: 'Satış pipeline yönetimi' },
  { id: 'activities', label: 'Activities', icon: '📅', description: 'Aktivite yönetimi' },
];

export default function APIKeys() {
  const { userProfile } = useAuth();
  const { language } = useLanguage();
  const [apiKeys, setApiKeys] = useState<APIKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showKey, setShowKey] = useState<{ [key: string]: boolean }>({});
  const [creatingKey, setCreatingKey] = useState(false);
  const [showNewKeyModal, setShowNewKeyModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newGeneratedKey, setNewGeneratedKey] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedKey, setSelectedKey] = useState<APIKey | null>(null);

  const [newKeyData, setNewKeyData] = useState<NewKeyData>({
    name: '',
    description: '',
    permissions: [],
    rateLimit: 100,
    expiresInDays: null,
  });

  useEffect(() => {
    loadAPIKeys();
  }, [userProfile?.tenant_id]);

  const loadAPIKeys = async () => {
    if (!userProfile?.tenant_id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('api_keys')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setApiKeys(data || []);
    } catch (error) {
      console.error('Error loading API keys:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateAPIKey = async () => {
    if (!userProfile?.tenant_id || !newKeyData.name.trim()) {
      setErrorMessage(language === 'tr' ? 'Lütfen bir anahtar adı girin' : 'Please enter a key name');
      setTimeout(() => setErrorMessage(''), 3000);
      return;
    }

    if (newKeyData.permissions.length === 0) {
      setErrorMessage(language === 'tr' ? 'Lütfen en az bir modül izni seçin' : 'Please select at least one module permission');
      setTimeout(() => setErrorMessage(''), 3000);
      return;
    }

    try {
      setCreatingKey(true);
      setErrorMessage('');

      const keyValue = `sk_live_${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`;
      const keyPrefix = keyValue.substring(0, 12);

      const expiresAt = newKeyData.expiresInDays
        ? new Date(Date.now() + newKeyData.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const { data, error } = await supabase
        .from('api_keys')
        .insert({
          tenant_id: userProfile.tenant_id,
          key_name: newKeyData.name.trim(),
          description: newKeyData.description.trim() || null,
          key_value: keyValue,
          key_prefix: keyPrefix,
          permissions: newKeyData.permissions,
          rate_limit: newKeyData.rateLimit,
          expires_at: expiresAt,
          is_active: true,
        })
        .select()
        .single();

      if (error) throw error;

      setNewGeneratedKey(keyValue);
      setShowNewKeyModal(true);
      setShowCreateModal(false);
      setNewKeyData({
        name: '',
        description: '',
        permissions: [],
        rateLimit: 100,
        expiresInDays: null,
      });
      await loadAPIKeys();
    } catch (error: any) {
      console.error('Error creating API key:', error);
      setErrorMessage(language === 'tr' ? `Hata: ${error.message}` : `Error: ${error.message}`);
      setTimeout(() => setErrorMessage(''), 5000);
    } finally {
      setCreatingKey(false);
    }
  };

  const toggleKeyStatus = async (keyId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('api_keys')
        .update({ is_active: !currentStatus })
        .eq('id', keyId);

      if (error) throw error;
      await loadAPIKeys();
    } catch (error) {
      console.error('Error toggling key status:', error);
    }
  };

  const deleteAPIKey = async (keyId: string, keyName: string) => {
    if (!confirm(language === 'tr'
      ? `"${keyName}" anahtarını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.`
      : `Are you sure you want to delete "${keyName}"? This action cannot be undone.`
    )) {
      return;
    }

    try {
      const { error } = await supabase
        .from('api_keys')
        .delete()
        .eq('id', keyId);

      if (error) throw error;
      await loadAPIKeys();
    } catch (error: any) {
      console.error('Error deleting API key:', error);
      setErrorMessage(language === 'tr' ? `Hata: ${error.message}` : `Error: ${error.message}`);
      setTimeout(() => setErrorMessage(''), 5000);
    }
  };

  const copyToClipboard = (text: string, keyId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyId);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const toggleShowKey = (keyId: string) => {
    setShowKey(prev => ({ ...prev, [keyId]: !prev[keyId] }));
  };

  const togglePermission = (moduleId: string) => {
    setNewKeyData(prev => ({
      ...prev,
      permissions: prev.permissions.includes(moduleId)
        ? prev.permissions.filter(p => p !== moduleId)
        : [...prev.permissions, moduleId]
    }));
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isExpired = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600">
            {language === 'tr' ? 'Yükleniyor...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-3">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-sky-600 to-cyan-500 flex items-center justify-center shadow-lg">
              <Key className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                {language === 'tr' ? 'API Anahtarları' : 'API Keys'}
              </h1>
              <p className="text-slate-600 mt-1">
                {language === 'tr'
                  ? 'SAIPATHS API entegrasyonları için anahtarlarınızı yönetin'
                  : 'Manage your keys for SAIPATHS API integrations'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg hover:from-blue-700 hover:to-cyan-700 transition-all shadow-lg hover:shadow-xl font-semibold"
          >
            <Plus className="w-5 h-5" />
            {language === 'tr' ? 'Yeni Anahtar' : 'New Key'}
          </button>
        </div>

        {errorMessage && (
          <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6 flex items-start gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-red-900 mb-1">
                {language === 'tr' ? 'Hata' : 'Error'}
              </h3>
              <p className="text-sm text-red-800">{errorMessage}</p>
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4 mb-6">
          <div className="bg-white border-2 border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <Shield className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-slate-900">
                {language === 'tr' ? 'Güvenlik' : 'Security'}
              </h3>
            </div>
            <p className="text-sm text-slate-600">
              {language === 'tr'
                ? 'API anahtarlarınızı güvenli tutun ve asla herkese açık paylaşmayın.'
                : 'Keep your API keys secure and never share them publicly.'}
            </p>
          </div>

          <div className="bg-white border-2 border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <Book className="w-5 h-5 text-green-600" />
              <h3 className="font-bold text-slate-900">
                {language === 'tr' ? 'Dokümantasyon' : 'Documentation'}
              </h3>
            </div>
            <a
              href="/admin/api-management"
              className="text-sm text-blue-600 hover:text-blue-700 underline"
            >
              {language === 'tr' ? 'API dokümantasyonunu görüntüle' : 'View API documentation'}
            </a>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
            <h2 className="text-xl font-bold text-slate-900">
              {language === 'tr' ? 'API Anahtarları' : 'API Keys'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {language === 'tr' ? `${apiKeys.length} anahtar mevcut` : `${apiKeys.length} keys available`}
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {apiKeys.length === 0 ? (
              <div className="p-12 text-center">
                <Key className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  {language === 'tr' ? 'Henüz API Anahtarı Yok' : 'No API Keys Yet'}
                </h3>
                <p className="text-slate-600 mb-4">
                  {language === 'tr'
                    ? 'Başlamak için yeni bir API anahtarı oluşturun'
                    : 'Create a new API key to get started'}
                </p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
                >
                  <Plus className="w-5 h-5" />
                  {language === 'tr' ? 'İlk Anahtarı Oluştur' : 'Create First Key'}
                </button>
              </div>
            ) : (
              apiKeys.map((key) => (
                <div key={key.id} className="p-6 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-slate-900">{key.key_name}</h3>
                        {key.is_active && !isExpired(key.expires_at) ? (
                          <span className="flex items-center gap-1 text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">
                            <CheckCircle className="w-3 h-3" />
                            {language === 'tr' ? 'Aktif' : 'Active'}
                          </span>
                        ) : isExpired(key.expires_at) ? (
                          <span className="flex items-center gap-1 text-xs px-2 py-1 bg-red-100 text-red-700 rounded-full">
                            <Clock className="w-3 h-3" />
                            {language === 'tr' ? 'Süresi Doldu' : 'Expired'}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded-full">
                            <AlertCircle className="w-3 h-3" />
                            {language === 'tr' ? 'Devre Dışı' : 'Disabled'}
                          </span>
                        )}
                      </div>
                      {key.description && (
                        <p className="text-sm text-slate-600 mb-2">{key.description}</p>
                      )}
                      <div className="flex flex-wrap gap-2 mb-2">
                        {key.permissions && key.permissions.length > 0 ? (
                          key.permissions.map(perm => {
                            const module = AVAILABLE_MODULES.find(m => m.id === perm);
                            return (
                              <span key={perm} className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                                {module?.icon} {module?.label || perm}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded">
                            {language === 'tr' ? 'İzin yok' : 'No permissions'}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                        <div className="flex items-center gap-1">
                          <Activity className="w-4 h-4" />
                          <span>{key.total_requests || 0} {language === 'tr' ? 'istek' : 'requests'}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          <span>{key.rate_limit || 100}/dk</span>
                        </div>
                        <span>{language === 'tr' ? 'Oluşturulma:' : 'Created:'} {formatDate(key.created_at)}</span>
                        {key.expires_at && (
                          <span className={isExpired(key.expires_at) ? 'text-red-600 font-medium' : ''}>
                            {language === 'tr' ? 'Sona erme:' : 'Expires:'} {formatDate(key.expires_at)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedKey(key)}
                        className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg font-medium transition-colors"
                      >
                        {language === 'tr' ? 'Detaylar' : 'Details'}
                      </button>
                      <button
                        onClick={() => toggleKeyStatus(key.id, key.is_active)}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                          key.is_active
                            ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                            : 'bg-green-100 text-green-700 hover:bg-green-200'
                        }`}
                      >
                        {key.is_active
                          ? (language === 'tr' ? 'Devre Dışı' : 'Disable')
                          : (language === 'tr' ? 'Etkinleştir' : 'Enable')}
                      </button>
                      <button
                        onClick={() => deleteAPIKey(key.id, key.key_name)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showKey[key.id] ? 'text' : 'password'}
                        value={key.key_value}
                        readOnly
                        className="w-full px-4 py-3 pr-24 border border-slate-300 rounded-lg bg-slate-50 font-mono text-sm"
                      />
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                        <button
                          onClick={() => toggleShowKey(key.id)}
                          className="p-2 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                          {showKey[key.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => copyToClipboard(key.key_value, key.id)}
                          className="p-2 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                          {copiedKey === key.id ? (
                            <CheckCircle className="w-4 h-4 text-green-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-8 my-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">
              {language === 'tr' ? 'Yeni API Anahtarı Oluştur' : 'Create New API Key'}
            </h2>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  {language === 'tr' ? 'Anahtar Adı' : 'Key Name'} *
                </label>
                <input
                  type="text"
                  value={newKeyData.name}
                  onChange={(e) => setNewKeyData({ ...newKeyData, name: e.target.value })}
                  placeholder={language === 'tr' ? 'örn: Production API Key' : 'e.g., Production API Key'}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  {language === 'tr' ? 'Açıklama' : 'Description'}
                </label>
                <textarea
                  value={newKeyData.description}
                  onChange={(e) => setNewKeyData({ ...newKeyData, description: e.target.value })}
                  placeholder={language === 'tr' ? 'Bu anahtar ne için kullanılacak?' : 'What will this key be used for?'}
                  rows={3}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-3">
                  {language === 'tr' ? 'Modül İzinleri' : 'Module Permissions'} *
                </label>
                <div className="grid sm:grid-cols-2 gap-3">
                  {AVAILABLE_MODULES.map(module => (
                    <button
                      key={module.id}
                      onClick={() => togglePermission(module.id)}
                      className={`text-left p-4 border-2 rounded-lg transition-all ${
                        newKeyData.permissions.includes(module.id)
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-lg ${
                          newKeyData.permissions.includes(module.id) ? 'bg-blue-100' : 'bg-slate-100'
                        }`}>
                          {module.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-slate-900 mb-1">{module.label}</div>
                          <div className="text-xs text-slate-600">{module.description}</div>
                        </div>
                        {newKeyData.permissions.includes(module.id) && (
                          <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    {language === 'tr' ? 'Rate Limit (istek/dakika)' : 'Rate Limit (requests/min)'}
                  </label>
                  <input
                    type="number"
                    value={newKeyData.rateLimit}
                    onChange={(e) => setNewKeyData({ ...newKeyData, rateLimit: parseInt(e.target.value) || 100 })}
                    min="10"
                    max="10000"
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    {language === 'tr' ? 'Geçerlilik Süresi (gün)' : 'Expiration (days)'}
                  </label>
                  <select
                    value={newKeyData.expiresInDays || ''}
                    onChange={(e) => setNewKeyData({ ...newKeyData, expiresInDays: e.target.value ? parseInt(e.target.value) : null })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">{language === 'tr' ? 'Süresiz' : 'Never'}</option>
                    <option value="7">7 {language === 'tr' ? 'gün' : 'days'}</option>
                    <option value="30">30 {language === 'tr' ? 'gün' : 'days'}</option>
                    <option value="90">90 {language === 'tr' ? 'gün' : 'days'}</option>
                    <option value="365">365 {language === 'tr' ? 'gün' : 'days'}</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setNewKeyData({
                    name: '',
                    description: '',
                    permissions: [],
                    rateLimit: 100,
                    expiresInDays: null,
                  });
                }}
                className="flex-1 px-6 py-3 border-2 border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-semibold"
              >
                {language === 'tr' ? 'İptal' : 'Cancel'}
              </button>
              <button
                onClick={generateAPIKey}
                disabled={creatingKey || !newKeyData.name.trim() || newKeyData.permissions.length === 0}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg hover:from-blue-700 hover:to-cyan-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed font-semibold flex items-center justify-center gap-2"
              >
                {creatingKey ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    {language === 'tr' ? 'Oluşturuluyor...' : 'Creating...'}
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5" />
                    {language === 'tr' ? 'Oluştur' : 'Create'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showNewKeyModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 bg-green-100 rounded-xl flex items-center justify-center">
                <CheckCircle className="w-7 h-7 text-green-600" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {language === 'tr' ? 'API Anahtarı Oluşturuldu!' : 'API Key Created!'}
                </h2>
                <p className="text-slate-600">
                  {language === 'tr'
                    ? 'Bu anahtarı güvenli bir yerde saklayın. Bir daha göremezsiniz.'
                    : 'Save this key securely. You will not see it again.'}
                </p>
              </div>
            </div>

            <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4 mb-6">
              <p className="text-sm text-amber-900">
                <strong>{language === 'tr' ? 'Önemli:' : 'Important:'}</strong>{' '}
                {language === 'tr'
                  ? 'Bu anahtarı kopyalayın ve güvenli bir yerde saklayın. Bu pencereyi kapattıktan sonra tekrar göremeyeceksiniz.'
                  : 'Copy this key and store it securely. You won\'t be able to see it again after closing this window.'}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 mb-6">
              <label className="text-sm font-semibold text-slate-700 mb-2 block">
                {language === 'tr' ? 'Yeni API Anahtarınız' : 'Your New API Key'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newGeneratedKey}
                  readOnly
                  className="flex-1 px-4 py-3 border border-slate-300 rounded-lg bg-white font-mono text-sm"
                />
                <button
                  onClick={() => copyToClipboard(newGeneratedKey, 'new')}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 font-semibold"
                >
                  {copiedKey === 'new' ? (
                    <>
                      <CheckCircle className="w-5 h-5" />
                      {language === 'tr' ? 'Kopyalandı!' : 'Copied!'}
                    </>
                  ) : (
                    <>
                      <Copy className="w-5 h-5" />
                      {language === 'tr' ? 'Kopyala' : 'Copy'}
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => {
                  setShowNewKeyModal(false);
                  setNewGeneratedKey('');
                }}
                className="px-6 py-3 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors font-semibold"
              >
                {language === 'tr' ? 'Anladım, Kapat' : 'I Understand, Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedKey && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">{selectedKey.key_name}</h2>

            {selectedKey.description && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-slate-700 mb-2">
                  {language === 'tr' ? 'Açıklama' : 'Description'}
                </h3>
                <p className="text-slate-600">{selectedKey.description}</p>
              </div>
            )}

            <div className="mb-6">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">
                {language === 'tr' ? 'İzinler' : 'Permissions'}
              </h3>
              <div className="grid sm:grid-cols-2 gap-2">
                {selectedKey.permissions && selectedKey.permissions.length > 0 ? (
                  selectedKey.permissions.map(perm => {
                    const module = AVAILABLE_MODULES.find(m => m.id === perm);
                    return (
                      <div key={perm} className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg">
                        <span className="text-lg">{module?.icon}</span>
                        <span className="text-sm font-medium text-slate-900">{module?.label || perm}</span>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-slate-500 col-span-2">{language === 'tr' ? 'İzin yok' : 'No permissions'}</p>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mb-6">
              <div className="p-4 bg-slate-50 rounded-lg">
                <div className="text-sm text-slate-600 mb-1">
                  {language === 'tr' ? 'Toplam İstek' : 'Total Requests'}
                </div>
                <div className="text-2xl font-bold text-slate-900">{selectedKey.total_requests || 0}</div>
              </div>
              <div className="p-4 bg-slate-50 rounded-lg">
                <div className="text-sm text-slate-600 mb-1">Rate Limit</div>
                <div className="text-2xl font-bold text-slate-900">{selectedKey.rate_limit || 100}/dk</div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedKey(null)}
                className="px-6 py-3 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors font-semibold"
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
