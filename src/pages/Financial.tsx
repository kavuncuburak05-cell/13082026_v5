import { useEffect, useState } from 'react';
import { DollarSign, Users, Package, TrendingUp, Calendar, CreditCard } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';

interface FinancialStats {
  totalUsers: number;
  freeUsers: number;
  basicUsers: number;
  plusUsers: number;
  monthlyRevenue: number;
  annualRevenue: number;
  monthlySubscriptions: number;
  annualSubscriptions: number;
}

export function Financial() {
  const { language } = useLanguage();
  const [stats, setStats] = useState<FinancialStats>({
    totalUsers: 0,
    freeUsers: 0,
    basicUsers: 0,
    plusUsers: 0,
    monthlyRevenue: 0,
    annualRevenue: 0,
    monthlySubscriptions: 0,
    annualSubscriptions: 0,
  });
  const [loading, setLoading] = useState(true);

  const translations = {
    tr: {
      title: 'Finansal Dashboard',
      subtitle: 'Finansal özet ve gelir analizi',
      totalUsers: 'Toplam Üye',
      packageDistribution: 'Paket Dağılımı',
      revenueOverview: 'Gelir Özeti',
      monthlyRevenue: 'Aylık Gelir',
      annualRevenue: 'Yıllık Gelir',
      totalRevenue: 'Toplam Gelir',
      freeUsers: 'Free Kullanıcılar',
      basicUsers: 'Basic Kullanıcılar',
      plusUsers: 'Plus Kullanıcılar',
      monthlySubscriptions: 'Aylık Abonelikler',
      annualSubscriptions: 'Yıllık Abonelikler',
      loading: 'Veriler yükleniyor...',
    },
    en: {
      title: 'Financial Dashboard',
      subtitle: 'Financial summary and revenue analysis',
      totalUsers: 'Total Users',
      packageDistribution: 'Package Distribution',
      revenueOverview: 'Revenue Overview',
      monthlyRevenue: 'Monthly Revenue',
      annualRevenue: 'Annual Revenue',
      totalRevenue: 'Total Revenue',
      freeUsers: 'Free Users',
      basicUsers: 'Basic Users',
      plusUsers: 'Plus Users',
      monthlySubscriptions: 'Monthly Subscriptions',
      annualSubscriptions: 'Annual Subscriptions',
      loading: 'Loading data...',
    },
  };

  const t = translations[language];

  const planPrices = {
    free: 0,
    basic: 149,
    plus: 599,
  };

  useEffect(() => {
    fetchFinancialStats();
  }, []);

  async function fetchFinancialStats() {
    try {
      setLoading(true);

      const { data: profiles, error } = await supabase
        .from('user_profiles')
        .select('plan_type, billing_period, user_count');

      if (error) throw error;

      const freeUsers = profiles?.filter(p => p.plan_type === 'free').length || 0;
      const basicUsers = profiles?.filter(p => p.plan_type === 'basic').length || 0;
      const plusUsers = profiles?.filter(p => p.plan_type === 'plus').length || 0;

      // Calculate revenue considering user_count for each subscription
      const monthlyBasicProfiles = profiles?.filter(p => p.plan_type === 'basic' && p.billing_period === 'monthly') || [];
      const annualBasicProfiles = profiles?.filter(p => p.plan_type === 'basic' && p.billing_period === 'annual') || [];
      const monthlyPlusProfiles = profiles?.filter(p => p.plan_type === 'plus' && p.billing_period === 'monthly') || [];
      const annualPlusProfiles = profiles?.filter(p => p.plan_type === 'plus' && p.billing_period === 'annual') || [];

      // Calculate revenue by multiplying price by user_count for each profile
      const monthlyBasicRevenue = monthlyBasicProfiles.reduce((sum, p) => sum + (planPrices.basic * (p.user_count || 1)), 0);
      const monthlyPlusRevenue = monthlyPlusProfiles.reduce((sum, p) => sum + (planPrices.plus * (p.user_count || 1)), 0);
      const annualBasicRevenue = annualBasicProfiles.reduce((sum, p) => sum + (planPrices.basic * 12 * (p.user_count || 1)), 0);
      const annualPlusRevenue = annualPlusProfiles.reduce((sum, p) => sum + (planPrices.plus * 12 * (p.user_count || 1)), 0);

      const monthlyRevenue = monthlyBasicRevenue + monthlyPlusRevenue;
      const annualRevenue = annualBasicRevenue + annualPlusRevenue;

      setStats({
        totalUsers: profiles?.length || 0,
        freeUsers,
        basicUsers,
        plusUsers,
        monthlyRevenue,
        annualRevenue,
        monthlySubscriptions: monthlyBasicProfiles.length + monthlyPlusProfiles.length,
        annualSubscriptions: annualBasicProfiles.length + annualPlusProfiles.length,
      });
    } catch (error) {
      console.error('Error fetching financial stats:', error);
    } finally {
      setLoading(false);
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-7xl mx-auto">

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-blue-50 rounded-lg">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-1">{t.totalUsers}</h3>
            <p className="text-3xl font-bold text-gray-900">{stats.totalUsers}</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-green-50 rounded-lg">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-1">{t.monthlyRevenue}</h3>
            <p className="text-3xl font-bold text-gray-900">{formatCurrency(stats.monthlyRevenue)}</p>
            <p className="text-xs text-gray-500 mt-2">{stats.monthlySubscriptions} {t.monthlySubscriptions.toLowerCase()}</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-purple-50 rounded-lg">
                <TrendingUp className="w-6 h-6 text-purple-600" />
              </div>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-1">{t.annualRevenue}</h3>
            <p className="text-3xl font-bold text-gray-900">{formatCurrency(stats.annualRevenue)}</p>
            <p className="text-xs text-gray-500 mt-2">{stats.annualSubscriptions} {t.annualSubscriptions.toLowerCase()}</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-orange-50 rounded-lg">
                <Calendar className="w-6 h-6 text-orange-600" />
              </div>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-1">{t.totalRevenue}</h3>
            <p className="text-3xl font-bold text-gray-900">{formatCurrency(stats.monthlyRevenue + stats.annualRevenue)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center space-x-2 mb-6">
              <Package className="w-5 h-5 text-gray-600" />
              <h2 className="text-xl font-bold text-gray-900">{t.packageDistribution}</h2>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-gray-700">{t.freeUsers}</span>
                  <span className="text-sm font-bold text-gray-900">{stats.freeUsers}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-gray-400 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${stats.totalUsers > 0 ? (stats.freeUsers / stats.totalUsers) * 100 : 0}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {stats.totalUsers > 0 ? ((stats.freeUsers / stats.totalUsers) * 100).toFixed(1) : 0}%
                </p>
              </div>

              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-blue-700">{t.basicUsers}</span>
                  <span className="text-sm font-bold text-blue-900">{stats.basicUsers}</span>
                </div>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${stats.totalUsers > 0 ? (stats.basicUsers / stats.totalUsers) * 100 : 0}%` }}
                  />
                </div>
                <p className="text-xs text-blue-600 mt-2">
                  {stats.totalUsers > 0 ? ((stats.basicUsers / stats.totalUsers) * 100).toFixed(1) : 0}%
                </p>
              </div>

              <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-green-700">{t.plusUsers}</span>
                  <span className="text-sm font-bold text-green-900">{stats.plusUsers}</span>
                </div>
                <div className="w-full bg-green-200 rounded-full h-2">
                  <div
                    className="bg-green-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${stats.totalUsers > 0 ? (stats.plusUsers / stats.totalUsers) * 100 : 0}%` }}
                  />
                </div>
                <p className="text-xs text-green-600 mt-2">
                  {stats.totalUsers > 0 ? ((stats.plusUsers / stats.totalUsers) * 100).toFixed(1) : 0}%
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center space-x-2 mb-6">
              <DollarSign className="w-5 h-5 text-gray-600" />
              <h2 className="text-xl font-bold text-gray-900">{t.revenueOverview}</h2>
            </div>

            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-gray-700">{t.monthlyRevenue}</span>
                  <span className="text-lg font-bold text-green-600">{formatCurrency(stats.monthlyRevenue)}</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                    <p className="text-xs text-blue-600 mb-1">Basic ({language === 'tr' ? 'Aylık' : 'Monthly'})</p>
                    <p className="text-sm font-bold text-blue-900">
                      {(() => {
                        const monthlyBasic = stats.monthlySubscriptions > 0
                          ? Math.round((stats.basicUsers / (stats.basicUsers + stats.plusUsers)) * stats.monthlySubscriptions)
                          : 0;
                        return monthlyBasic;
                      })()} {language === 'tr' ? 'kullanıcı' : 'users'}
                    </p>
                    <p className="text-xs text-blue-500 mt-1">
                      {formatCurrency((() => {
                        const monthlyBasic = stats.monthlySubscriptions > 0
                          ? Math.round((stats.basicUsers / (stats.basicUsers + stats.plusUsers)) * stats.monthlySubscriptions)
                          : 0;
                        return monthlyBasic * planPrices.basic;
                      })())}
                    </p>
                  </div>
                  <div className="p-3 bg-green-50 rounded-lg border border-green-100">
                    <p className="text-xs text-green-600 mb-1">Plus ({language === 'tr' ? 'Aylık' : 'Monthly'})</p>
                    <p className="text-sm font-bold text-green-900">
                      {(() => {
                        const monthlyPlus = stats.monthlySubscriptions > 0
                          ? Math.round((stats.plusUsers / (stats.basicUsers + stats.plusUsers)) * stats.monthlySubscriptions)
                          : 0;
                        return monthlyPlus;
                      })()} {language === 'tr' ? 'kullanıcı' : 'users'}
                    </p>
                    <p className="text-xs text-green-500 mt-1">
                      {formatCurrency((() => {
                        const monthlyPlus = stats.monthlySubscriptions > 0
                          ? Math.round((stats.plusUsers / (stats.basicUsers + stats.plusUsers)) * stats.monthlySubscriptions)
                          : 0;
                        return monthlyPlus * planPrices.plus;
                      })())}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-gray-700">{t.annualRevenue}</span>
                  <span className="text-lg font-bold text-purple-600">{formatCurrency(stats.annualRevenue)}</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                    <p className="text-xs text-blue-600 mb-1">Basic ({language === 'tr' ? 'Yıllık' : 'Annual'})</p>
                    <p className="text-sm font-bold text-blue-900">
                      {(() => {
                        const annualBasic = stats.annualSubscriptions > 0
                          ? Math.round((stats.basicUsers / (stats.basicUsers + stats.plusUsers)) * stats.annualSubscriptions)
                          : 0;
                        return annualBasic;
                      })()} {language === 'tr' ? 'kullanıcı' : 'users'}
                    </p>
                    <p className="text-xs text-blue-500 mt-1">
                      {formatCurrency((() => {
                        const annualBasic = stats.annualSubscriptions > 0
                          ? Math.round((stats.basicUsers / (stats.basicUsers + stats.plusUsers)) * stats.annualSubscriptions)
                          : 0;
                        return annualBasic * planPrices.basic * 12;
                      })())}
                    </p>
                  </div>
                  <div className="p-3 bg-green-50 rounded-lg border border-green-100">
                    <p className="text-xs text-green-600 mb-1">Plus ({language === 'tr' ? 'Yıllık' : 'Annual'})</p>
                    <p className="text-sm font-bold text-green-900">
                      {(() => {
                        const annualPlus = stats.annualSubscriptions > 0
                          ? Math.round((stats.plusUsers / (stats.basicUsers + stats.plusUsers)) * stats.annualSubscriptions)
                          : 0;
                        return annualPlus;
                      })()} {language === 'tr' ? 'kullanıcı' : 'users'}
                    </p>
                    <p className="text-xs text-green-500 mt-1">
                      {formatCurrency((() => {
                        const annualPlus = stats.annualSubscriptions > 0
                          ? Math.round((stats.plusUsers / (stats.basicUsers + stats.plusUsers)) * stats.annualSubscriptions)
                          : 0;
                        return annualPlus * planPrices.plus * 12;
                      })())}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-6">
                <div className="flex items-center justify-between p-4 bg-gradient-to-r from-orange-50 to-red-50 rounded-lg border border-orange-200">
                  <span className="text-sm font-bold text-gray-800">{t.totalRevenue}</span>
                  <span className="text-2xl font-bold text-orange-600">
                    {formatCurrency(stats.monthlyRevenue + stats.annualRevenue)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
