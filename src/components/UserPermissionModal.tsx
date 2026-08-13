import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  X, Shield, ChevronDown, ChevronRight, Lock, Unlock,
  Search, Loader2, Save, User, AlertTriangle, RefreshCw
} from 'lucide-react';
import {
  PRODUCT_MODULES, SYSTEM_PERMISSIONS, getProductColor,
  type ProductModule, type ScreenPermission, type SystemPermissionGroup
} from '../utils/permissionDefinitions';

interface UserPermissionModalProps {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  tenantId: string;
  customRoleId: string | null;
  onClose: () => void;
  onSaved: () => void;
}

interface CustomRole {
  id: string;
  name: string;
  color: string;
  base_role: string;
}

interface PermissionRecord {
  id: string;
  permission_key: string;
  allowed: boolean;
}

export default function UserPermissionModal({
  userId, userName, userEmail, userRole, tenantId, customRoleId, onClose, onSaved
}: UserPermissionModalProps) {
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(customRoleId);
  const [rolePermissions, setRolePermissions] = useState<PermissionRecord[]>([]);
  const [userPermissions, setUserPermissions] = useState<PermissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());
  const [expandedScreens, setExpandedScreens] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'products' | 'system'>('products');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedRoleId) {
      fetchRolePermissions(selectedRoleId);
    } else {
      setRolePermissions([]);
    }
  }, [selectedRoleId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [rolesRes, userPermsRes] = await Promise.all([
        supabase
          .from('custom_roles')
          .select('id, name, color, base_role')
          .eq('tenant_id', tenantId)
          .order('name'),
        supabase
          .from('user_permissions')
          .select('id, permission_key, allowed')
          .eq('user_id', userId),
      ]);

      setRoles(rolesRes.data || []);
      setUserPermissions(userPermsRes.data || []);

      if (customRoleId) {
        await fetchRolePermissions(customRoleId);
      }
    } catch {
      setError('Veriler yuklenirken hata olustu');
    } finally {
      setLoading(false);
    }
  };

  const fetchRolePermissions = async (roleId: string) => {
    const { data } = await supabase
      .from('role_permissions')
      .select('id, permission_key, allowed')
      .eq('role_id', roleId);
    setRolePermissions(data || []);
  };

  const getRolePermValue = (key: string): boolean | null => {
    const rp = rolePermissions.find(p => p.permission_key === key);
    return rp ? rp.allowed : null;
  };

  const getUserPermValue = (key: string): boolean | null => {
    const up = userPermissions.find(p => p.permission_key === key);
    return up ? up.allowed : null;
  };

  const getEffectiveValue = (key: string): boolean => {
    const userVal = getUserPermValue(key);
    if (userVal !== null) return userVal;
    const roleVal = getRolePermValue(key);
    if (roleVal !== null) return roleVal;
    return userRole === 'admin' || userRole === 'superadmin';
  };

  const isUserOverridden = (key: string): boolean => {
    return getUserPermValue(key) !== null;
  };

  const toggleUserPermission = async (key: string) => {
    const existing = userPermissions.find(p => p.permission_key === key);
    const currentEffective = getEffectiveValue(key);
    const newValue = !currentEffective;

    try {
      if (existing) {
        const { error: err } = await supabase
          .from('user_permissions')
          .update({ allowed: newValue, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
        if (err) throw err;

        setUserPermissions(prev =>
          prev.map(p => p.id === existing.id ? { ...p, allowed: newValue } : p)
        );
      } else {
        const { data, error: err } = await supabase
          .from('user_permissions')
          .upsert(
            { tenant_id: tenantId, user_id: userId, permission_key: key, allowed: newValue },
            { onConflict: 'user_id,permission_key' }
          )
          .select('id, permission_key, allowed')
          .single();
        if (err) throw err;
        if (data) {
          setUserPermissions(prev => {
            const filtered = prev.filter(p => p.permission_key !== key);
            return [...filtered, data];
          });
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error('Permission toggle error:', msg);
      setError(`Izin guncellenirken hata olustu: ${msg}`);
    }
  };

  const removeUserOverride = async (key: string) => {
    const existing = userPermissions.find(p => p.permission_key === key);
    if (!existing) return;

    try {
      const { error: err } = await supabase
        .from('user_permissions')
        .delete()
        .eq('id', existing.id);
      if (err) throw err;
      setUserPermissions(prev => prev.filter(p => p.id !== existing.id));
    } catch {
      setError('Override kaldirilirken hata olustu');
    }
  };

  const handleRoleChange = async (newRoleId: string) => {
    const roleId = newRoleId || null;
    setSelectedRoleId(roleId);

    try {
      setSaving(true);
      const { error: err } = await supabase
        .from('user_profiles')
        .update({ custom_role_id: roleId })
        .eq('id', userId);
      if (err) throw err;
      setSuccess('Rol guncellendi');
      setTimeout(() => setSuccess(null), 2000);
    } catch {
      setError('Rol guncellenirken hata olustu');
    } finally {
      setSaving(false);
    }
  };

  const toggleBulkUserPermissions = async (keys: string[]) => {
    const allEffective = keys.every(k => getEffectiveValue(k));
    const newValue = !allEffective;

    try {
      for (const key of keys) {
        const existing = userPermissions.find(p => p.permission_key === key);
        if (existing) {
          await supabase.from('user_permissions').update({ allowed: newValue, updated_at: new Date().toISOString() }).eq('id', existing.id);
        } else {
          await supabase.from('user_permissions').insert({ tenant_id: tenantId, user_id: userId, permission_key: key, allowed: newValue });
        }
      }
      const { data } = await supabase.from('user_permissions').select('id, permission_key, allowed').eq('user_id', userId);
      setUserPermissions(data || []);
    } catch {
      setError('Toplu izin guncellenirken hata olustu');
    }
  };

  const clearAllOverrides = async () => {
    if (!confirm('Tum kullanici ozel izinlerini kaldirmak istediginize emin misiniz? Rol izinleri gecerli olacaktir.')) return;
    try {
      setSaving(true);
      const { error: err } = await supabase
        .from('user_permissions')
        .delete()
        .eq('user_id', userId);
      if (err) throw err;
      setUserPermissions([]);
      setSuccess('Tum ozel izinler kaldirildi');
      setTimeout(() => setSuccess(null), 2000);
    } catch {
      setError('Izinler temizlenirken hata olustu');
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

  const overrideCount = userPermissions.length;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <Loader2 className="w-8 h-8 animate-spin text-sky-500 mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-sky-100 rounded-xl flex items-center justify-center">
              <User className="w-6 h-6 text-sky-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{userName || userEmail}</h3>
              <p className="text-sm text-slate-500">Kullanici Izin Yonetimi</p>
            </div>
          </div>
          <button onClick={() => { onSaved(); onClose(); }} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-5 mt-4 bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <span className="text-red-700 text-xs">{error}</span>
            <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}
        {success && (
          <div className="mx-5 mt-4 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-500 flex-shrink-0" />
            <span className="text-emerald-700 text-xs">{success}</span>
          </div>
        )}

        <div className="p-5 border-b border-slate-100 space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Atanmis Rol</label>
              <select
                value={selectedRoleId || ''}
                onChange={e => handleRoleChange(e.target.value)}
                disabled={saving}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              >
                <option value="">Rol atanmamis (Temel rol: {userRole})</option>
                {roles.map(r => (
                  <option key={r.id} value={r.id}>{r.name} ({r.base_role})</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 pt-5">
              {overrideCount > 0 && (
                <button
                  onClick={clearAllOverrides}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-xl hover:bg-red-100 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Ozel Izinleri Temizle ({overrideCount})
                </button>
              )}
            </div>
          </div>

          <div className="bg-sky-50 border border-sky-100 rounded-xl p-3">
            <p className="text-xs text-sky-700">
              <strong>Nasil calisir:</strong> Rol izinleri temel yetkileri belirler. Kullanici ozel izinleri ise rol izinlerini gecer (override).
              Turuncu isaretli izinler kullaniciya ozel tanimlanmistir.
            </p>
          </div>
        </div>

        <div className="px-5 pt-4 pb-2 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('products')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'products' ? 'bg-sky-100 text-sky-700' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              Urun Modulleri
            </button>
            <button
              onClick={() => setActiveTab('system')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'system' ? 'bg-sky-100 text-sky-700' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              Sistem Yetkileri
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Izin ara..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none w-52"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {activeTab === 'products' ? (
            <div className="divide-y divide-slate-100">
              {filteredProducts.map(product => (
                <UserProductPermissionCard
                  key={product.key}
                  product={product}
                  isExpanded={expandedProducts.has(product.key)}
                  onToggleExpand={() => toggleProduct(product.key)}
                  expandedScreens={expandedScreens}
                  onToggleScreen={toggleScreen}
                  getEffectiveValue={getEffectiveValue}
                  isUserOverridden={isUserOverridden}
                  onTogglePermission={toggleUserPermission}
                  onRemoveOverride={removeUserOverride}
                  onToggleBulk={toggleBulkUserPermissions}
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
                <UserSystemPermissionCard
                  key={group.key}
                  group={group}
                  isExpanded={expandedProducts.has(`sys_${group.key}`)}
                  onToggleExpand={() => toggleProduct(`sys_${group.key}`)}
                  getEffectiveValue={getEffectiveValue}
                  isUserOverridden={isUserOverridden}
                  onTogglePermission={toggleUserPermission}
                  onRemoveOverride={removeUserOverride}
                  onToggleBulk={toggleBulkUserPermissions}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function UserPermToggle({ permKey, effective, overridden, onToggle, onRemoveOverride }: {
  permKey: string;
  effective: boolean;
  overridden: boolean;
  onToggle: () => void;
  onRemoveOverride: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      {overridden && (
        <button
          onClick={(e) => { e.stopPropagation(); onRemoveOverride(); }}
          className="text-amber-500 hover:text-amber-700 transition-colors"
          title="Ozel izni kaldir (rol izni gecerli olur)"
        >
          <RefreshCw className="w-3 h-3" />
        </button>
      )}
      <button
        onClick={onToggle}
        className={`relative w-10 h-5 rounded-full transition-all duration-200 ${
          effective ? 'bg-emerald-500' : 'bg-slate-300'
        } ${overridden ? 'ring-2 ring-amber-300' : ''}`}
      >
        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${effective ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

function UserProductPermissionCard({ product, isExpanded, onToggleExpand, expandedScreens, onToggleScreen, getEffectiveValue, isUserOverridden, onTogglePermission, onRemoveOverride, onToggleBulk, searchQuery }: {
  product: ProductModule;
  isExpanded: boolean;
  onToggleExpand: () => void;
  expandedScreens: Set<string>;
  onToggleScreen: (k: string) => void;
  getEffectiveValue: (k: string) => boolean;
  isUserOverridden: (k: string) => boolean;
  onTogglePermission: (k: string) => void;
  onRemoveOverride: (k: string) => void;
  onToggleBulk: (keys: string[]) => void;
  searchQuery: string;
}) {
  const allKeys = product.screens.flatMap(s => s.permissions.map(p => p.key));
  const allowedCount = allKeys.filter(k => getEffectiveValue(k)).length;
  const overriddenCount = allKeys.filter(k => isUserOverridden(k)).length;
  const allAllowed = allowedCount === allKeys.length;
  const someAllowed = allowedCount > 0 && allowedCount < allKeys.length;
  const pColor = getProductColor(product.color);

  const filteredScreens = product.screens.filter(s =>
    !searchQuery ||
    s.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.permissions.some(p => p.label.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div>
      <div className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50 cursor-pointer transition-all" onClick={onToggleExpand}>
        {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${pColor.bg}`}>
          <span className={`text-xs font-bold ${pColor.text}`}>{product.label.charAt(0)}</span>
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold text-slate-800">{product.label}</span>
          <span className="text-xs text-slate-400 ml-2">{product.description}</span>
        </div>
        {overriddenCount > 0 && (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">{overriddenCount} ozel</span>
        )}
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
          allAllowed ? 'bg-emerald-100 text-emerald-700' : someAllowed ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
        }`}>
          {allowedCount}/{allKeys.length}
        </span>
        <button
          onClick={e => { e.stopPropagation(); onToggleBulk(allKeys); }}
          className={`p-1 rounded transition-all ${allAllowed ? 'text-emerald-600 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'}`}
        >
          {allAllowed ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        </button>
      </div>

      {isExpanded && (
        <div className="border-t border-slate-50">
          {filteredScreens.map(screen => {
            const screenKeys = screen.permissions.map(p => p.key);
            const screenAllowed = screenKeys.filter(k => getEffectiveValue(k)).length;
            const screenOverrides = screenKeys.filter(k => isUserOverridden(k)).length;
            const screenExpanded = expandedScreens.has(screen.key);
            const screenAllAllowed = screenAllowed === screenKeys.length;

            return (
              <div key={screen.key}>
                <div className="flex items-center gap-3 pl-10 pr-4 py-2.5 hover:bg-slate-50 cursor-pointer transition-all" onClick={() => onToggleScreen(screen.key)}>
                  {screenExpanded ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  <span className="text-sm text-slate-700 font-medium flex-1">{screen.label}</span>
                  <span className="text-[10px] text-slate-400 mr-2">{screen.route}</span>
                  {screenOverrides > 0 && (
                    <span className="text-[10px] font-medium px-1 py-0.5 rounded bg-amber-50 text-amber-600 mr-1">{screenOverrides}</span>
                  )}
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                    screenAllAllowed ? 'bg-emerald-100 text-emerald-600' : screenAllowed > 0 ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400'
                  }`}>
                    {screenAllowed}/{screenKeys.length}
                  </span>
                  <button
                    onClick={e => { e.stopPropagation(); onToggleBulk(screenKeys); }}
                    className={`p-0.5 rounded transition-all ${screenAllAllowed ? 'text-emerald-500' : 'text-slate-300'}`}
                  >
                    {screenAllAllowed ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {screenExpanded && (
                  <div className="pb-1">
                    {screen.permissions.map(perm => (
                      <div key={perm.key} className={`flex items-center justify-between pl-20 pr-4 py-1.5 hover:bg-slate-50 transition-all ${isUserOverridden(perm.key) ? 'bg-amber-50/50' : ''}`}>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-600">{perm.label}</span>
                          {isUserOverridden(perm.key) && (
                            <span className="text-[9px] font-medium px-1 py-0.5 rounded bg-amber-100 text-amber-600">OZEL</span>
                          )}
                        </div>
                        <UserPermToggle
                          permKey={perm.key}
                          effective={getEffectiveValue(perm.key)}
                          overridden={isUserOverridden(perm.key)}
                          onToggle={() => onTogglePermission(perm.key)}
                          onRemoveOverride={() => onRemoveOverride(perm.key)}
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

function UserSystemPermissionCard({ group, isExpanded, onToggleExpand, getEffectiveValue, isUserOverridden, onTogglePermission, onRemoveOverride, onToggleBulk }: {
  group: SystemPermissionGroup;
  isExpanded: boolean;
  onToggleExpand: () => void;
  getEffectiveValue: (k: string) => boolean;
  isUserOverridden: (k: string) => boolean;
  onTogglePermission: (k: string) => void;
  onRemoveOverride: (k: string) => void;
  onToggleBulk: (keys: string[]) => void;
}) {
  const keys = group.permissions.map(p => p.key);
  const allowedCount = keys.filter(k => getEffectiveValue(k)).length;
  const overriddenCount = keys.filter(k => isUserOverridden(k)).length;
  const allAllowed = allowedCount === keys.length;
  const someAllowed = allowedCount > 0 && allowedCount < keys.length;

  return (
    <div>
      <div className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50 cursor-pointer transition-all" onClick={onToggleExpand}>
        {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-100">
          <Shield className="w-4 h-4 text-slate-600" />
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold text-slate-800">{group.label}</span>
          <span className="text-xs text-slate-400 ml-2">{group.description}</span>
        </div>
        {overriddenCount > 0 && (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">{overriddenCount} ozel</span>
        )}
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
          allAllowed ? 'bg-emerald-100 text-emerald-700' : someAllowed ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
        }`}>
          {allowedCount}/{keys.length}
        </span>
        <button
          onClick={e => { e.stopPropagation(); onToggleBulk(keys); }}
          className={`p-1 rounded transition-all ${allAllowed ? 'text-emerald-600 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'}`}
        >
          {allAllowed ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        </button>
      </div>

      {isExpanded && (
        <div className="pb-2">
          {group.permissions.map(perm => (
            <div key={perm.key} className={`flex items-center justify-between pl-16 pr-4 py-2 hover:bg-slate-50 transition-all ${isUserOverridden(perm.key) ? 'bg-amber-50/50' : ''}`}>
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-600">{perm.label}</span>
                {isUserOverridden(perm.key) && (
                  <span className="text-[9px] font-medium px-1 py-0.5 rounded bg-amber-100 text-amber-600">OZEL</span>
                )}
              </div>
              <UserPermToggle
                permKey={perm.key}
                effective={getEffectiveValue(perm.key)}
                overridden={isUserOverridden(perm.key)}
                onToggle={() => onTogglePermission(perm.key)}
                onRemoveOverride={() => onRemoveOverride(perm.key)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
