import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DollarSign, Plus, Search, Filter, TrendingUp, Clock, User, Building, Trash2, GripVertical } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../contexts/LanguageContext';

interface Deal {
  id: string;
  customer_id: string;
  name: string;
  amount: number;
  currency: string;
  stage: 'lead' | 'qualified' | 'proposal' | 'negotiation' | 'closed_won' | 'closed_lost';
  probability: number;
  expected_close_date: string | null;
  created_at: string;
  customer: {
    name: string;
    company: string | null;
  };
}

const stages = [
  { value: 'lead', label: 'Lead', color: 'bg-gray-100 text-gray-800', border: 'border-gray-300' },
  { value: 'qualified', label: 'Qualified', color: 'bg-blue-100 text-blue-800', border: 'border-blue-300' },
  { value: 'proposal', label: 'Proposal', color: 'bg-yellow-100 text-yellow-800', border: 'border-yellow-300' },
  { value: 'negotiation', label: 'Negotiation', color: 'bg-orange-100 text-orange-800', border: 'border-orange-300' },
  { value: 'closed_won', label: 'Closed Won', color: 'bg-green-100 text-green-800', border: 'border-green-300' },
  { value: 'closed_lost', label: 'Closed Lost', color: 'bg-red-100 text-red-800', border: 'border-red-300' },
];

export default function SAForceDeals() {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const { t } = useLanguage();
  const canCreate = hasPermission('saforce.deals.create');
  const canDelete = hasPermission('saforce.deals.delete');
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'pipeline' | 'list'>('pipeline');
  const [showAddModal, setShowAddModal] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [newDeal, setNewDeal] = useState({
    customer_id: '',
    name: '',
    description: '',
    amount: '',
    currency: 'TRY',
    stage: 'lead',
    probability: 25,
    expected_close_date: '',
    source: 'manual',
  });
  const [draggedDeal, setDraggedDeal] = useState<Deal | null>(null);

  useEffect(() => {
    loadDeals();
    loadCustomers();
  }, [user]);

  const loadDeals = async () => {
    if (!user) return;

    try {
      setLoading(true);

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from('saforce_deals')
        .select(`
          *,
          customer:saforce_customers(name, company)
        `)
        .eq('tenant_id', profile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDeals(data || []);
    } catch (error) {
      console.error('Error loading deals:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCustomers = async () => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from('saforce_customers')
        .select('id, name, company')
        .eq('tenant_id', profile.tenant_id)
        .order('name');

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      console.error('Error loading customers:', error);
    }
  };

  const handleAddDeal = async () => {
    if (!newDeal.customer_id || !newDeal.name || !newDeal.amount) {
      alert('Müşteri, isim ve tutar zorunludur!');
      return;
    }

    try {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from('saforce_deals')
        .insert([
          {
            tenant_id: profile.tenant_id,
            customer_id: newDeal.customer_id,
            created_by: user.id,
            name: newDeal.name,
            description: newDeal.description || null,
            amount: parseFloat(newDeal.amount),
            currency: newDeal.currency,
            stage: newDeal.stage,
            probability: newDeal.probability,
            expected_close_date: newDeal.expected_close_date || null,
            source: newDeal.source,
          },
        ])
        .select(`
          *,
          customer:saforce_customers(name, company)
        `);

      if (error) throw error;

      if (data) {
        setDeals([data[0], ...deals]);
      }

      setShowAddModal(false);
      setNewDeal({
        customer_id: '',
        name: '',
        description: '',
        amount: '',
        currency: 'TRY',
        stage: 'lead',
        probability: 25,
        expected_close_date: '',
        source: 'manual',
      });
    } catch (error) {
      console.error('Error adding deal:', error);
      alert('Fırsat eklenirken hata oluştu!');
    }
  };

  const handleDeleteDeal = async (dealId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!confirm('Bu fırsatı silmek istediğinizden emin misiniz?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('saforce_deals')
        .delete()
        .eq('id', dealId);

      if (error) throw error;

      setDeals(deals.filter(d => d.id !== dealId));
    } catch (error) {
      console.error('Error deleting deal:', error);
      alert('Fırsat silinirken hata oluştu!');
    }
  };

  const handleDragStart = (deal: Deal) => {
    setDraggedDeal(deal);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (targetStage: string, e: React.DragEvent) => {
    e.preventDefault();

    if (!draggedDeal || draggedDeal.stage === targetStage) {
      setDraggedDeal(null);
      return;
    }

    try {
      const { error } = await supabase
        .from('saforce_deals')
        .update({ stage: targetStage })
        .eq('id', draggedDeal.id);

      if (error) throw error;

      setDeals(deals.map(deal =>
        deal.id === draggedDeal.id
          ? { ...deal, stage: targetStage as Deal['stage'] }
          : deal
      ));

      setDraggedDeal(null);
    } catch (error) {
      console.error('Error updating deal stage:', error);
      alert('Fırsat güncellenirken hata oluştu!');
      setDraggedDeal(null);
    }
  };

  const filteredDeals = deals.filter(deal => {
    const matchesSearch =
      deal.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      deal.customer?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      deal.customer?.company?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStage = selectedStage === 'all' || deal.stage === selectedStage;

    return matchesSearch && matchesStage;
  });

  const dealsByStage = stages.reduce((acc, stage) => {
    acc[stage.value] = filteredDeals.filter(deal => deal.stage === stage.value);
    return acc;
  }, {} as Record<string, Deal[]>);

  const totalValue = filteredDeals.reduce((sum, deal) => sum + Number(deal.amount), 0);
  const avgDealSize = filteredDeals.length > 0 ? totalValue / filteredDeals.length : 0;

  const formatCurrency = (amount: number, currency: string = 'TRY') => {
    const currencySymbols: Record<string, string> = {
      'TRY': '₺',
      'USD': '$',
      'EUR': '€',
      'GBP': '£'
    };

    const symbol = currencySymbols[currency] || currency;
    const formattedAmount = new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);

    return `${symbol}${formattedAmount}`;
  };

  const formatDate = (date: string | null) => {
    if (!date) return 'No date';
    return new Date(date).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading deals...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-6 py-4">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">
                {t('saforce.deals.title', 'Sales Pipeline')}
              </h1>
              <p className="text-sm text-gray-600">
                {t('saforce.deals.subtitle', 'Track and manage your deals')}
              </p>
            </div>
            {canCreate && (
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center space-x-2 bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 transition-colors shadow-md hover:shadow-lg"
              >
                <Plus className="w-4 h-4" />
                <span className="text-sm">Yeni Fırsat</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
            <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-600 mb-1">Total Pipeline Value</p>
                  <p className="text-xl font-bold text-gray-900">₺{(totalValue / 1000).toFixed(1)}K</p>
                </div>
                <div className="p-2 bg-blue-50 rounded-lg">
                  <DollarSign className="w-5 h-5 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-600 mb-1">Active Deals</p>
                  <p className="text-xl font-bold text-gray-900">{filteredDeals.length}</p>
                </div>
                <div className="p-2 bg-green-50 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-600 mb-1">Avg Deal Size</p>
                  <p className="text-xl font-bold text-gray-900">₺{(avgDealSize / 1000).toFixed(1)}K</p>
                </div>
                <div className="p-2 bg-purple-50 rounded-lg">
                  <DollarSign className="w-5 h-5 text-purple-600" />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-3 mb-4 border border-gray-100">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder={t('saforce.deals.search', 'Search deals...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div className="flex gap-2">
                <select
                  value={selectedStage}
                  onChange={(e) => setSelectedStage(e.target.value)}
                  className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="all">{t('saforce.deals.allStages', 'All Stages')}</option>
                  {stages.map(stage => (
                    <option key={stage.value} value={stage.value}>{stage.label}</option>
                  ))}
                </select>

                <div className="flex bg-gray-100 rounded-lg p-0.5">
                  <button
                    onClick={() => setViewMode('pipeline')}
                    className={`px-3 py-1.5 text-sm rounded ${viewMode === 'pipeline' ? 'bg-white shadow-sm' : ''}`}
                  >
                    Pipeline
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`px-3 py-1.5 text-sm rounded ${viewMode === 'list' ? 'bg-white shadow-sm' : ''}`}
                  >
                    List
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {viewMode === 'pipeline' ? (
          <div className="overflow-x-auto pb-4">
            <div className="inline-flex gap-4 min-w-full">
              {stages.map(stage => (
                <div key={stage.value} className="flex-shrink-0 w-80">
                  <div className={`bg-white rounded-xl shadow-sm border-t-4 ${stage.border}`}>
                    <div className="p-4 border-b border-gray-100">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold text-gray-900">{stage.label}</h3>
                        <span className="text-sm text-gray-500">
                          {dealsByStage[stage.value]?.length || 0}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        ₺{((dealsByStage[stage.value]?.reduce((sum, deal) => sum + Number(deal.amount), 0) || 0) / 1000).toFixed(1)}K
                      </p>
                    </div>

                    <div
                      className="p-2 space-y-2 max-h-[600px] overflow-y-auto"
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(stage.value, e)}
                    >
                      {dealsByStage[stage.value]?.length === 0 ? (
                        <div className="p-8 text-center text-gray-400">
                          <p className="text-sm">No deals</p>
                        </div>
                      ) : (
                        dealsByStage[stage.value]?.map(deal => (
                          <div
                            key={deal.id}
                            draggable
                            onDragStart={() => handleDragStart(deal)}
                            onClick={() => navigate(`/saforce/deals/${deal.id}`)}
                            className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all cursor-move group relative"
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2 flex-1">
                                <GripVertical className="w-4 h-4 text-gray-400" />
                                <h4 className="font-medium text-gray-900">{deal.name}</h4>
                              </div>
                              <button
                                onClick={(e) => handleDeleteDeal(deal.id, e)}
                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-red-50 rounded"
                              >
                                <Trash2 className="w-4 h-4 text-red-600" />
                              </button>
                            </div>

                            <div className="flex items-center text-sm text-gray-600 mb-2">
                              <User className="w-4 h-4 mr-1" />
                              <span className="truncate">{deal.customer?.name}</span>
                            </div>

                            {deal.customer?.company && (
                              <div className="flex items-center text-sm text-gray-600 mb-2">
                                <Building className="w-4 h-4 mr-1" />
                                <span className="truncate">{deal.customer.company}</span>
                              </div>
                            )}

                            <div className="flex items-center justify-between text-sm mt-3 pt-3 border-t border-gray-100">
                              <span className="font-semibold text-green-600">
                                {formatCurrency(Number(deal.amount), deal.currency)}
                              </span>
                              {deal.expected_close_date && (
                                <div className="flex items-center text-gray-500">
                                  <Clock className="w-3 h-3 mr-1" />
                                  <span className="text-xs">{formatDate(deal.expected_close_date)}</span>
                                </div>
                              )}
                            </div>

                            <div className="mt-2">
                              <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                <span>Probability</span>
                                <span>{deal.probability}%</span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-1.5">
                                <div
                                  className="bg-blue-600 h-1.5 rounded-full"
                                  style={{ width: `${deal.probability}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            {filteredDeals.length === 0 ? (
              <div className="text-center py-12">
                <DollarSign className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No deals found</h3>
                <p className="text-gray-500 mb-6">Get started by creating your first deal</p>
                <button
                  onClick={() => navigate('/saforce/deals/new')}
                  className="inline-flex items-center space-x-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  <span>Create Deal</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Deal
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Customer
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Stage
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Amount
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Close Date
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Probability
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredDeals.map(deal => {
                      const stage = stages.find(s => s.value === deal.stage);
                      return (
                        <tr
                          key={deal.id}
                          className="hover:bg-gray-50 transition-colors group"
                        >
                          <td
                            className="px-6 py-4 cursor-pointer"
                            onClick={() => navigate(`/saforce/deals/${deal.id}`)}
                          >
                            <div className="font-medium text-gray-900">{deal.name}</div>
                          </td>
                          <td
                            className="px-6 py-4 cursor-pointer"
                            onClick={() => navigate(`/saforce/deals/${deal.id}`)}
                          >
                            <div className="text-sm text-gray-900">{deal.customer?.name}</div>
                            {deal.customer?.company && (
                              <div className="text-sm text-gray-500">{deal.customer.company}</div>
                            )}
                          </td>
                          <td
                            className="px-6 py-4 cursor-pointer"
                            onClick={() => navigate(`/saforce/deals/${deal.id}`)}
                          >
                            <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${stage?.color}`}>
                              {stage?.label}
                            </span>
                          </td>
                          <td
                            className="px-6 py-4 text-sm font-semibold text-green-600 cursor-pointer"
                            onClick={() => navigate(`/saforce/deals/${deal.id}`)}
                          >
                            {formatCurrency(Number(deal.amount), deal.currency)}
                          </td>
                          <td
                            className="px-6 py-4 text-sm text-gray-500 cursor-pointer"
                            onClick={() => navigate(`/saforce/deals/${deal.id}`)}
                          >
                            {formatDate(deal.expected_close_date)}
                          </td>
                          <td
                            className="px-6 py-4 cursor-pointer"
                            onClick={() => navigate(`/saforce/deals/${deal.id}`)}
                          >
                            <div className="flex items-center">
                              <span className="text-sm font-medium text-gray-700 mr-2">{deal.probability}%</span>
                              <div className="w-16 bg-gray-200 rounded-full h-2">
                                <div
                                  className="bg-blue-600 h-2 rounded-full"
                                  style={{ width: `${deal.probability}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <button
                              onClick={(e) => handleDeleteDeal(deal.id, e)}
                              className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                              title="Fırsatı Sil"
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Add Deal Modal */}
          {showAddModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <div className="p-6 border-b border-gray-200">
                  <h2 className="text-2xl font-bold text-gray-900">Yeni Fırsat Ekle</h2>
                </div>

                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Müşteri <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={newDeal.customer_id}
                      onChange={(e) => setNewDeal({ ...newDeal, customer_id: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">Müşteri Seçin</option>
                      {customers.map((customer) => (
                        <option key={customer.id} value={customer.id}>
                          {customer.name} {customer.company ? `(${customer.company})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Fırsat Adı <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={newDeal.name}
                      onChange={(e) => setNewDeal({ ...newDeal, name: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Örn: Q1 2024 Satışı"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Açıklama</label>
                    <textarea
                      value={newDeal.description}
                      onChange={(e) => setNewDeal({ ...newDeal, description: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                      placeholder="Fırsat detayları"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Tutar <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        value={newDeal.amount}
                        onChange={(e) => setNewDeal({ ...newDeal, amount: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="10000"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Para Birimi</label>
                      <select
                        value={newDeal.currency}
                        onChange={(e) => setNewDeal({ ...newDeal, currency: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="TRY">TRY</option>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                        <option value="GBP">GBP</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Aşama</label>
                      <select
                        value={newDeal.stage}
                        onChange={(e) => {
                          const stage = e.target.value;
                          let probability = 25;
                          if (stage === 'qualified') probability = 40;
                          if (stage === 'proposal') probability = 60;
                          if (stage === 'negotiation') probability = 80;
                          if (stage === 'closed_won') probability = 100;
                          if (stage === 'closed_lost') probability = 0;
                          setNewDeal({ ...newDeal, stage, probability });
                        }}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="lead">Lead</option>
                        <option value="qualified">Qualified</option>
                        <option value="proposal">Proposal</option>
                        <option value="negotiation">Negotiation</option>
                        <option value="closed_won">Closed Won</option>
                        <option value="closed_lost">Closed Lost</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Başarı Olasılığı (%)
                      </label>
                      <input
                        type="number"
                        value={newDeal.probability}
                        onChange={(e) => setNewDeal({ ...newDeal, probability: parseInt(e.target.value) })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        min="0"
                        max="100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Tahmini Kapanış Tarihi</label>
                      <input
                        type="date"
                        value={newDeal.expected_close_date}
                        onChange={(e) => setNewDeal({ ...newDeal, expected_close_date: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Kaynak</label>
                      <select
                        value={newDeal.source}
                        onChange={(e) => setNewDeal({ ...newDeal, source: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="manual">Manuel</option>
                        <option value="website">Website</option>
                        <option value="referral">Referral</option>
                        <option value="inbound">Inbound</option>
                        <option value="outbound">Outbound</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="p-6 border-t border-gray-200 flex justify-end space-x-3">
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    İptal
                  </button>
                  <button
                    onClick={handleAddDeal}
                    className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-colors"
                  >
                    Fırsat Ekle
                  </button>
                </div>
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
