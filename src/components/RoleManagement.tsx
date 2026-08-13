import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Shield, Plus, Trash2, X, Save, ChevronDown, ChevronRight,
  Search, Lock, Unlock, CreditCard as Edit2, AlertTriangle,
  Loader2, Settings, UserCog, Building2
} from 'lucide-react';
import {
  PRODUCT_MODULES, SYSTEM_PERMISSIONS, getProductColor,
  type ProductModule, type ScreenPermission, type SystemPermissionGroup
} from '../utils/permissionDefinitions';

interface CustomRole {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  base_role: 'user' | 'admin' | 'superadmin';
  is_system: boolean;
  color: string;
  created_at: string;
  updated_at: string;
}

interface RolePermission {
  id: string;
  role_id: string;
  permission_key: string;
  allowed: boolean;
}

const COLOR_OPTIONS = [
  { value: 'slate', label: 'Gri', bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' },
  { value: 'red', label: 'Kirmizi', bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200' },
  { value: 'amber', label: 'Turuncu', bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200' },
  { value: 'emerald', label: 'Yesil', bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
  { value: 'blue', label: 'Mavi', bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200' },
  { value: 'cyan', label: 'Camgobegi', bg: 'bg-cyan-100', text: 'text-cyan-700', border: 'border-cyan-200' },
  { value: 'rose', label: 'Pembe', bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200' },
  { value: 'teal', label: 'Deniz Yesili', bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-200' },
];

function getColorClasses(color: string) {
  return COLOR_OPTIONS.find(c => c.value === color) || COLOR_OPTIONS[0];
}

export function RoleManagement() {
  const { userProfile } = useAuth();
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());
  const [expandedScreens, setExpandedScreens] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [activePermTab, setActivePermTab] = useState<'products' | 'system'>('products');
  const [editingRole, setEditingRole] = useState<{ name: string; description: string; base_role: string; color: string } | null>(null);
  const [newRole, setNewRole] = useState({
    name: '',
    description: '',
    base_role: 'user' as 'user' | 'admin' | 'superadmin',
    color: 'blue',
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [tenants, setTenants] = useState<{ id: string; tenant_name: string }[]>([]);
  const [filterTenantId, setFilterTenantId] = useState<string>('all');

  const isSuperAdmin = userProfile?.role === 'superadmin';
  const tenantId = userProfile?.tenant_id;

  const displayedRoles = isSuperAdmin && filterTenantId !== 'all'
    ? roles.filter(r => r.tenant_id === filterTenantId)
    : roles;
  const selectedRole = roles.find(r => r.id === selectedRoleId);
  const selectedPermissions = permissions.filter(p => p.role_id === selectedRoleId);
  const isLocked = !!(selectedRole && selectedRole.is_system && selectedRole.base_role === 'superadmin');

  useEffect(() => {
    fetchRolesAndPermissions();
    if (isSuperAdmin) fetchTenants();
  }, [tenantId]);

  const fetchRolesAndPermissions = async () => {
    if (!tenantId && !isSuperAdmin) return;
    try {
      setLoading(true);
      let rolesQuery = supabase
        .from('custom_roles')
        .select('*')
        .order('is_system', { ascending: false })
        .order('name', { ascending: true });

      if (!isSuperAdmin) {
        rolesQuery = rolesQuery.eq('tenant_id', tenantId);
      }

      const [rolesRes, permsRes] = await Promise.all([
        rolesQuery,
        supabase
          .from('role_permissions')
          .select('*')
      ]);

      if (rolesRes.error) throw rolesRes.error;
      if (permsRes.error) throw permsRes.error;

      const fetchedRoles = rolesRes.data || [];
      setRoles(fetchedRoles);
      setPermissions(permsRes.data || []);

      if (fetchedRoles.length > 0 && !selectedRoleId) {
        setSelectedRoleId(fetchedRoles[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Roller yuklenirken hata olustu');
    } finally {
      setLoading(false);
    }
  };

  const fetchTenants = async () => {
    const { data } = await supabase
      .from('tenants')
      .select('id, tenant_name')
      .order('tenant_name');
    setTenants(data || []);
  };

  const isPermissionAllowed = (permKey: string): boolean => {
    const perm = selectedPermissions.find(p => p.permission_key === permKey);
    return perm?.allowed ?? false;
  };

  const togglePermission = async (permKey: string) => {
    if (!selectedRoleId || isLocked) return;
    const existing = selectedPermissions.find(p => p.permission_key === permKey);
    const newValue = !isPermissionAllowed(permKey);

    try {
      if (existing) {
        const { error } = await supabase
          .from('role_permissions')
          .update({ allowed: newValue })
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('role_permissions')
          .insert({ role_id: selectedRoleId, permission_key: permKey, allowed: newValue });
        if (error) throw error;
      }

      setPermissions(prev => {
        if (existing) {
          return prev.map(p => p.id === existing.id ? { ...p, allowed: newValue } : p);
        }
        return [...prev, { id: crypto.randomUUID(), role_id: selectedRoleId, permission_key: permKey, allowed: newValue, created_at: new Date().toISOString() }];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Izin guncellenirken hata olustu');
    }
  };

  const toggleBulkPermissions = async (permKeys: string[]) => {
    if (!selectedRoleId || isLocked) return;
    const allAllowed = permKeys.every(k => isPermissionAllowed(k));
    const newValue = !allAllowed;

    try {
      for (const permKey of permKeys) {
        const existing = selectedPermissions.find(p => p.permission_key === permKey);
        if (existing) {
          await supabase.from('role_permissions').update({ allowed: newValue }).eq('id', existing.id);
        } else {
          await supabase.from('role_permissions').insert({ role_id: selectedRoleId, permission_key: permKey, allowed: newValue });
        }
      }
      await fetchRolesAndPermissions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Izinler guncellenirken hata olustu');
    }
  };

  const getProductPermissionKeys = (product: ProductModule): string[] => {
    return product.screens.flatMap(s => s.permissions.map(p => p.key));
  };

  const getScreenPermissionKeys = (screen: ScreenPermission): string[] => {
    return screen.permissions.map(p => p.key);
  };

  const getSystemGroupPermissionKeys = (group: SystemPermissionGroup): string[] => {
    return group.permissions.map(p => p.key);
  };

  const getPermissionStats = (keys: string[]) => {
    const allowed = keys.filter(k => isPermissionAllowed(k)).length;
    return { allowed, total: keys.length };
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetTenantId = (isSuperAdmin && filterTenantId !== 'all') ? filterTenantId : tenantId;
    if (!targetTenantId || !newRole.name.trim()) return;
    try {
      setSaving(true);
      setError(null);
      const { data, error: insertError } = await supabase
        .from('custom_roles')
        .insert({
          tenant_id: targetTenantId,
          name: newRole.name.trim(),
          description: newRole.description.trim(),
          base_role: newRole.base_role,
          color: newRole.color,
          is_system: false,
        })
        .select()
        .single();

      if (insertError) throw insertError;
      setShowCreateModal(false);
      setNewRole({ name: '', description: '', base_role: 'user', color: 'blue' });
      setSuccess('Rol basariyla olusturuldu');
      setTimeout(() => setSuccess(null), 3000);
      await fetchRolesAndPermissions();
      if (data) setSelectedRoleId(data.id);
    } catch (err: any) {
      setError(err?.code === '23505' ? 'Bu isimde bir rol zaten mevcut' : (err instanceof Error ? err.message : 'Rol olusturulurken hata olustu'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    try {
      setSaving(true);
      const { error: deleteError } = await supabase.from('custom_roles').delete().eq('id', roleId);
      if (deleteError) throw deleteError;
      setShowDeleteConfirm(null);
      setSuccess('Rol basariyla silindi');
      setTimeout(() => setSuccess(null), 3000);
      if (selectedRoleId === roleId) setSelectedRoleId(null);
      await fetchRolesAndPermissions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rol silinirken hata olustu');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateRole = async () => {
    if (!selectedRoleId || !editingRole) return;
    try {
      setSaving(true);
      const { error: updateError } = await supabase
        .from('custom_roles')
        .update({
          name: editingRole.name.trim(),
          description: editingRole.description.trim(),
          base_role: editingRole.base_role,
          color: editingRole.color,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedRoleId);
      if (updateError) throw updateError;
      setEditingRole(null);
      setSuccess('Rol basariyla guncellendi');
      setTimeout(() => setSuccess(null), 3000);
      await fetchRolesAndPermissions();
    } catch (err: any) {
      setError(err?.code === '23505' ? 'Bu isimde bir rol zaten mevcut' : (err instanceof Error ? err.message : 'Rol guncellenirken hata olustu'));
    } finally {
      setSaving(false);
    }
  };

  const toggleProduct = (key: string) => {
    setExpandedProducts(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const toggleScreen = (key: string) => {
    setExpandedScreens(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const filteredProducts = PRODUCT_MODULES.filter(p =>
    !searchQuery ||
    p.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.screens.some(s =>
      s.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.permissions.some(perm => perm.label.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  );

  const filteredSystemGroups = SYSTEM_PERMISSIONS.filter(g =>
    !searchQuery ||
    g.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.permissions.some(p => p.label.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span className="text-red-700 text-sm">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
        </div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
          <Shield className="w-5 h-5 text-emerald-500 flex-shrink-0" />
          <span className="text-emerald-700 text-sm">{success}</span>
        </div>
      )}

      {isSuperAdmin && tenants.length > 0 && (
        <div className="flex items-center gap-3">
          <Building2 className="w-4 h-4 text-slate-500" />
          <select
            value={filterTenantId}
            onChange={(e) => { setFilterTenantId(e.target.value); setSelectedRoleId(null); }}
            className="border border-slate-200 rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none bg-white"
          >
            <option value="all">Tum Tenant&apos;lar</option>
            {tenants.map(t => (
              <option key={t.id} value={t.id}>{t.tenant_name}</option>
            ))}
          </select>
          <span className="text-xs text-slate-400">{displayedRoles.length} rol</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <RoleList
          roles={displayedRoles}
          selectedRoleId={selectedRoleId}
          onSelect={(id) => { setSelectedRoleId(id); setEditingRole(null); }}
          onDelete={setShowDeleteConfirm}
          onCreateClick={() => setShowCreateModal(true)}
          tenants={isSuperAdmin ? tenants : []}
        />

        <div className="lg:col-span-8 space-y-6">
          {selectedRole ? (
            <>
              <RoleHeader
                role={selectedRole}
                editingRole={editingRole}
                setEditingRole={setEditingRole}
                onSave={handleUpdateRole}
                saving={saving}
                isSuperAdmin={isSuperAdmin}
                selectedPermissionsCount={selectedPermissions.filter(p => p.allowed).length}
              />

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-4 border-b border-slate-100">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setActivePermTab('products')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          activePermTab === 'products'
                            ? 'bg-sky-100 text-sky-700'
                            : 'text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        Urun Modulleri
                      </button>
                      <button
                        onClick={() => setActivePermTab('system')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          activePermTab === 'system'
                            ? 'bg-sky-100 text-sky-700'
                            : 'text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Settings className="w-3.5 h-3.5" />
                          Sistem Yetkileri
                        </span>
                      </button>
                    </div>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Izin ara..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none w-56"
                      />
                    </div>
                  </div>
                </div>

                {isLocked && (
                  <div className="px-4 py-3 bg-amber-50 border-b border-amber-100 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-600" />
                    <span className="text-xs text-amber-700 font-medium">Super Yonetici rolunun izinleri degistirilemez - tum izinlere sahiptir</span>
                  </div>
                )}

                {activePermTab === 'products' ? (
                  <div className="divide-y divide-slate-100">
                    {filteredProducts.map(product => (
                      <ProductPermissionCard
                        key={product.key}
                        product={product}
                        isExpanded={expandedProducts.has(product.key)}
                        onToggleExpand={() => toggleProduct(product.key)}
                        expandedScreens={expandedScreens}
                        onToggleScreen={toggleScreen}
                        isPermissionAllowed={isPermissionAllowed}
                        onTogglePermission={togglePermission}
                        onToggleBulk={toggleBulkPermissions}
                        getPermissionStats={getPermissionStats}
                        getProductPermissionKeys={getProductPermissionKeys}
                        getScreenPermissionKeys={getScreenPermissionKeys}
                        isLocked={isLocked}
                        searchQuery={searchQuery}
                      />
                    ))}
                    {filteredProducts.length === 0 && (
                      <div className="p-8 text-center text-slate-400 text-sm">Aramanizla esleslen izin bulunamadi</div>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredSystemGroups.map(group => (
                      <SystemPermissionCard
                        key={group.key}
                        group={group}
                        isExpanded={expandedProducts.has(`sys_${group.key}`)}
                        onToggleExpand={() => toggleProduct(`sys_${group.key}`)}
                        isPermissionAllowed={isPermissionAllowed}
                        onTogglePermission={togglePermission}
                        onToggleBulk={toggleBulkPermissions}
                        getPermissionStats={getPermissionStats}
                        getKeys={getSystemGroupPermissionKeys}
                        isLocked={isLocked}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
              <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Shield className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-700 mb-2">Rol Secin</h3>
              <p className="text-slate-400 text-sm">Sol taraftaki listeden bir rol secerek izinlerini goruntuleyebilir ve duzenleyebilirsiniz.</p>
            </div>
          )}
        </div>
      </div>

      {showCreateModal && (
        <CreateRoleModal
          newRole={newRole}
          setNewRole={setNewRole}
          onSubmit={handleCreateRole}
          onClose={() => setShowCreateModal(false)}
          saving={saving}
          isSuperAdmin={isSuperAdmin}
        />
      )}

      {showDeleteConfirm && (
        <DeleteConfirmModal
          roleName={roles.find(r => r.id === showDeleteConfirm)?.name || ''}
          onConfirm={() => handleDeleteRole(showDeleteConfirm)}
          onCancel={() => setShowDeleteConfirm(null)}
          saving={saving}
        />
      )}
    </div>
  );
}

function RoleList({ roles, selectedRoleId, onSelect, onDelete, onCreateClick, tenants = [] }: {
  roles: CustomRole[];
  selectedRoleId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onCreateClick: () => void;
  tenants?: { id: string; tenant_name: string }[];
}) {
  const getTenantName = (tId: string) => tenants.find(t => t.id === tId)?.tenant_name || '';

  return (
    <div className="lg:col-span-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-sm">Roller</h3>
          <button
            onClick={onCreateClick}
            className="flex items-center gap-1.5 bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-700 hover:to-cyan-600 transition-all text-xs font-semibold shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Rol
          </button>
        </div>
        <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
          {roles.map(role => {
            const colorClasses = getColorClasses(role.color);
            const tenantName = tenants.length > 0 ? getTenantName(role.tenant_id) : '';
            return (
              <button
                key={role.id}
                onClick={() => onSelect(role.id)}
                className={`w-full text-left p-4 transition-all group ${
                  selectedRoleId === role.id
                    ? 'bg-sky-50 border-l-4 border-l-sky-500'
                    : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${colorClasses.bg} ${colorClasses.text} border ${colorClasses.border}`}>
                        {role.name}
                      </span>
                      {role.is_system && <Lock className="w-3 h-3 text-slate-400" />}
                    </div>
                    <p className="text-xs text-slate-500 truncate">{role.description || 'Aciklama yok'}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] text-slate-400 uppercase font-medium tracking-wider">
                        {role.base_role === 'superadmin' ? 'Super Yonetici' : role.base_role === 'admin' ? 'Yonetici' : 'Kullanici'}
                      </span>
                      {tenantName && (
                        <span className="text-[10px] text-sky-500 bg-sky-50 px-1.5 py-0.5 rounded font-medium">
                          {tenantName}
                        </span>
                      )}
                    </div>
                  </div>
                  {!role.is_system && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onDelete(role.id); }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </button>
            );
          })}
          {roles.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-sm">Henuz tanimli rol yok</div>
          )}
        </div>
      </div>
    </div>
  );
}

function RoleHeader({ role, editingRole, setEditingRole, onSave, saving, isSuperAdmin, selectedPermissionsCount }: {
  role: CustomRole;
  editingRole: { name: string; description: string; base_role: string; color: string } | null;
  setEditingRole: (v: { name: string; description: string; base_role: string; color: string } | null) => void;
  onSave: () => void;
  saving: boolean;
  isSuperAdmin: boolean;
  selectedPermissionsCount: number;
}) {
  const colorClasses = getColorClasses(role.color);
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClasses.bg}`}>
            <Shield className={`w-6 h-6 ${colorClasses.text}`} />
          </div>
          <div>
            {editingRole ? (
              <input type="text" value={editingRole.name} onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value })} className="text-xl font-bold text-slate-900 border-b-2 border-sky-400 outline-none bg-transparent" />
            ) : (
              <h2 className="text-xl font-bold text-slate-900">{role.name}</h2>
            )}
            {editingRole ? (
              <input type="text" value={editingRole.description} onChange={(e) => setEditingRole({ ...editingRole, description: e.target.value })} className="text-sm text-slate-500 border-b border-slate-300 outline-none bg-transparent mt-1 w-full" placeholder="Rol aciklamasi..." />
            ) : (
              <p className="text-sm text-slate-500 mt-0.5">{role.description || 'Aciklama yok'}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {editingRole ? (
            <>
              <button onClick={() => setEditingRole(null)} className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-all">Iptal</button>
              <button onClick={onSave} disabled={saving} className="flex items-center gap-1.5 bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-4 py-1.5 rounded-lg hover:from-sky-700 hover:to-cyan-600 transition-all text-sm font-semibold disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Kaydet
              </button>
            </>
          ) : (
            <button
              onClick={() => setEditingRole({ name: role.name, description: role.description, base_role: role.base_role, color: role.color })}
              disabled={role.is_system && !isSuperAdmin}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Edit2 className="w-4 h-4" />
              Duzenle
            </button>
          )}
        </div>
      </div>

      {editingRole && (
        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Temel Rol</label>
            <select value={editingRole.base_role} onChange={(e) => setEditingRole({ ...editingRole, base_role: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none">
              <option value="user">Kullanici</option>
              <option value="admin">Yonetici</option>
              {isSuperAdmin && <option value="superadmin">Super Yonetici</option>}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Renk</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map(c => (
                <button key={c.value} onClick={() => setEditingRole({ ...editingRole, color: c.value })} className={`w-7 h-7 rounded-full border-2 transition-all ${c.bg} ${editingRole.color === c.value ? 'border-sky-500 ring-2 ring-sky-200' : 'border-transparent hover:border-slate-300'}`} title={c.label} />
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 mt-4 pt-4 border-t border-slate-100">
        <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ${colorClasses.bg} ${colorClasses.text} border ${colorClasses.border}`}>
          {role.base_role === 'superadmin' ? 'Super Yonetici' : role.base_role === 'admin' ? 'Yonetici' : 'Kullanici'}
        </span>
        {role.is_system && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <Lock className="w-3 h-3" />
            Sistem Rolu
          </span>
        )}
        <span className="text-xs text-slate-400 ml-auto">{selectedPermissionsCount} izin aktif</span>
      </div>
    </div>
  );
}

function ToggleSwitch({ enabled, onToggle, disabled }: { enabled: boolean; onToggle: () => void; disabled: boolean }) {
  return (
    <button
      onClick={onToggle}
      disabled={disabled}
      className={`relative w-10 h-5 rounded-full transition-all duration-200 ${enabled ? 'bg-emerald-500' : 'bg-slate-300'} disabled:opacity-50 disabled:cursor-not-allowed`}
    >
      <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${enabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}

function ProductPermissionCard({ product, isExpanded, onToggleExpand, expandedScreens, onToggleScreen, isPermissionAllowed, onTogglePermission, onToggleBulk, getPermissionStats, getProductPermissionKeys, getScreenPermissionKeys, isLocked, searchQuery }: {
  product: ProductModule;
  isExpanded: boolean;
  onToggleExpand: () => void;
  expandedScreens: Set<string>;
  onToggleScreen: (key: string) => void;
  isPermissionAllowed: (key: string) => boolean;
  onTogglePermission: (key: string) => void;
  onToggleBulk: (keys: string[]) => void;
  getPermissionStats: (keys: string[]) => { allowed: number; total: number };
  getProductPermissionKeys: (p: ProductModule) => string[];
  getScreenPermissionKeys: (s: ScreenPermission) => string[];
  isLocked: boolean;
  searchQuery: string;
}) {
  const productKeys = getProductPermissionKeys(product);
  const { allowed, total } = getPermissionStats(productKeys);
  const allAllowed = allowed === total;
  const someAllowed = allowed > 0 && allowed < total;
  const pColor = getProductColor(product.color);

  const filteredScreens = product.screens.filter(s =>
    !searchQuery ||
    s.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.permissions.some(p => p.label.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div>
      <div
        className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50 cursor-pointer transition-all"
        onClick={onToggleExpand}
      >
        {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${pColor.bg}`}>
          <span className={`text-xs font-bold ${pColor.text}`}>{product.label.charAt(0)}</span>
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold text-slate-800">{product.label}</span>
          <span className="text-xs text-slate-400 ml-2">{product.description}</span>
        </div>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
          allAllowed ? 'bg-emerald-100 text-emerald-700' : someAllowed ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
        }`}>
          {allowed}/{total}
        </span>
        <button
          onClick={(e) => { e.stopPropagation(); onToggleBulk(productKeys); }}
          disabled={isLocked}
          className={`p-1 rounded transition-all ${allAllowed ? 'text-emerald-600 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'} disabled:opacity-40 disabled:cursor-not-allowed`}
          title={allAllowed ? 'Tumunu Kapat' : 'Tumunu Ac'}
        >
          {allAllowed ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        </button>
      </div>

      {isExpanded && (
        <div className="border-t border-slate-50">
          {filteredScreens.map(screen => {
            const screenKeys = getScreenPermissionKeys(screen);
            const screenStats = getPermissionStats(screenKeys);
            const screenExpanded = expandedScreens.has(screen.key);
            const screenAllAllowed = screenStats.allowed === screenStats.total;
            const screenSomeAllowed = screenStats.allowed > 0 && screenStats.allowed < screenStats.total;

            return (
              <div key={screen.key}>
                <div
                  className="flex items-center gap-3 pl-10 pr-4 py-2.5 hover:bg-slate-50 cursor-pointer transition-all"
                  onClick={() => onToggleScreen(screen.key)}
                >
                  {screenExpanded ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  <span className="text-sm text-slate-700 font-medium flex-1">{screen.label}</span>
                  <span className="text-[10px] text-slate-400 mr-2">{screen.route}</span>
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                    screenAllAllowed ? 'bg-emerald-100 text-emerald-600' : screenSomeAllowed ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400'
                  }`}>
                    {screenStats.allowed}/{screenStats.total}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); onToggleBulk(screenKeys); }}
                    disabled={isLocked}
                    className={`p-0.5 rounded transition-all ${screenAllAllowed ? 'text-emerald-500' : 'text-slate-300'} disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    {screenAllAllowed ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {screenExpanded && (
                  <div className="pb-1">
                    {screen.permissions.map(perm => (
                      <div key={perm.key} className="flex items-center justify-between pl-20 pr-4 py-1.5 hover:bg-slate-50 transition-all">
                        <span className="text-xs text-slate-600">{perm.label}</span>
                        <ToggleSwitch
                          enabled={isPermissionAllowed(perm.key)}
                          onToggle={() => onTogglePermission(perm.key)}
                          disabled={isLocked}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SystemPermissionCard({ group, isExpanded, onToggleExpand, isPermissionAllowed, onTogglePermission, onToggleBulk, getPermissionStats, getKeys, isLocked }: {
  group: SystemPermissionGroup;
  isExpanded: boolean;
  onToggleExpand: () => void;
  isPermissionAllowed: (key: string) => boolean;
  onTogglePermission: (key: string) => void;
  onToggleBulk: (keys: string[]) => void;
  getPermissionStats: (keys: string[]) => { allowed: number; total: number };
  getKeys: (g: SystemPermissionGroup) => string[];
  isLocked: boolean;
}) {
  const keys = getKeys(group);
  const { allowed, total } = getPermissionStats(keys);
  const allAllowed = allowed === total;
  const someAllowed = allowed > 0 && allowed < total;

  return (
    <div>
      <div
        className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50 cursor-pointer transition-all"
        onClick={onToggleExpand}
      >
        {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-100">
          {group.key === 'admin' ? <UserCog className="w-4 h-4 text-slate-600" /> : <Settings className="w-4 h-4 text-slate-600" />}
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold text-slate-800">{group.label}</span>
          <span className="text-xs text-slate-400 ml-2">{group.description}</span>
        </div>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
          allAllowed ? 'bg-emerald-100 text-emerald-700' : someAllowed ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
        }`}>
          {allowed}/{total}
        </span>
        <button
          onClick={(e) => { e.stopPropagation(); onToggleBulk(keys); }}
          disabled={isLocked}
          className={`p-1 rounded transition-all ${allAllowed ? 'text-emerald-600 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'} disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          {allAllowed ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        </button>
      </div>

      {isExpanded && (
        <div className="pb-2">
          {group.permissions.map(perm => (
            <div key={perm.key} className="flex items-center justify-between pl-16 pr-4 py-2 hover:bg-slate-50 transition-all">
              <span className="text-sm text-slate-600">{perm.label}</span>
              <ToggleSwitch
                enabled={isPermissionAllowed(perm.key)}
                onToggle={() => onTogglePermission(perm.key)}
                disabled={isLocked}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateRoleModal({ newRole, setNewRole, onSubmit, onClose, saving, isSuperAdmin }: {
  newRole: { name: string; description: string; base_role: string; color: string };
  setNewRole: (v: any) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  saving: boolean;
  isSuperAdmin: boolean;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Yeni Rol Olustur</h3>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-lg transition-all"><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <form onSubmit={onSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Rol Adi</label>
            <input type="text" required value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none" placeholder="Orn: Takim Lideri, Analist..." />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Aciklama</label>
            <textarea value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none" rows={2} placeholder="Bu rolun amaci..." />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Temel Rol</label>
            <select value={newRole.base_role} onChange={(e) => setNewRole({ ...newRole, base_role: e.target.value })} className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none">
              <option value="user">Kullanici</option>
              <option value="admin">Yonetici</option>
              {isSuperAdmin && <option value="superadmin">Super Yonetici</option>}
            </select>
            <p className="text-xs text-slate-400 mt-1">Temel rol, bu rolun sistem seviyesindeki erisim duzeyini belirler</p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Renk</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map(c => (
                <button key={c.value} type="button" onClick={() => setNewRole({ ...newRole, color: c.value })} className={`w-8 h-8 rounded-full border-2 transition-all ${c.bg} ${newRole.color === c.value ? 'border-sky-500 ring-2 ring-sky-200 scale-110' : 'border-transparent hover:border-slate-300'}`} title={c.label} />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-all font-medium">Iptal</button>
            <button type="submit" disabled={saving || !newRole.name.trim()} className="flex items-center gap-2 bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-5 py-2 rounded-xl hover:from-sky-700 hover:to-cyan-600 transition-all text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed shadow-lg">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Olustur
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteConfirmModal({ roleName, onConfirm, onCancel, saving }: {
  roleName: string;
  onConfirm: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Rolu Sil</h3>
              <p className="text-sm text-slate-500">{roleName}</p>
            </div>
          </div>
          <p className="text-sm text-slate-600 mb-6">Bu rolu silmek istediginizden emin misiniz? Bu islem geri alinamaz ve role ait tum izin tanimlamalari silinecektir.</p>
          <div className="flex justify-end gap-3">
            <button onClick={onCancel} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-all font-medium">Iptal</button>
            <button onClick={onConfirm} disabled={saving} className="flex items-center gap-2 bg-red-600 text-white px-5 py-2 rounded-xl hover:bg-red-700 transition-all text-sm font-semibold disabled:opacity-50">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              Sil
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
