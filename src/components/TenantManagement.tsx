import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Building2, Plus, X, CreditCard as Edit2, Trash2, Check, Settings, Upload, Image as ImageIcon, Gamepad2, Eye, Film } from 'lucide-react';

interface Tenant {
  id: string;
  tenant_code: string;
  tenant_name: string;
  is_active: boolean;
  created_at: string;
  logo_url?: string | null;
  background_image_url?: string | null;
  client_logo_url?: string | null;
  play_background_url?: string | null;
  play_logo_url?: string | null;
  play_video_url?: string | null;
  module_sanalyzer: boolean;
  module_savatar: boolean;
  module_sai_agent: boolean;
  module_saforce: boolean;
  module_sata_miner: boolean;
  module_saliytcs: boolean;
  module_roleplay: boolean;
  show_analysis_results: boolean;
  show_criteria_detail: boolean;
  enable_pii_redaction: boolean;
}

interface User {
  id: string;
  email: string;
  full_name: string | null;
  tenant_id: string;
}

export function TenantManagement() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [changingTenant, setChangingTenant] = useState(false);
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [selectedTenantForModules, setSelectedTenantForModules] = useState<Tenant | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState<string | null>(null);
  const [uploadingBackground, setUploadingBackground] = useState<string | null>(null);
  const [uploadingClientLogo, setUploadingClientLogo] = useState<string | null>(null);
  const [uploadingPlayBackground, setUploadingPlayBackground] = useState<string | null>(null);
  const [uploadingPlayLogo, setUploadingPlayLogo] = useState<string | null>(null);
  const [previewTenant, setPreviewTenant] = useState<Tenant | null>(null);

  const [newTenant, setNewTenant] = useState({
    tenant_code: '',
    tenant_name: '',
    is_active: true,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [tenantsRes, usersRes] = await Promise.all([
        supabase
          .from('tenants')
          .select('id, tenant_code, tenant_name, is_active, created_at, logo_url, background_image_url, client_logo_url, play_background_url, play_logo_url, play_video_url, module_sanalyzer, module_savatar, module_sai_agent, module_saforce, module_sata_miner, module_saliytcs, module_roleplay, show_analysis_results, show_criteria_detail, enable_pii_redaction')
          .order('created_at', { ascending: false }),
        supabase
          .from('user_profiles')
          .select('id, email, full_name, tenant_id')
          .order('created_at', { ascending: false }),
      ]);

      if (tenantsRes.error) throw tenantsRes.error;
      if (usersRes.error) throw usersRes.error;

      setTenants(tenantsRes.data || []);
      setUsers(usersRes.data || []);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreating(true);
      const { error } = await supabase
        .from('tenants')
        .insert([newTenant]);

      if (error) throw error;

      setShowCreateModal(false);
      setNewTenant({ tenant_code: '', tenant_name: '', is_active: true });
      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Tenant oluşturulurken hata oluştu');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateTenant = async (tenantId: string, updates: Partial<Tenant>) => {
    try {
      const { error } = await supabase
        .from('tenants')
        .update(updates)
        .eq('id', tenantId);

      if (error) throw error;

      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Tenant güncellenirken hata oluştu');
    }
  };

  const handleDeleteTenant = async (tenantId: string) => {
    try {
      const { error } = await supabase
        .from('tenants')
        .delete()
        .eq('id', tenantId);

      if (error) throw error;

      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Tenant silinirken hata oluştu');
    }
  };

  const handleChangeTenantForUser = async (userId: string, newTenantId: string) => {
    try {
      setChangingTenant(true);
      console.log('Changing tenant:', { userId, newTenantId });

      const { data, error } = await supabase.rpc('update_user_tenant', {
        target_user_id: userId,
        new_tenant_id: newTenantId
      });

      console.log('Update result:', { data, error });
      if (error) throw error;

      setSelectedUser(null);
      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Kullanıcı tenant\'ı değiştirilirken hata oluştu');
    } finally {
      setChangingTenant(false);
    }
  };

  const getUsersByTenant = (tenantId: string) => {
    return users.filter(u => u.tenant_id === tenantId);
  };

  const handleUpdateModulePermissions = async (tenantId: string, modules: any) => {
    try {
      const { error } = await supabase
        .from('tenants')
        .update(modules)
        .eq('id', tenantId);

      if (error) throw error;

      setShowModuleModal(false);
      setSelectedTenantForModules(null);
      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Modül yetkileri güncellenirken hata oluştu');
    }
  };

  const openModuleModal = (tenant: Tenant) => {
    setSelectedTenantForModules(tenant);
    setShowModuleModal(true);
  };

  const handleLogoUpload = async (tenantId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Lütfen bir resim dosyası seçin');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('Logo dosyası 2MB\'dan küçük olmalıdır');
      return;
    }

    try {
      setUploadingLogo(tenantId);

      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;

        const { error } = await supabase
          .from('tenants')
          .update({ logo_url: base64String })
          .eq('id', tenantId);

        if (error) throw error;

        await fetchData();
        setUploadingLogo(null);
      };

      reader.readAsDataURL(file);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Logo yüklenirken hata oluştu');
      setUploadingLogo(null);
    }
  };

  const handleRemoveLogo = async (tenantId: string) => {
    if (!window.confirm('Logoyu kaldırmak istediğinizden emin misiniz?')) return;

    try {
      const { error } = await supabase
        .from('tenants')
        .update({ logo_url: null })
        .eq('id', tenantId);

      if (error) throw error;

      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Logo kaldırılırken hata oluştu');
    }
  };

  const handleBackgroundUpload = async (tenantId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Lütfen bir resim dosyası seçin');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Arkaplan resmi 5MB\'dan küçük olmalıdır');
      return;
    }

    try {
      setUploadingBackground(tenantId);

      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;

        const { error } = await supabase
          .from('tenants')
          .update({ background_image_url: base64String })
          .eq('id', tenantId);

        if (error) throw error;

        await fetchData();
        setUploadingBackground(null);
      };

      reader.readAsDataURL(file);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Arkaplan yüklenirken hata oluştu');
      setUploadingBackground(null);
    }
  };

  const handleRemoveBackground = async (tenantId: string) => {
    if (!window.confirm('Arkaplan resmini kaldırmak istediğinizden emin misiniz?')) return;

    try {
      const { error } = await supabase
        .from('tenants')
        .update({ background_image_url: null })
        .eq('id', tenantId);

      if (error) throw error;

      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Arkaplan kaldırılırken hata oluştu');
    }
  };

  const handleClientLogoUpload = async (tenantId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Lütfen bir resim dosyası seçin');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('Marka logosu 2MB\'dan küçük olmalıdır');
      return;
    }

    try {
      setUploadingClientLogo(tenantId);

      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;

        const { error } = await supabase
          .from('tenants')
          .update({ client_logo_url: base64String })
          .eq('id', tenantId);

        if (error) throw error;

        await fetchData();
        setUploadingClientLogo(null);
      };

      reader.readAsDataURL(file);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Marka logosu yüklenirken hata oluştu');
      setUploadingClientLogo(null);
    }
  };

  const handleRemoveClientLogo = async (tenantId: string) => {
    if (!window.confirm('Marka logosunu kaldırmak istediğinizden emin misiniz?')) return;

    try {
      const { error } = await supabase
        .from('tenants')
        .update({ client_logo_url: null })
        .eq('id', tenantId);

      if (error) throw error;

      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Marka logosu kaldırılırken hata oluştu');
    }
  };

  const handlePlayBackgroundUpload = async (tenantId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Lutfen bir resim dosyasi secin');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Play arkaplan resmi 5MB\'dan kucuk olmalidir');
      return;
    }

    try {
      setUploadingPlayBackground(tenantId);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        const { error } = await supabase
          .from('tenants')
          .update({ play_background_url: base64String })
          .eq('id', tenantId);
        if (error) throw error;
        await fetchData();
        setUploadingPlayBackground(null);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Play arkaplan yuklenirken hata olustu');
      setUploadingPlayBackground(null);
    }
  };

  const handleRemovePlayBackground = async (tenantId: string) => {
    if (!window.confirm('Play arkaplan resmini kaldirmak istediginizden emin misiniz?')) return;
    try {
      const { error } = await supabase
        .from('tenants')
        .update({ play_background_url: null })
        .eq('id', tenantId);
      if (error) throw error;
      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Play arkaplan kaldirilirken hata olustu');
    }
  };

  const handlePlayLogoUpload = async (tenantId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Lutfen bir resim dosyasi secin');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('Play logosu 2MB\'dan kucuk olmalidir');
      return;
    }

    try {
      setUploadingPlayLogo(tenantId);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        const { error } = await supabase
          .from('tenants')
          .update({ play_logo_url: base64String })
          .eq('id', tenantId);
        if (error) throw error;
        await fetchData();
        setUploadingPlayLogo(null);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Play logosu yuklenirken hata olustu');
      setUploadingPlayLogo(null);
    }
  };

  const handleRemovePlayLogo = async (tenantId: string) => {
    if (!window.confirm('Play logosunu kaldirmak istediginizden emin misiniz?')) return;
    try {
      const { error } = await supabase
        .from('tenants')
        .update({ play_logo_url: null })
        .eq('id', tenantId);
      if (error) throw error;
      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Play logosu kaldirilirken hata olustu');
    }
  };

  const modules = [
    { key: 'module_sanalyzer', label: 'Sanalyzer (CV Analiz)', description: 'CV analiz ve değerlendirme modülü' },
    { key: 'module_savatar', label: 'Savatar (Video Avatar)', description: 'AI video avatar oluşturma modülü' },
    { key: 'module_sai_agent', label: 'SAI Agent (AI Asistan)', description: 'Sesli AI asistan modülü' },
    { key: 'module_saforce', label: 'SAForce (CRM)', description: 'Müşteri ilişkileri yönetimi modülü' },
    { key: 'module_sata_miner', label: 'Sata Miner (Veri Madenciliği)', description: 'Web scraping ve veri toplama modülü' },
    { key: 'module_saliytcs', label: 'Saliytcs (Analitik)', description: 'İstatistik ve analiz modülü' },
    { key: 'module_roleplay', label: 'SaiPlay (Eğitim)', description: 'İnteraktif rol yapma eğitim modülü' },
    { key: 'show_analysis_results', label: 'Analiz Sonuçları Göster', description: 'SaiPlay oturum sonuçlarında AI analiz çıktılarını göster/gizle' },
    { key: 'show_criteria_detail', label: 'İletişim Kalite Barları', description: 'Açıklık, Profesyonellik, Yardımcılık, Verimlilik çubuk grafiklerini göster/gizle' },
    { key: 'enable_pii_redaction', label: 'PII/SPI Redaksiyon (Dosya Yükleme)', description: 'Saliytcs ve SaiPlay AI ajan bilgi bankası dosya yüklemelerinde e-posta, telefon, TC kimlik, IBAN, kredi kartı ve IP adreslerini otomatik olarak maskele. KVKK/GDPR uyumluluğu için önerilir.' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-900">Tenant Yönetimi</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>Yeni Tenant</span>
        </button>
      </div>

      <div className="grid gap-6">
        {tenants.map((tenant) => (
          <div key={tenant.id} className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-4">
                <div className="relative">
                  {tenant.logo_url ? (
                    <div className="w-16 h-16 rounded-lg overflow-hidden border-2 border-slate-200 bg-white flex items-center justify-center">
                      <img
                        src={tenant.logo_url}
                        alt={`${tenant.tenant_name} Logo`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className={`w-16 h-16 rounded-lg flex items-center justify-center ${tenant.is_active ? 'bg-blue-100' : 'bg-slate-100'}`}>
                      <Building2 className={`w-8 h-8 ${tenant.is_active ? 'text-blue-600' : 'text-slate-400'}`} />
                    </div>
                  )}
                  {uploadingLogo === tenant.id && (
                    <div className="absolute inset-0 bg-black/50 rounded-lg flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{tenant.tenant_name}</h3>
                  <p className="text-sm text-slate-600">Kod: <span className="font-mono font-semibold">{tenant.tenant_code}</span></p>
                  <div className="flex flex-col gap-2 mt-2">
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleLogoUpload(tenant.id, e)}
                          className="hidden"
                          disabled={uploadingLogo === tenant.id}
                        />
                        <span className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
                          <Upload className="w-3 h-3" />
                          {tenant.logo_url ? 'Logo Değiştir' : 'Logo Yükle'}
                        </span>
                      </label>
                      {tenant.logo_url && (
                        <>
                          <span className="text-slate-300">|</span>
                          <button
                            onClick={() => handleRemoveLogo(tenant.id)}
                            className="text-xs text-red-600 hover:text-red-700 font-medium"
                          >
                            Kaldır
                          </button>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleBackgroundUpload(tenant.id, e)}
                          className="hidden"
                          disabled={uploadingBackground === tenant.id}
                        />
                        <span className="inline-flex items-center gap-1 text-xs text-green-600 hover:text-green-700 font-medium">
                          <ImageIcon className="w-3 h-3" />
                          {tenant.background_image_url ? 'Arkaplan Değiştir' : 'Arkaplan Yükle'}
                        </span>
                      </label>
                      {tenant.background_image_url && (
                        <>
                          <span className="text-slate-300">|</span>
                          <button
                            onClick={() => handleRemoveBackground(tenant.id)}
                            className="text-xs text-red-600 hover:text-red-700 font-medium"
                          >
                            Kaldır
                          </button>
                        </>
                      )}
                      {uploadingBackground === tenant.id && (
                        <span className="text-xs text-slate-500">Yükleniyor...</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleClientLogoUpload(tenant.id, e)}
                          className="hidden"
                          disabled={uploadingClientLogo === tenant.id}
                        />
                        <span className="inline-flex items-center gap-1 text-xs text-purple-600 hover:text-purple-700 font-medium">
                          <Building2 className="w-3 h-3" />
                          {tenant.client_logo_url ? 'Marka Logo Değiştir' : 'Marka Logo Yükle'}
                        </span>
                      </label>
                      {tenant.client_logo_url && (
                        <>
                          <span className="text-slate-300">|</span>
                          <button
                            onClick={() => handleRemoveClientLogo(tenant.id)}
                            className="text-xs text-red-600 hover:text-red-700 font-medium"
                          >
                            Kaldır
                          </button>
                        </>
                      )}
                      {uploadingClientLogo === tenant.id && (
                        <span className="text-xs text-slate-500">Yükleniyor...</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setPreviewTenant(tenant)}
                  className="p-2 text-teal-600 hover:bg-teal-50 rounded-lg transition-colors"
                  title="SaiPlay Giris Ekrani Onizleme"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openModuleModal(tenant)}
                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  title="Modül Yetkileri"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleUpdateTenant(tenant.id, { is_active: !tenant.is_active })}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                    tenant.is_active
                      ? 'bg-green-100 text-green-700 hover:bg-green-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tenant.is_active ? 'Aktif' : 'Pasif'}
                </button>
                <button
                  onClick={() => handleDeleteTenant(tenant.id)}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4">
              <p className="text-sm font-medium text-slate-700 mb-3">
                Kullanıcılar ({getUsersByTenant(tenant.id).length})
              </p>
              <div className="max-h-64 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                {getUsersByTenant(tenant.id).map((user) => (
                  <div key={user.id} className="flex items-center justify-between bg-slate-50 hover:bg-slate-100 px-3 py-2 rounded-lg transition-colors group">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                        <span className="text-white font-semibold text-xs">
                          {user.full_name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{user.full_name || 'Adsız'}</p>
                        <p className="text-xs text-slate-600 truncate">{user.email}</p>
                      </div>
                    </div>
                  </div>
                ))}
                {getUsersByTenant(tenant.id).length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-4">Bu tenant'a ait kullanici bulunmuyor</p>
                )}
              </div>
            </div>

            {tenant.module_roleplay && (
              <div className="border-t border-slate-200 pt-4 mt-4">
                <div className="flex items-center gap-2 mb-3">
                  <Gamepad2 className="w-4 h-4 text-teal-600" />
                  <p className="text-sm font-medium text-slate-700">SaiPlay Portal Ozellestirme</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                    <p className="text-xs font-medium text-slate-600 mb-2">Play Giris Logosu</p>
                    {tenant.play_logo_url ? (
                      <div className="mb-2 bg-white rounded-lg border border-slate-200 p-3 flex items-center justify-center h-20">
                        <img
                          src={tenant.play_logo_url}
                          alt="Play Logo"
                          className="max-h-14 max-w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="mb-2 bg-white rounded-lg border border-dashed border-slate-300 p-3 flex items-center justify-center h-20">
                        <p className="text-xs text-slate-400">Logo yuklenmedi</p>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handlePlayLogoUpload(tenant.id, e)}
                          className="hidden"
                          disabled={uploadingPlayLogo === tenant.id}
                        />
                        <span className="inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-700 font-medium">
                          <Upload className="w-3 h-3" />
                          {tenant.play_logo_url ? 'Degistir' : 'Yukle'}
                        </span>
                      </label>
                      {tenant.play_logo_url && (
                        <>
                          <span className="text-slate-300">|</span>
                          <button
                            onClick={() => handleRemovePlayLogo(tenant.id)}
                            className="text-xs text-red-600 hover:text-red-700 font-medium"
                          >
                            Kaldir
                          </button>
                        </>
                      )}
                      {uploadingPlayLogo === tenant.id && (
                        <span className="text-xs text-slate-500">Yukleniyor...</span>
                      )}
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                    <p className="text-xs font-medium text-slate-600 mb-2">Play Arkaplan Gorseli</p>
                    {tenant.play_background_url ? (
                      <div className="mb-2 rounded-lg border border-slate-200 overflow-hidden h-20">
                        <img
                          src={tenant.play_background_url}
                          alt="Play Arkaplan"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="mb-2 bg-white rounded-lg border border-dashed border-slate-300 p-3 flex items-center justify-center h-20">
                        <p className="text-xs text-slate-400">Arkaplan yuklenmedi</p>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handlePlayBackgroundUpload(tenant.id, e)}
                          className="hidden"
                          disabled={uploadingPlayBackground === tenant.id}
                        />
                        <span className="inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-700 font-medium">
                          <ImageIcon className="w-3 h-3" />
                          {tenant.play_background_url ? 'Degistir' : 'Yukle'}
                        </span>
                      </label>
                      {tenant.play_background_url && (
                        <>
                          <span className="text-slate-300">|</span>
                          <button
                            onClick={() => handleRemovePlayBackground(tenant.id)}
                            className="text-xs text-red-600 hover:text-red-700 font-medium"
                          >
                            Kaldir
                          </button>
                        </>
                      )}
                      {uploadingPlayBackground === tenant.id && (
                        <span className="text-xs text-slate-500">Yukleniyor...</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                  <div className="flex items-center gap-2 mb-2">
                    <Film className="w-3.5 h-3.5 text-sky-600" />
                    <p className="text-xs font-medium text-slate-600">Play Arkaplan Videosu (MP4/WebM URL)</p>
                  </div>
                  <p className="text-[10px] text-slate-400 mb-2">
                    Video URL girildiginde login ekraninda hareketli arkaplan gorunur. Bos birakilirsa animasyonlu gradient efekti kullanilir.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tenant.play_video_url || ''}
                      onChange={(e) => {
                        const updated = { ...tenant, play_video_url: e.target.value || null };
                        setTenants(prev => prev.map(t => t.id === tenant.id ? updated : t));
                      }}
                      placeholder="https://example.com/background.mp4"
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                    />
                    <button
                      onClick={() => handleUpdateTenant(tenant.id, { play_video_url: tenant.play_video_url || null } as any)}
                      className="px-3 py-2 bg-sky-600 text-white rounded-lg text-xs font-medium hover:bg-sky-700 transition-colors"
                    >
                      Kaydet
                    </button>
                    {tenant.play_video_url && (
                      <button
                        onClick={() => {
                          handleUpdateTenant(tenant.id, { play_video_url: null } as any);
                          setTenants(prev => prev.map(t => t.id === tenant.id ? { ...t, play_video_url: null } : t));
                        }}
                        className="px-3 py-2 border border-red-200 text-red-600 rounded-lg text-xs font-medium hover:bg-red-50 transition-colors"
                      >
                        Kaldir
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-[10px] text-slate-400 mt-2">
                  Giris linki: <span className="font-mono text-slate-500">/play/{tenant.tenant_code}/login</span>
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Kullanıcı Tenant Değiştir</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Kullanıcı Seç</label>
            <select
              value={selectedUser || ''}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Kullanıcı seçin...</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.full_name || 'Adsız'} - {user.email}
                </option>
              ))}
            </select>
          </div>

          {selectedUser && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Yeni Tenant</label>
              <div className="grid grid-cols-2 gap-3">
                {tenants.filter(t => t.is_active).map((tenant) => (
                  <button
                    key={tenant.id}
                    onClick={() => handleChangeTenantForUser(selectedUser, tenant.id)}
                    disabled={changingTenant}
                    className="flex items-center justify-between px-4 py-3 border-2 border-slate-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all disabled:opacity-50"
                  >
                    <div className="text-left">
                      <p className="font-medium text-slate-900">{tenant.tenant_name}</p>
                      <p className="text-xs text-slate-600 font-mono">{tenant.tenant_code}</p>
                    </div>
                    <Building2 className="w-5 h-5 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showModuleModal && selectedTenantForModules && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-2xl font-bold text-slate-900">Modül Yetkileri</h3>
                <p className="text-sm text-slate-600 mt-1">{selectedTenantForModules.tenant_name}</p>
              </div>
              <button
                onClick={() => {
                  setShowModuleModal(false);
                  setSelectedTenantForModules(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              {modules.map((module) => (
                <div key={module.key} className="flex items-start space-x-3 p-4 border border-slate-200 rounded-lg hover:border-blue-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={selectedTenantForModules[module.key as keyof Tenant] as boolean}
                    onChange={(e) => {
                      setSelectedTenantForModules({
                        ...selectedTenantForModules,
                        [module.key]: e.target.checked
                      });
                    }}
                    className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500 mt-0.5"
                  />
                  <div className="flex-1">
                    <label className="text-sm font-medium text-slate-900 cursor-pointer">
                      {module.label}
                    </label>
                    <p className="text-xs text-slate-600 mt-1">{module.description}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex space-x-3 pt-6 mt-6 border-t">
              <button
                type="button"
                onClick={() => {
                  setShowModuleModal(false);
                  setSelectedTenantForModules(null);
                }}
                className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
              >
                İptal
              </button>
              <button
                onClick={() => {
                  const moduleUpdates = modules.reduce((acc, mod) => {
                    acc[mod.key] = selectedTenantForModules[mod.key as keyof Tenant];
                    return acc;
                  }, {} as any);
                  handleUpdateModulePermissions(selectedTenantForModules.id, moduleUpdates);
                }}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold text-slate-900">Yeni Tenant Oluştur</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleCreateTenant} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Tenant Kodu *
                </label>
                <input
                  type="text"
                  required
                  value={newTenant.tenant_code}
                  onChange={(e) => setNewTenant({ ...newTenant, tenant_code: e.target.value.toLowerCase().replace(/\s/g, '') })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
                  placeholder="ornek-tenant"
                />
                <p className="text-xs text-slate-500 mt-1">Küçük harf, tire ve sayı kullanılabilir</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Tenant Adı *
                </label>
                <input
                  type="text"
                  required
                  value={newTenant.tenant_name}
                  onChange={(e) => setNewTenant({ ...newTenant, tenant_name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Örnek Şirket"
                />
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={newTenant.is_active}
                  onChange={(e) => setNewTenant({ ...newTenant, is_active: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                />
                <label className="text-sm text-slate-700">Aktif olarak oluştur</label>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {creating ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewTenant && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="relative w-full max-w-4xl">
            <button
              onClick={() => setPreviewTenant(null)}
              className="absolute -top-10 right-0 text-white/70 hover:text-white flex items-center gap-1 text-sm"
            >
              <X className="w-4 h-4" /> Kapat
            </button>
            <div className="rounded-2xl overflow-hidden shadow-2xl border border-white/10">
              <div
                className="min-h-[500px] flex items-center justify-center px-4 relative overflow-hidden"
                style={{
                  background: previewTenant.play_background_url
                    ? `url(${previewTenant.play_background_url}) center/cover no-repeat`
                    : '#0f172a',
                }}
              >
                {previewTenant.play_background_url && (
                  <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
                )}
                {!previewTenant.play_background_url && (
                  <div className="absolute inset-0 overflow-hidden">
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-sky-500/8 to-transparent rounded-full blur-3xl" />
                    <div className="absolute bottom-0 left-0 w-[600px] h-[300px] bg-gradient-to-t from-teal-500/5 to-transparent rounded-full blur-3xl" />
                  </div>
                )}

                <div className="relative max-w-[420px] w-full">
                  <div className="text-center mb-8">
                    {previewTenant.play_logo_url ? (
                      <div className="inline-flex items-center justify-center bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10 mb-4">
                        <img
                          src={previewTenant.play_logo_url}
                          alt={previewTenant.tenant_name}
                          className="h-12 w-auto max-w-[200px] object-contain"
                        />
                      </div>
                    ) : previewTenant.client_logo_url || previewTenant.logo_url ? (
                      <div className="inline-flex items-center justify-center bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10 mb-4">
                        <img
                          src={previewTenant.client_logo_url || previewTenant.logo_url || ''}
                          alt={previewTenant.tenant_name}
                          className="h-12 w-auto max-w-[200px] object-contain"
                        />
                      </div>
                    ) : (
                      <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-sky-500 to-teal-400 rounded-2xl mb-4 shadow-lg shadow-sky-500/20">
                        <Gamepad2 className="w-8 h-8 text-white" />
                      </div>
                    )}
                    <h1 className="text-2xl font-bold text-white tracking-tight">SaiPlay</h1>
                    <p className="text-slate-400 text-sm mt-1">{previewTenant.tenant_name}</p>
                  </div>

                  <div className="bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-2xl p-7 shadow-2xl">
                    <div className="mb-6">
                      <h2 className="text-lg font-semibold text-white">Giris Yap</h2>
                      <p className="text-slate-500 text-xs mt-0.5">Onizleme - Bu gercek bir giris formu degildir</p>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">E-posta</label>
                        <div className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-slate-600 text-sm">
                          ornek@firma.com
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Sifre</label>
                        <div className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-slate-600 text-sm">
                          ********
                        </div>
                      </div>
                      <div className="w-full py-3 bg-gradient-to-r from-sky-500 to-teal-400 text-white rounded-xl font-semibold text-sm text-center">
                        Giris Yap
                      </div>
                    </div>
                  </div>
                  <p className="text-center text-slate-600 text-xs mt-6">
                    Powered by <span className="text-slate-400 font-medium">SAIPATH</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
