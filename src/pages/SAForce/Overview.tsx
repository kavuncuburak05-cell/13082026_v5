import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, TrendingUp, Calendar, DollarSign, Phone, Mail, CheckCircle, Clock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../contexts/LanguageContext';

interface DashboardStats {
  totalCustomers: number;
  activeDeals: number;
  totalRevenue: number;
  pendingActivities: number;
  recentInteractions: number;
  conversionRate: number;
}

export default function SAForceOverview() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState<DashboardStats>({
    totalCustomers: 0,
    activeDeals: 0,
    totalRevenue: 0,
    pendingActivities: 0,
    recentInteractions: 0,
    conversionRate: 0,
  });
  const [loading, setLoading] = useState(true);
  const [recentCustomers, setRecentCustomers] = useState<any[]>([]);
  const [upcomingActivities, setUpcomingActivities] = useState<any[]>([]);

  useEffect(() => {
    loadDashboardData();
  }, [user]);

  const loadDashboardData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Get user's tenant_id
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      // Load customers count
      const { count: customersCount } = await supabase
        .from('saforce_customers')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', profile.tenant_id);

      // Load active deals count and revenue
      const { data: deals } = await supabase
        .from('saforce_deals')
        .select('amount, stage')
        .eq('tenant_id', profile.tenant_id)
        .in('stage', ['lead', 'qualified', 'proposal', 'negotiation']);

      const totalRevenue = deals?.reduce((sum, deal) => sum + (Number(deal.amount) || 0), 0) || 0;

      // Load pending activities count
      const { count: activitiesCount } = await supabase
        .from('saforce_activities')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', profile.tenant_id)
        .eq('status', 'pending');

      // Load recent interactions count
      const { count: interactionsCount } = await supabase
        .from('saforce_interactions')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', profile.tenant_id)
        .gte('interaction_date', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());

      // Load recent customers
      const { data: customers } = await supabase
        .from('saforce_customers')
        .select('*')
        .eq('tenant_id', profile.tenant_id)
        .order('created_at', { ascending: false })
        .limit(5);

      // Load upcoming activities
      const { data: activities } = await supabase
        .from('saforce_activities')
        .select(`
          *,
          customer:saforce_customers(name, company)
        `)
        .eq('tenant_id', profile.tenant_id)
        .eq('status', 'pending')
        .order('due_date', { ascending: true })
        .limit(5);

      setStats({
        totalCustomers: customersCount || 0,
        activeDeals: deals?.length || 0,
        totalRevenue,
        pendingActivities: activitiesCount || 0,
        recentInteractions: interactionsCount || 0,
        conversionRate: 0,
      });

      setRecentCustomers(customers || []);
      setUpcomingActivities(activities || []);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
      case 'customer':
        return 'bg-green-100 text-green-800';
      case 'prospect':
        return 'bg-blue-100 text-blue-800';
      case 'inactive':
        return 'bg-gray-100 text-gray-800';
      case 'lost':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-6 py-4">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">SAForce CRM</h1>
          <p className="text-sm text-gray-600">
            {t('saforce.overview.subtitle', 'Manage your customer relationships and sales pipeline')}
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-4 hover:shadow-md transition-all cursor-pointer border border-gray-100"
               onClick={() => navigate('/saforce/customers')}>
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-blue-50 rounded-lg">
                <Users className="w-5 h-5 text-blue-600" />
              </div>
              <span className="text-xl font-bold text-gray-900">{stats.totalCustomers}</span>
            </div>
            <h3 className="text-xs font-medium text-gray-600">
              {t('saforce.stats.totalCustomers', 'Total Customers')}
            </h3>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 hover:shadow-md transition-all cursor-pointer border border-gray-100"
               onClick={() => navigate('/saforce/deals')}>
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-green-50 rounded-lg">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
              <span className="text-xl font-bold text-gray-900">{stats.activeDeals}</span>
            </div>
            <h3 className="text-xs font-medium text-gray-600">
              {t('saforce.stats.activeDeals', 'Active Deals')}
            </h3>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 hover:shadow-md transition-all border border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-purple-50 rounded-lg">
                <DollarSign className="w-5 h-5 text-purple-600" />
              </div>
              <span className="text-xl font-bold text-gray-900">
                ${(stats.totalRevenue / 1000).toFixed(1)}K
              </span>
            </div>
            <h3 className="text-xs font-medium text-gray-600">
              {t('saforce.stats.totalRevenue', 'Pipeline Value')}
            </h3>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 hover:shadow-md transition-all cursor-pointer border border-gray-100"
               onClick={() => navigate('/saforce/activities')}>
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-orange-50 rounded-lg">
                <Calendar className="w-5 h-5 text-orange-600" />
              </div>
              <span className="text-xl font-bold text-gray-900">{stats.pendingActivities}</span>
            </div>
            <h3 className="text-xs font-medium text-gray-600">
              {t('saforce.stats.pendingActivities', 'Pending Tasks')}
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Recent Customers */}
          <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900">
                {t('saforce.overview.recentCustomers', 'Recent Customers')}
              </h2>
              <button
                onClick={() => navigate('/saforce/customers')}
                className="text-xs text-blue-600 hover:text-blue-700 font-medium"
              >
                {t('common.viewAll', 'View All')}
              </button>
            </div>

            {recentCustomers.length === 0 ? (
              <div className="text-center py-8">
                <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">
                  {t('saforce.overview.noCustomers', 'No customers yet')}
                </p>
                <button
                  onClick={() => navigate('/saforce/customers/new')}
                  className="mt-4 text-blue-600 hover:text-blue-700 font-medium"
                >
                  {t('saforce.overview.addFirstCustomer', 'Add your first customer')}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {recentCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors border border-gray-100"
                    onClick={() => navigate(`/saforce/customers/${customer.id}`)}
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                        {customer.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-gray-900 truncate">{customer.name}</p>
                        <div className="flex items-center space-x-1 text-xs text-gray-500">
                          {customer.company && <span className="truncate">{customer.company}</span>}
                          {customer.email && customer.company && <span>•</span>}
                          {customer.email && (
                            <span className="truncate flex items-center">
                              <Mail className="w-3 h-3 mr-1" />
                              {customer.email}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ml-2 ${getStatusColor(customer.status)}`}>
                      {customer.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Activities */}
          <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900">
                {t('saforce.overview.upcomingActivities', 'Upcoming Activities')}
              </h2>
              <button
                onClick={() => navigate('/saforce/activities')}
                className="text-xs text-blue-600 hover:text-blue-700 font-medium"
              >
                {t('common.viewAll', 'View All')}
              </button>
            </div>

            {upcomingActivities.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">
                  {t('saforce.overview.noActivities', 'No upcoming activities')}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {upcomingActivities.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-start justify-between p-3 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors border border-gray-100"
                  >
                    <div className="flex items-start space-x-2 min-w-0">
                      <div className={`p-1.5 rounded-lg flex-shrink-0 ${
                        activity.type === 'call' ? 'bg-blue-50' :
                        activity.type === 'meeting' ? 'bg-green-50' :
                        activity.type === 'email' ? 'bg-purple-50' :
                        'bg-gray-50'
                      }`}>
                        {activity.type === 'call' && <Phone className="w-3.5 h-3.5 text-blue-600" />}
                        {activity.type === 'meeting' && <Calendar className="w-3.5 h-3.5 text-green-600" />}
                        {activity.type === 'email' && <Mail className="w-3.5 h-3.5 text-purple-600" />}
                        {activity.type === 'task' && <CheckCircle className="w-3.5 h-3.5 text-gray-600" />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-gray-900 truncate">{activity.subject}</p>
                        <p className="text-xs text-gray-500 truncate">
                          {activity.customer?.name} {activity.customer?.company && `(${activity.customer.company})`}
                        </p>
                        {activity.due_date && (
                          <div className="flex items-center mt-0.5 text-xs text-gray-500">
                            <Clock className="w-3 h-3 mr-1" />
                            {new Date(activity.due_date).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ml-2 ${getPriorityColor(activity.priority)}`}>
                      {activity.priority}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
