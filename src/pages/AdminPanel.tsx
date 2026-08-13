import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Users, Mail, Calendar, Shield, TrendingUp, Trash2, UserPlus, X, CreditCard as Edit2, Key, Building2, Search, DollarSign, CreditCard, UserCog, FileSpreadsheet, Download, KeyRound, Fingerprint, Loader2, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { TenantManagement } from '../components/TenantManagement';
import { PricingManagement } from '../components/PricingManagement';
import { IyzicoSubscriptionManagement } from '../components/IyzicoSubscription';
import { RoleManagement } from '../components/RoleManagement';
import UserPermissionModal from '../components/UserPermissionModal';
import BulkUserUpload from '../components/BulkUserUpload';
import Pagination from '../components/Pagination';
import APIManagement from './APIManagement';

interface User {
  id: string;
  email: string;
  created_at: string;
  full_name: string | null;
  plan_type: string;
  billing_period: string;
  role: string;
  cv_analyses_used: number;
  cv_analyses_limit: number;
  subscription_status: string;
  tenant_id: string;
  custom_role_id: string | null;
}

interface Tenant {
  id: string;
  tenant_code: string;
  tenant_name: string;
  is_active: boolean;
}

export function AdminPanel() {
  const { user: currentUser, userProfile } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [updatingRole, setUpdatingRole] = useState<string | null>(null);
  const [updatingPlan, setUpdatingPlan] = useState<string | null>(null);
  const [updatingBillingPeriod, setUpdatingBillingPeriod] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [updatingUser, setUpdatingUser] = useState(false);
  const [editForm, setEditForm] = useState({ email: '', password: '' });
  const [activeTab, setActiveTab] = useState<'users' | 'tenants' | 'api' | 'pricing' | 'subscriptions' | 'roles' | 'mail' | 'mfa'>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [permissionUser, setPermissionUser] = useState<User | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [resettingPasswords, setResettingPasswords] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const [newUser, setNewUser] = useState({
    email: '',
    password: '',
    fullName: '',
    planType: 'free',
    tenantId: '',
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const [usersRes, tenantsRes] = await Promise.all([
        supabase
          .from('user_profiles')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('tenants')
          .select('id, tenant_code, tenant_name, is_active')
          .eq('is_active', true)
          .order('tenant_name', { ascending: true })
      ]);

      if (usersRes.error) throw usersRes.error;
      if (tenantsRes.error) throw tenantsRes.error;

      setUsers(usersRes.data || []);
      setTenants(tenantsRes.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const getPlanBadgeColor = (plan: string) => {
    switch (plan) {
      case 'free':
        return 'bg-slate-100 text-slate-700 border border-slate-200';
      case 'basic':
        return 'bg-blue-100 text-blue-700 border border-blue-200';
      case 'plus':
        return 'bg-emerald-100 text-emerald-700 border border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700 border border-slate-200';
    }
  };

  const getRoleBadgeColor = (role: string) => {
    if (role === 'superadmin') return 'bg-purple-100 text-purple-700 border border-purple-200';
    if (role === 'admin') return 'bg-red-100 text-red-700 border border-red-200';
    return 'bg-slate-100 text-slate-700 border border-slate-200';
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-emerald-100 text-emerald-700 border border-emerald-200';
      case 'cancelled':
        return 'bg-amber-100 text-amber-700 border border-amber-200';
      case 'expired':
        return 'bg-red-100 text-red-700 border border-red-200';
      default:
        return 'bg-slate-100 text-slate-700 border border-slate-200';
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      setDeleting(userId);
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No session');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-user`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ userId }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to delete user');
      }

      await fetchUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Kullanıcı silinirken hata oluştu');
    } finally {
      setDeleting(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setCreating(true);
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No session');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-user`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(newUser),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create user');
      }

      setShowCreateModal(false);
      setNewUser({ email: '', password: '', fullName: '', planType: 'free', tenantId: '' });
      await fetchUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Kullanıcı oluşturulurken hata oluştu');
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (userId: string, newRole: 'user' | 'admin' | 'superadmin') => {
    try {
      setUpdatingRole(userId);

      const { data, error } = await supabase.rpc('update_user_role', {
        target_user_id: userId,
        new_role: newRole
      });

      if (error) throw error;

      setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u));

    } catch (err) {
      alert(err instanceof Error ? err.message : 'Rol güncellenirken hata oluştu');
    } finally {
      setUpdatingRole(null);
    }
  };

  const handlePlanChange = async (userId: string, newPlan: 'free' | 'basic' | 'plus') => {
    try {
      setUpdatingPlan(userId);

      const { data, error } = await supabase.rpc('update_user_plan', {
        target_user_id: userId,
        new_plan: newPlan
      });

      if (error) throw error;

      await fetchUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Plan güncellenirken hata oluştu');
    } finally {
      setUpdatingPlan(null);
    }
  };

  const handleBillingPeriodChange = async (userId: string, newPeriod: 'monthly' | 'annual') => {
    try {
      setUpdatingBillingPeriod(userId);

      const { data, error } = await supabase.rpc('update_user_billing_period', {
        target_user_id: userId,
        new_period: newPeriod
      });

      if (error) throw error;

      await fetchUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Faturalama dönemi güncellenirken hata oluştu');
    } finally {
      setUpdatingBillingPeriod(null);
    }
  };

  const handleEditUser = (user: User) => {
    setEditingUser(user);
    setEditForm({ email: user.email, password: '' });
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      setUpdatingUser(true);
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No session');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/update-user`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userId: editingUser.id,
            email: editForm.email !== editingUser.email ? editForm.email : undefined,
            password: editForm.password || undefined,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || `Failed to update user (${response.status})`);
      }

      setEditingUser(null);
      setEditForm({ email: '', password: '' });
      await fetchUsers();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kullanıcı güncellenirken hata oluştu';
      alert(`Hata: ${msg}`);
    } finally {
      setUpdatingUser(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-cyan-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600 font-medium">Yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-cyan-50 flex items-center justify-center p-4">
        <div className="bg-red-50 border-2 border-red-200 text-red-800 p-6 rounded-xl max-w-md shadow-lg">
          <h3 className="font-bold text-lg mb-2">Hata</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  const isSuperAdmin = userProfile?.role === 'superadmin';
  const currentTenantId = userProfile?.tenant_id;

  const filteredUsers = (isSuperAdmin ? users : users.filter(u => u.tenant_id === currentTenantId))
    .filter(user => {
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return (
        user.email.toLowerCase().includes(query) ||
        user.full_name?.toLowerCase().includes(query) ||
        user.role.toLowerCase().includes(query) ||
        user.plan_type.toLowerCase().includes(query)
      );
    });

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const stats = {
    total: filteredUsers.length,
    admins: filteredUsers.filter(u => u.role === 'admin' || u.role === 'superadmin').length,
    free: filteredUsers.filter(u => u.plan_type === 'free').length,
    basic: filteredUsers.filter(u => u.plan_type === 'basic').length,
    plus: filteredUsers.filter(u => u.plan_type === 'plus').length,
  };

  const generatePassword = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghjkmnpqrstuvwxyz';
    const digits = '23456789';
    const special = '!@#$%&*';
    const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)];
    let pw = pick(upper) + pick(upper) + pick(lower) + pick(lower) + pick(lower) + pick(digits) + pick(digits) + pick(special);
    const all = upper + lower + digits + special;
    while (pw.length < 12) pw += pick(all);
    return pw.split('').sort(() => Math.random() - 0.5).join('');
  };

  const handleBulkPasswordReset = async () => {
    const targetUsers = filteredUsers.filter(u => u.id !== currentUser?.id);
    if (targetUsers.length === 0) return;

    const confirmed = window.confirm(
      `${targetUsers.length} kullanicinin sifresi sifirlanacak ve yeni sifreler CSV olarak indirilecektir. Devam etmek istiyor musunuz?`
    );
    if (!confirmed) return;

    setResettingPasswords(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { alert('Oturum bulunamadi'); setResettingPasswords(false); return; }

    const resetResults: { fullName: string; email: string; password: string; success: boolean }[] = [];

    for (const user of targetUsers) {
      const newPassword = generatePassword();
      try {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/update-user`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
              'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ userId: user.id, password: newPassword }),
          }
        );
        if (response.ok) {
          resetResults.push({ fullName: user.full_name || '', email: user.email, password: newPassword, success: true });
        } else {
          resetResults.push({ fullName: user.full_name || '', email: user.email, password: newPassword, success: false });
        }
      } catch {
        resetResults.push({ fullName: user.full_name || '', email: user.email, password: newPassword, success: false });
      }
    }

    const successResults = resetResults.filter(r => r.success);
    if (successResults.length > 0) {
      const header = 'Ad Soyad,Email,Yeni Sifre\n';
      const rows = successResults.map(r => `"${r.fullName}","${r.email}","${r.password}"`).join('\n');
      const csv = '\uFEFF' + header + rows;
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sifre_sifirlama_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    }

    alert(`${successResults.length}/${targetUsers.length} kullanicinin sifresi basariyla sifirlandi.`);
    setResettingPasswords(false);
  };

  const handleExportUsers = () => {
    const header = 'Ad Soyad,Email,Rol,Plan,Tenant,Kayit Tarihi\n';
    const rows = filteredUsers.map(u => {
      const tenantName = tenants.find(t => t.id === u.tenant_id)?.tenant_name || '-';
      return `"${u.full_name || ''}","${u.email}","${u.role}","${u.plan_type}","${tenantName}","${new Date(u.created_at).toLocaleDateString('tr-TR')}"`;
    }).join('\n');
    const csv = '\uFEFF' + header + rows;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kullanici_listesi_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="max-w-[1600px] mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-600 to-cyan-500 flex items-center justify-center shadow-lg">
              <Shield className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900 mb-0.5">Admin Panel</h1>
              <p className="text-slate-500 text-sm">Kullanici ve sistem yonetimi</p>
            </div>
          </div>
          {activeTab === 'users' && (
            <div className="flex items-center gap-3 flex-wrap">
              {isSuperAdmin && (
                <>
                  <button
                    onClick={handleExportUsers}
                    className="flex items-center gap-2 bg-white border-2 border-slate-300 text-slate-700 px-4 py-2.5 rounded-xl hover:bg-slate-50 hover:border-slate-400 transition-all font-semibold text-sm"
                  >
                    <Download className="w-4 h-4" />
                    Kullanicilari Indir
                  </button>
                  <button
                    onClick={handleBulkPasswordReset}
                    disabled={resettingPasswords}
                    className="flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-4 py-2.5 rounded-xl hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg font-semibold text-sm disabled:opacity-50"
                  >
                    <KeyRound className="w-4 h-4" />
                    {resettingPasswords ? 'Sifirlaniyor...' : 'Toplu Sifre Sifirla'}
                  </button>
                  <button
                    onClick={() => setShowBulkUpload(true)}
                    className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-500 text-white px-4 py-2.5 rounded-xl hover:from-emerald-700 hover:to-teal-600 transition-all shadow-lg font-semibold text-sm"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Excel ile Toplu Ekle
                  </button>
                </>
              )}
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-2 bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-4 py-2.5 rounded-xl hover:from-sky-700 hover:to-cyan-600 transition-all shadow-lg font-semibold text-sm"
              >
                <UserPlus className="w-4 h-4" />
                Yeni Kullanıcı Ekle
              </button>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 mb-6 overflow-hidden">
          <div className="flex border-b border-slate-200">
            <button
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-2 px-6 py-4 font-semibold transition-all relative ${
                activeTab === 'users'
                  ? 'text-sky-600 bg-sky-50'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Users className="w-5 h-5" />
              <span>Kullanıcı Yönetimi</span>
              {activeTab === 'users' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600"></div>
              )}
            </button>
            {isSuperAdmin && (
              <>
                <button
                  onClick={() => setActiveTab('tenants')}
                  className={`flex items-center gap-2 px-6 py-4 font-semibold transition-all relative ${
                    activeTab === 'tenants'
                      ? 'text-sky-600 bg-sky-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="w-5 h-5" />
                  <span>Tenant Yönetimi</span>
                  {activeTab === 'tenants' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600"></div>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('api')}
                  className={`flex items-center gap-2 px-6 py-4 font-semibold transition-all relative ${
                    activeTab === 'api'
                      ? 'text-sky-600 bg-sky-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Key className="w-5 h-5" />
                  <span>API Yönetimi</span>
                  {activeTab === 'api' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600"></div>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('pricing')}
                  className={`flex items-center gap-2 px-6 py-4 font-semibold transition-all relative ${
                    activeTab === 'pricing'
                      ? 'text-sky-600 bg-sky-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <DollarSign className="w-5 h-5" />
                  <span>Fiyat Yönetimi</span>
                  {activeTab === 'pricing' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600"></div>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('subscriptions')}
                  className={`flex items-center gap-2 px-6 py-4 font-semibold transition-all relative ${
                    activeTab === 'subscriptions'
                      ? 'text-sky-600 bg-sky-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-5 h-5" />
                  <span>iyzico Abonelik</span>
                  {activeTab === 'subscriptions' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600"></div>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('roles')}
                  className={`flex items-center gap-2 px-6 py-4 font-semibold transition-all relative ${
                    activeTab === 'roles'
                      ? 'text-sky-600 bg-sky-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <UserCog className="w-5 h-5" />
                  <span>Rol Yönetimi</span>
                  {activeTab === 'roles' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600"></div>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('mail')}
                  className={`flex items-center gap-2 px-6 py-4 font-semibold transition-all relative ${
                    activeTab === 'mail'
                      ? 'text-sky-600 bg-sky-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Mail className="w-5 h-5" />
                  <span>Mail Ayarlari</span>
                  {activeTab === 'mail' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600"></div>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('mfa')}
                  className={`flex items-center gap-2 px-6 py-4 font-semibold transition-all relative ${
                    activeTab === 'mfa'
                      ? 'text-sky-600 bg-sky-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Fingerprint className="w-5 h-5" />
                  <span>MFA Yonetimi</span>
                  {activeTab === 'mfa' && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600"></div>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {activeTab === 'tenants' ? (
          <TenantManagement />
        ) : activeTab === 'api' ? (
          <APIManagement />
        ) : activeTab === 'pricing' ? (
          <PricingManagement />
        ) : activeTab === 'subscriptions' ? (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <IyzicoSubscriptionManagement />
          </div>
        ) : activeTab === 'roles' ? (
          <RoleManagement />
        ) : activeTab === 'mail' ? (
          <MailSettings tenantId={userProfile?.tenant_id} />
        ) : activeTab === 'mfa' ? (
          <MFAManagement />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                    <Users className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
                <p className="text-sm text-slate-600 mb-1 font-medium">Total Users</p>
                <p className="text-3xl font-bold text-slate-900">{stats.total}</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center">
                    <Shield className="w-6 h-6 text-red-600" />
                  </div>
                </div>
                <p className="text-sm text-slate-600 mb-1 font-medium">Admins</p>
                <p className="text-3xl font-bold text-slate-900">{stats.admins}</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-slate-600" />
                  </div>
                </div>
                <p className="text-sm text-slate-600 mb-1 font-medium">Free Plan</p>
                <p className="text-3xl font-bold text-slate-900">{stats.free}</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
                <p className="text-sm text-slate-600 mb-1 font-medium">Basic Plan</p>
                <p className="text-3xl font-bold text-slate-900">{stats.basic}</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-emerald-600" />
                  </div>
                </div>
                <p className="text-sm text-slate-600 mb-1 font-medium">Plus Plan</p>
                <p className="text-3xl font-bold text-slate-900">{stats.plus}</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 mb-6 p-6">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  placeholder="Kullanıcı ara... (email, isim, rol, plan)"
                  className="w-full pl-12 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        User
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Email
                      </th>
                      {isSuperAdmin && (
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Tenant
                        </th>
                      )}
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Plan
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Billing
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Role
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Usage
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Joined
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {paginatedUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-11 w-11 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center shadow-md">
                              <span className="text-white font-bold text-base">
                                {user.full_name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div className="ml-3">
                              <div className="text-sm font-semibold text-slate-900">
                                {user.full_name || 'No name'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center text-sm text-slate-600">
                            <Mail className="w-4 h-4 mr-2 text-slate-400" />
                            {user.email}
                          </div>
                        </td>
                        {isSuperAdmin && (
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex flex-col">
                              <span className="text-xs font-semibold text-slate-900">
                                {tenants.find(t => t.id === user.tenant_id)?.tenant_name || 'N/A'}
                              </span>
                              <span className="text-xs text-slate-500 font-mono">
                                {user.tenant_id.substring(0, 8)}...
                              </span>
                            </div>
                          </td>
                        )}
                        <td className="px-6 py-4 whitespace-nowrap">
                          {isSuperAdmin ? (
                            <select
                              value={user.plan_type}
                              onChange={(e) => handlePlanChange(user.id, e.target.value as 'free' | 'basic' | 'plus')}
                              disabled={updatingPlan === user.id}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${getPlanBadgeColor(user.plan_type)}`}
                            >
                              <option value="free">PLUS</option>
                              <option value="basic">BASIC</option>
                              <option value="plus">PLUS</option>
                            </select>
                          ) : (
                            <span className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${getPlanBadgeColor(user.plan_type)}`}>
                              {user.plan_type.toUpperCase()}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {isSuperAdmin ? (
                            <select
                              value={user.billing_period || 'monthly'}
                              onChange={(e) => handleBillingPeriodChange(user.id, e.target.value as 'monthly' | 'annual')}
                              disabled={updatingBillingPeriod === user.id}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed bg-slate-100 text-slate-700 border border-slate-200"
                            >
                              <option value="monthly">MONTHLY</option>
                              <option value="annual">ANNUAL</option>
                            </select>
                          ) : (
                            <span className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                              {(user.billing_period || 'monthly').toUpperCase()}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {isSuperAdmin ? (
                            <select
                              value={user.role}
                              onChange={(e) => handleRoleChange(user.id, e.target.value as 'user' | 'admin' | 'superadmin')}
                              disabled={updatingRole === user.id || user.id === currentUser?.id}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${getRoleBadgeColor(user.role)}`}
                            >
                              <option value="user">USER</option>
                              <option value="admin">ADMIN</option>
                              <option value="superadmin">SUPERADMIN</option>
                            </select>
                          ) : user.role === 'superadmin' ? (
                            <span className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${getRoleBadgeColor(user.role)}`}>
                              {user.role.toUpperCase()}
                            </span>
                          ) : (
                            <select
                              value={user.role}
                              onChange={(e) => handleRoleChange(user.id, e.target.value as 'user' | 'admin' | 'superadmin')}
                              disabled={updatingRole === user.id || user.id === currentUser?.id}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${getRoleBadgeColor(user.role)}`}
                            >
                              <option value="user">USER</option>
                              <option value="admin">ADMIN</option>
                            </select>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-3 py-1.5 inline-flex text-xs leading-5 font-semibold rounded-lg ${getStatusBadgeColor(user.subscription_status)}`}>
                            {user.subscription_status.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">
                          {user.cv_analyses_used} / {user.cv_analyses_limit === 999999 ? '∞' : user.cv_analyses_limit}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center text-xs text-slate-500">
                            <Calendar className="w-4 h-4 mr-2" />
                            {new Date(user.created_at).toLocaleDateString('tr-TR')}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleEditUser(user)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Kullanıcıyı düzenle"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setPermissionUser(user)}
                              className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                              title="Kullanıcı izinleri"
                            >
                              <Shield className="w-4 h-4" />
                            </button>
                            {(isSuperAdmin || user.role !== 'superadmin') && (
                              <button
                                onClick={() => handleDeleteUser(user.id)}
                                disabled={deleting === user.id || user.id === currentUser?.id}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                title={user.id === currentUser?.id ? 'Kendinizi silemezsiniz' : 'Kullanıcıyı sil'}
                              >
                                {deleting === user.id ? (
                                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600"></div>
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredUsers.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
                itemsPerPageOptions={[10, 20, 50, 100]}
                labelTotal="kullanici"
                labelPerPage="Sayfa basina:"
                labelOf="/"
              />
            </div>

            {editingUser && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full">
                  <div className="flex items-center justify-between p-6 border-b border-slate-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                        <Edit2 className="w-5 h-5 text-blue-600" />
                      </div>
                      <h2 className="text-xl font-bold text-slate-900">Kullanıcıyı Düzenle</h2>
                    </div>
                    <button
                      onClick={() => setEditingUser(null)}
                      className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleUpdateUser} className="p-6 space-y-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4">
                      <p className="text-sm text-blue-800 font-medium">
                        <strong>Kullanıcı:</strong> {editingUser.full_name || 'İsimsiz'}
                      </p>
                      <p className="text-xs text-blue-600 mt-1">
                        Mevcut e-posta: {editingUser.email}
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">
                        Yeni Email (opsiyonel)
                      </label>
                      <input
                        type="email"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder={editingUser.email}
                      />
                      <p className="text-xs text-slate-500 mt-1">Değiştirmek istemiyorsanız boş bırakın</p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">
                        Yeni Şifre (opsiyonel)
                      </label>
                      <input
                        type="password"
                        value={editForm.password}
                        onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Minimum 6 karakter"
                        minLength={6}
                      />
                      <p className="text-xs text-slate-500 mt-1">Değiştirmek istemiyorsanız boş bırakın</p>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                      <p className="text-xs text-amber-800">
                        ⚠️ Email değişikliği yapılırsa kullanıcının oturumu sonlanacaktır.
                      </p>
                    </div>

                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setEditingUser(null)}
                        className="flex-1 px-6 py-3 border-2 border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 transition-colors font-semibold"
                      >
                        İptal
                      </button>
                      <button
                        type="submit"
                        disabled={updatingUser || (!editForm.email && !editForm.password) || (editForm.email === editingUser.email && !editForm.password)}
                        className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:from-blue-700 hover:to-cyan-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
                      >
                        {updatingUser ? 'Güncelleniyor...' : 'Güncelle'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {showCreateModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full">
                  <div className="flex items-center justify-between p-6 border-b border-slate-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                        <UserPlus className="w-5 h-5 text-blue-600" />
                      </div>
                      <h2 className="text-xl font-bold text-slate-900">Yeni Kullanıcı Oluştur</h2>
                    </div>
                    <button
                      onClick={() => setShowCreateModal(false)}
                      className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateUser} className="p-6 space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={newUser.email}
                        onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="kullanici@example.com"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">
                        Şifre
                      </label>
                      <input
                        type="password"
                        required
                        value={newUser.password}
                        onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Minimum 6 karakter"
                        minLength={6}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">
                        Ad Soyad
                      </label>
                      <input
                        type="text"
                        value={newUser.fullName}
                        onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="John Doe"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">
                        Plan Tipi
                      </label>
                      <select
                        value={newUser.planType}
                        onChange={(e) => setNewUser({ ...newUser, planType: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="free">Free</option>
                        <option value="basic">Basic</option>
                        <option value="plus">Plus</option>
                      </select>
                    </div>

                    {isSuperAdmin && (
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">
                          Tenant *
                        </label>
                        <select
                          value={newUser.tenantId}
                          onChange={(e) => setNewUser({ ...newUser, tenantId: e.target.value })}
                          required
                          className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value="">Tenant seçin...</option>
                          {tenants.map((tenant) => (
                            <option key={tenant.id} value={tenant.id}>
                              {tenant.tenant_name} ({tenant.tenant_code})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setShowCreateModal(false)}
                        className="flex-1 px-6 py-3 border-2 border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 transition-colors font-semibold"
                      >
                        İptal
                      </button>
                      <button
                        type="submit"
                        disabled={creating}
                        className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:from-blue-700 hover:to-cyan-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
                      >
                        {creating ? 'Oluşturuluyor...' : 'Kullanıcı Oluştur'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {permissionUser && (
              <UserPermissionModal
                userId={permissionUser.id}
                userName={permissionUser.full_name || ''}
                userEmail={permissionUser.email}
                userRole={permissionUser.role}
                tenantId={permissionUser.tenant_id}
                customRoleId={permissionUser.custom_role_id}
                onClose={() => setPermissionUser(null)}
                onSaved={() => fetchUsers()}
              />
            )}
          </>
        )}

        {showBulkUpload && (
          <BulkUserUpload
            tenants={tenants}
            onComplete={() => fetchUsers()}
            onClose={() => setShowBulkUpload(false)}
          />
        )}
      </div>
    </div>
  );
}

function MailSettings({ tenantId }: { tenantId?: string }) {
  const [resendApiKey, setResendApiKey] = useState('');
  const [sessionReportEmail, setSessionReportEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    const fetchSettings = async () => {
      setLoading(true);
      const { data } = await supabase
        .from('tenants')
        .select('resend_api_key, session_report_email')
        .eq('id', tenantId)
        .maybeSingle();
      if (data) {
        setResendApiKey(data.resend_api_key || '');
        setSessionReportEmail(data.session_report_email || '');
      }
      setLoading(false);
    };
    fetchSettings();
  }, [tenantId]);

  const handleSave = async () => {
    if (!tenantId) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { error: updateError } = await supabase
        .from('tenants')
        .update({
          resend_api_key: resendApiKey.trim() || null,
          session_report_email: sessionReportEmail.trim() || null,
        })
        .eq('id', tenantId);
      if (updateError) throw updateError;
      setSuccess('Mail ayarlari basariyla kaydedildi');
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilirken hata olustu');
    } finally {
      setSaving(false);
    }
  };

  const handleTestEmail = async () => {
    if (!resendApiKey.trim()) {
      setError('Resend API Key giriniz');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { data, error: fnError } = await supabase.functions.invoke('send-assignment-notification', {
        body: {
          assignedUserIds: ['__test__'],
          title: 'Test Mail',
          type: 'test',
        },
      });
      if (fnError) {
        const errMsg = typeof fnError === 'object' && fnError.message ? fnError.message : String(fnError);
        if (errMsg.includes('Resend API key not configured')) {
          setError('Resend API key henuz kaydedilmedi. Lutfen once Kaydet butonuna basin.');
        } else {
          setSuccess('Baglanti basarili! Resend API key yapilandirilmis.');
        }
      } else if (data?.error) {
        if (data.error.includes('Resend API key not configured')) {
          setError('Resend API key henuz kaydedilmedi. Lutfen once Kaydet butonuna basin.');
        } else if (data.error.includes('No user profiles found')) {
          setSuccess('Baglanti basarili! Resend API key gecerli ve aktif.');
        } else {
          setError(`Test sonucu: ${data.error}`);
        }
      } else {
        setSuccess('Baglanti basarili! Resend API key gecerli.');
      }
      setTimeout(() => { setSuccess(''); setError(''); }, 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test sirasinda hata olustu');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 flex items-center justify-center">
        <div className="animate-spin w-6 h-6 border-2 border-sky-600 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 bg-gradient-to-r from-emerald-50 to-teal-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <Mail className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Mail Bildirim Ayarlari</h2>
              <p className="text-sm text-slate-500">Gorev atama ve oturum raporu bildirimlerini yapilandirin</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
          )}
          {success && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-sm">{success}</div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Resend API Key</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={resendApiKey}
                  onChange={(e) => setResendApiKey(e.target.value)}
                  placeholder="re_xxxxxxxxxxxxx"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showKey ? <X className="w-4 h-4" /> : <Key className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Resend.com panelinden aldiyiniz API key. Mail gonderimleri icin gereklidir.
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Oturum Rapor Mail Adresi</label>
            <input
              type="text"
              value={sessionReportEmail}
              onChange={(e) => setSessionReportEmail(e.target.value)}
              placeholder="yonetici@firma.com, hr@firma.com"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all text-sm"
            />
            <p className="mt-1.5 text-xs text-slate-400">
              Oturum tamamlandiginda analiz raporu bu mail adres(ler)ine gonderilir. Birden fazla icin virgul ile ayirin.
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
            <h3 className="text-sm font-semibold text-slate-700 mb-2">Otomatik Mail Bildirimleri</h3>
            <div className="space-y-2 text-sm text-slate-600">
              <div className="flex items-start gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0"></div>
                <span><strong>Gorev Atama:</strong> Bir kullaniciya gorev veya egitim atadiginizda, o kullanicinin mailine otomatik bildirim gider.</span>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0"></div>
                <span><strong>Oturum Raporu:</strong> Roleplay oturumu analiz edildikten sonra, yukaridaki mail adresine kriter bazli sonuc raporu gonderilir.</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-all text-sm"
            >
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
            <button
              onClick={handleTestEmail}
              disabled={saving || !resendApiKey.trim()}
              className="px-6 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-semibold hover:bg-slate-200 disabled:opacity-50 transition-all text-sm border border-slate-200"
            >
              Baglanti Test Et
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">Domain Dogrulama (Onemli)</h3>
        </div>
        <div className="p-6 text-sm text-slate-600 space-y-3">
          <p>
            Resend ucretsiz planinda <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">onboarding@resend.dev</code> gonderici adresi sadece
            Resend hesabinizdaki kayitli mail adresine gonderim yapar.
          </p>
          <p>
            Farkli kullanicilara da mail gonderebilmek icin Resend panelinden kendi domaininizi dogrulamaniz (DNS verify) gerekiyor.
            Domain dogrulandiktan sonra <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">noreply@sizindomain.com</code> gibi bir gonderici adresi kullanabilirsiniz.
          </p>
          <a
            href="https://resend.com/domains"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 font-medium"
          >
            Resend Domain Ayarlari
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
          </a>
        </div>
      </div>
    </div>
  );
}

interface MFAUser {
  id: string;
  full_name: string | null;
  email: string;
  tenant_id: string;
  role: string;
  mfa_enabled: boolean;
  mfa_factors_count: number;
  verified_factors: number;
  unverified_factors: number;
  factors: {
    id: string;
    friendly_name: string;
    status: string;
    factor_type: string;
    created_at: string;
    updated_at: string;
  }[];
}

function MFAManagement() {
  const [users, setUsers] = useState<MFAUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'enabled' | 'disabled' | 'stuck'>('all');
  const [deletingFactor, setDeletingFactor] = useState<string | null>(null);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const { userProfile } = useAuth();

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session');

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-mfa?action=users`,
        {
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load users');
      setUsers(data.users || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const deleteFactor = async (userId: string, factorId: string) => {
    setDeletingFactor(factorId);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session');

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-mfa?action=delete`,
        {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ user_id: userId, factor_id: factorId }),
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete factor');

      setToast({ message: 'MFA faktoru basariyla silindi', type: 'success' });
      await loadUsers();
    } catch (err: any) {
      setToast({ message: err.message, type: 'error' });
    } finally {
      setDeletingFactor(null);
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = !search ||
      u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase());

    if (filter === 'enabled') return matchesSearch && u.mfa_enabled;
    if (filter === 'disabled') return matchesSearch && !u.mfa_enabled && u.unverified_factors === 0;
    if (filter === 'stuck') return matchesSearch && !u.mfa_enabled && u.unverified_factors > 0;
    return matchesSearch;
  });

  const stats = {
    total: users.length,
    enabled: users.filter(u => u.mfa_enabled).length,
    disabled: users.filter(u => !u.mfa_enabled && u.unverified_factors === 0).length,
    stuck: users.filter(u => !u.mfa_enabled && u.unverified_factors > 0).length,
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-sky-500 animate-spin mr-3" />
        <span className="text-slate-600">Kullanici MFA durumlari yukleniyor...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
        <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-3" />
        <p className="text-red-600 font-medium">{error}</p>
        <button onClick={loadUsers} className="mt-4 text-sm text-sky-600 hover:text-sky-700 underline">
          Tekrar dene
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2 ${
          toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
              <p className="text-xs text-slate-500">Toplam Kullanici</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600">{stats.enabled}</p>
              <p className="text-xs text-slate-500">MFA Aktif</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
              <XCircle className="w-5 h-5 text-slate-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-600">{stats.disabled}</p>
              <p className="text-xs text-slate-500">MFA Yok</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600">{stats.stuck}</p>
              <p className="text-xs text-slate-500">Takili Kalmis</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Kullanici ara (isim veya email)..."
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none"
            />
          </div>
          <div className="flex gap-2">
            {[
              { key: 'all', label: 'Tumu' },
              { key: 'enabled', label: 'MFA Aktif' },
              { key: 'disabled', label: 'MFA Yok' },
              { key: 'stuck', label: 'Takili' },
            ].map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key as typeof filter)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  filter === f.key
                    ? 'bg-sky-100 text-sky-700 border border-sky-200'
                    : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              onClick={loadUsers}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100 transition-all"
            >
              Yenile
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-5 py-3.5 font-semibold text-slate-700">Kullanici</th>
                <th className="text-left px-5 py-3.5 font-semibold text-slate-700">Rol</th>
                <th className="text-center px-5 py-3.5 font-semibold text-slate-700">MFA Durumu</th>
                <th className="text-center px-5 py-3.5 font-semibold text-slate-700">Faktor Sayisi</th>
                <th className="text-right px-5 py-3.5 font-semibold text-slate-700">Islem</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                    Kullanici bulunamadi
                  </td>
                </tr>
              ) : (
                filteredUsers.map(user => (
                  <React.Fragment key={user.id}>
                    <tr className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-3.5">
                        <div>
                          <p className="font-medium text-slate-900">{user.full_name || '-'}</p>
                          <p className="text-xs text-slate-500">{user.email}</p>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                          user.role === 'superadmin' ? 'bg-purple-100 text-purple-700' :
                          user.role === 'admin' ? 'bg-blue-100 text-blue-700' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {user.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        {user.mfa_enabled ? (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium">
                            <CheckCircle className="w-3 h-3" /> Aktif
                          </span>
                        ) : user.unverified_factors > 0 ? (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 font-medium">
                            <AlertTriangle className="w-3 h-3" /> Takili
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 font-medium">
                            <XCircle className="w-3 h-3" /> Yok
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className="text-slate-600">{user.mfa_factors_count}</span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {user.mfa_factors_count > 0 && (
                          <button
                            onClick={() => setExpandedUser(expandedUser === user.id ? null : user.id)}
                            className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors font-medium"
                          >
                            {expandedUser === user.id ? 'Gizle' : 'Detay'}
                          </button>
                        )}
                      </td>
                    </tr>
                    {expandedUser === user.id && user.factors.length > 0 && (
                      <tr>
                        <td colSpan={5} className="px-5 py-4 bg-slate-50/80">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-slate-600 mb-3">MFA Faktorleri:</p>
                            {user.factors.map(factor => (
                              <div key={factor.id} className="flex items-center justify-between bg-white rounded-xl px-4 py-3 border border-slate-200">
                                <div className="flex items-center gap-3">
                                  <Fingerprint className={`w-4 h-4 ${factor.status === 'verified' ? 'text-emerald-500' : 'text-amber-500'}`} />
                                  <div>
                                    <p className="text-sm font-medium text-slate-800">
                                      {factor.friendly_name || 'TOTP Factor'}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                      Tip: {factor.factor_type} | Durum: {factor.status === 'verified' ? 'Dogrulanmis' : 'Dogrulanmamis'} | Olusturulma: {new Date(factor.created_at).toLocaleDateString('tr-TR')}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  onClick={() => deleteFactor(user.id, factor.id)}
                                  disabled={deletingFactor === factor.id}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors text-xs font-medium disabled:opacity-50"
                                >
                                  {deletingFactor === factor.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3 h-3" />
                                  )}
                                  Sil
                                </button>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
