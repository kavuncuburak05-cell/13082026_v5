import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import { useState, useEffect } from 'react';
import { Calendar, CreditCard, Package, Clock, User } from 'lucide-react';

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  plan_type: string;
  subscription_status: string;
  subscription_started_at: string;
  subscription_ends_at: string | null;
  billing_period: string;
  cv_analyses_used: number;
  cv_analyses_limit: number;
  created_at: string;
  tenant_id: string;
}

export default function ProfilePage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const translations = {
    tr: {
      title: 'Profil Bilgilerim',
      email: 'E-posta',
      fullName: 'Ad Soyad',
      tenantUser: 'Tenant/Kullanıcı',
      owner: 'Sahibi',
      membershipDetails: 'Üyelik Detayları',
      currentPlan: 'Mevcut Plan',
      subscriptionStatus: 'Abonelik Durumu',
      membershipDate: 'Üyelik Tarihi',
      subscriptionStart: 'Abonelik Başlangıç',
      subscriptionEnd: 'Abonelik Bitiş',
      billingPeriod: 'Fatura Dönemi',
      usageStats: 'Kullanım İstatistikleri',
      analysesUsed: 'Kullanılan Analiz',
      analysesLimit: 'Analiz Limiti',
      active: 'Aktif',
      cancelled: 'İptal Edildi',
      expired: 'Süresi Doldu',
      monthly: 'Aylık',
      annual: 'Yıllık',
      unlimited: 'Sınırsız',
      free: 'Ücretsiz',
      basic: 'Temel',
      plus: 'Plus',
    },
    en: {
      title: 'My Profile',
      email: 'Email',
      fullName: 'Full Name',
      tenantUser: 'Tenant/User',
      owner: 'Owner',
      membershipDetails: 'Membership Details',
      currentPlan: 'Current Plan',
      subscriptionStatus: 'Subscription Status',
      membershipDate: 'Membership Date',
      subscriptionStart: 'Subscription Start',
      subscriptionEnd: 'Subscription End',
      billingPeriod: 'Billing Period',
      usageStats: 'Usage Statistics',
      analysesUsed: 'Analyses Used',
      analysesLimit: 'Analyses Limit',
      active: 'Active',
      cancelled: 'Cancelled',
      expired: 'Expired',
      monthly: 'Monthly',
      annual: 'Annual',
      unlimited: 'Unlimited',
      free: 'Free',
      basic: 'Basic',
      plus: 'Plus',
    },
  };

  const t = translations[language];

  useEffect(() => {
    if (user) {
      fetchProfile();
    }
  }, [user]);

  async function fetchProfile() {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user?.id)
        .maybeSingle();

      if (error) throw error;
      if (data) setProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getPlanName = (plan: string) => {
    return t[plan as keyof typeof t] || plan;
  };

  const getStatusName = (status: string) => {
    return t[status as keyof typeof t] || status;
  };

  const getBillingPeriodName = (period: string) => {
    return t[period as keyof typeof t] || period;
  };

  const calculateSubscriptionEndDate = () => {
    if (!profile) return null;

    if (profile.subscription_ends_at) {
      return profile.subscription_ends_at;
    }

    const startDate = new Date(profile.subscription_started_at);
    let daysToAdd = 30;

    if (profile.plan_type === 'plus') {
      daysToAdd = 365;
    } else if (profile.plan_type === 'basic') {
      daysToAdd = 30;
    }

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + daysToAdd);

    return endDate.toISOString();
  };

  if (!user || loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-12 text-center">
          <User className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <p className="text-lg font-semibold text-slate-600">
            {language === 'tr' ? 'Profil bulunamadi' : 'Profile not found'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-gradient-to-r from-sky-600 to-cyan-500 rounded-2xl p-8 relative overflow-hidden">
          <div className="absolute inset-0 bg-grid opacity-10"></div>
          <div className="relative flex items-center gap-5">
            <div className="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center flex-shrink-0">
              <User className="w-10 h-10 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white mb-1">
                {profile.full_name || profile.email}
              </h1>
              <p className="text-white/80 text-sm">{profile.email}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className="px-3 py-1 bg-white/20 backdrop-blur-sm text-white rounded-full text-xs font-semibold">
                  {getPlanName(profile.plan_type).toString().toUpperCase()}
                </span>
                <span className="px-3 py-1 bg-white/20 backdrop-blur-sm text-white rounded-full text-xs font-semibold">
                  {getStatusName(profile.subscription_status)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
          <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
              <Package className="w-5 h-5 text-sky-600" />
            </div>
            {t.membershipDetails}
          </h2>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-sky-50 to-cyan-50 rounded-xl p-4 border border-sky-100">
              <div className="flex items-center gap-2 text-sm text-sky-600 mb-1">
                <CreditCard className="w-4 h-4" />
                <span className="font-semibold">{t.currentPlan}</span>
              </div>
              <p className="text-xl font-bold text-slate-900">
                {getPlanName(profile.plan_type)}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                <Clock className="w-4 h-4" />
                <span className="font-semibold">{t.subscriptionStatus}</span>
              </div>
              <p className="text-xl font-bold text-slate-900 capitalize">
                {getStatusName(profile.subscription_status)}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                <Calendar className="w-4 h-4" />
                <span className="font-semibold">{t.subscriptionStart}</span>
              </div>
              <p className="text-lg font-semibold text-slate-900">{formatDate(profile.subscription_started_at)}</p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                <Calendar className="w-4 h-4" />
                <span className="font-semibold">{t.subscriptionEnd}</span>
              </div>
              <p className="text-lg font-semibold text-slate-900">
                {formatDate(calculateSubscriptionEndDate())}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                <Calendar className="w-4 h-4" />
                <span className="font-semibold">{t.membershipDate}</span>
              </div>
              <p className="text-lg font-semibold text-slate-900">{formatDate(profile.created_at)}</p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                <CreditCard className="w-4 h-4" />
                <span className="font-semibold">{t.billingPeriod}</span>
              </div>
              <p className="text-lg font-semibold text-slate-900 capitalize">
                {getBillingPeriodName(profile.billing_period)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
          <h2 className="text-xl font-bold text-slate-900 mb-6">{t.usageStats}</h2>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-xl p-5 border border-emerald-100">
              <p className="text-sm font-semibold text-emerald-600 mb-1">{t.analysesUsed}</p>
              <p className="text-3xl font-bold text-slate-900">{profile.cv_analyses_used}</p>
            </div>
            <div className="bg-gradient-to-br from-sky-50 to-blue-50 rounded-xl p-5 border border-sky-100">
              <p className="text-sm font-semibold text-sky-600 mb-1">{t.analysesLimit}</p>
              <p className="text-3xl font-bold text-slate-900">
                {profile.cv_analyses_limit === -1 ? t.unlimited : profile.cv_analyses_limit}
              </p>
            </div>
          </div>

          <div>
            <div className="flex mb-2 items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {language === 'tr' ? 'Kullanim Orani' : 'Usage Rate'}
              </span>
              <span className="text-xs font-bold text-sky-600">
                {profile.cv_analyses_limit === -1
                  ? '0%'
                  : `${Math.round((profile.cv_analyses_used / profile.cv_analyses_limit) * 100)}%`
                }
              </span>
            </div>
            <div className="overflow-hidden h-3 rounded-full bg-slate-100">
              <div
                style={{
                  width: profile.cv_analyses_limit === -1
                    ? '0%'
                    : `${Math.min((profile.cv_analyses_used / profile.cv_analyses_limit) * 100, 100)}%`
                }}
                className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 rounded-full transition-all duration-500"
              ></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
