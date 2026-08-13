import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { DollarSign, TrendingUp, Calendar, MoreVertical, Plus, Search, Filter } from 'lucide-react';

interface Deal {
  id: string;
  name: string;
  amount: number;
  currency: string;
  stage: string;
  probability: number;
  expected_close_date: string;
  customer_id: string;
  pipeline_position: number;
  customer?: {
    name: string;
    company: string;
  };
}

const STAGES = [
  { id: 'Lead', name: 'Lead', color: 'bg-gray-100 border-gray-300' },
  { id: 'Qualified', name: 'Qualified', color: 'bg-blue-100 border-blue-300' },
  { id: 'Proposal', name: 'Proposal', color: 'bg-purple-100 border-purple-300' },
  { id: 'Negotiation', name: 'Negotiation', color: 'bg-yellow-100 border-yellow-300' },
  { id: 'Won', name: 'Won', color: 'bg-green-100 border-green-300' },
  { id: 'Lost', name: 'Lost', color: 'bg-red-100 border-red-300' },
];

export default function Pipeline() {
  const { user, userProfile } = useAuth();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedDeal, setDraggedDeal] = useState<Deal | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStage, setFilterStage] = useState<string>('all');

  useEffect(() => {
    fetchDeals();
  }, [userProfile]);

  const fetchDeals = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data, error } = await supabase
        .from('saforce_deals')
        .select(`
          *,
          customer:saforce_customers(name, company)
        `)
        .eq('tenant_id', userProfile.tenant_id)
        .order('pipeline_position', { ascending: true });

      if (error) throw error;
      setDeals(data || []);
    } catch (error) {
      console.error('Error fetching deals:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDragStart = (deal: Deal) => {
    setDraggedDeal(deal);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (stage: string) => {
    if (!draggedDeal || !userProfile) return;

    try {
      const { error } = await supabase
        .from('saforce_deals')
        .update({
          stage,
          updated_at: new Date().toISOString()
        })
        .eq('id', draggedDeal.id);

      if (error) throw error;

      setDeals(deals.map(d =>
        d.id === draggedDeal.id ? { ...d, stage } : d
      ));
    } catch (error) {
      console.error('Error updating deal:', error);
    }

    setDraggedDeal(null);
  };

  const getStageDeals = (stageId: string) => {
    return deals
      .filter(deal => deal.stage === stageId)
      .filter(deal =>
        searchTerm === '' ||
        deal.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        deal.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        deal.customer?.company?.toLowerCase().includes(searchTerm.toLowerCase())
      );
  };

  const getStageTotalValue = (stageId: string) => {
    return getStageDeals(stageId).reduce((sum, deal) => sum + (deal.amount || 0), 0);
  };

  const getTotalPipelineValue = () => {
    return deals.reduce((sum, deal) => sum + (deal.amount || 0), 0);
  };

  const getWeightedValue = () => {
    return deals.reduce((sum, deal) => {
      if (deal.stage === 'Won') return sum + (deal.amount || 0);
      if (deal.stage === 'Lost') return sum;
      return sum + (deal.amount || 0) * (deal.probability / 100);
    }, 0);
  };

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-gray-600">Loading pipeline...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="max-w-[1800px] mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Sales Pipeline</h1>
          <p className="text-gray-600">Manage and track your deals through each stage</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Pipeline Value</p>
                <p className="text-2xl font-bold text-gray-900">{formatCurrency(getTotalPipelineValue())}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-lg">
                <DollarSign className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Weighted Value</p>
                <p className="text-2xl font-bold text-gray-900">{formatCurrency(getWeightedValue())}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-lg">
                <TrendingUp className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Active Deals</p>
                <p className="text-2xl font-bold text-gray-900">{deals.length}</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-lg">
                <Calendar className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6 p-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search deals, customers, companies..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2">
              <Plus className="w-5 h-5" />
              New Deal
            </button>
          </div>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-6">
          {STAGES.map(stage => {
            const stageDeals = getStageDeals(stage.id);
            const totalValue = getStageTotalValue(stage.id);

            return (
              <div
                key={stage.id}
                className="flex-shrink-0 w-80 bg-gray-100 rounded-lg p-4"
                onDragOver={handleDragOver}
                onDrop={() => handleDrop(stage.id)}
              >
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-gray-900">{stage.name}</h3>
                    <span className="bg-gray-200 text-gray-700 text-xs px-2 py-1 rounded-full">
                      {stageDeals.length}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600">{formatCurrency(totalValue)}</p>
                </div>

                <div className="space-y-3 max-h-[calc(100vh-400px)] overflow-y-auto">
                  {stageDeals.map(deal => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={() => handleDragStart(deal)}
                      className={`${stage.color} rounded-lg p-4 border-2 cursor-move hover:shadow-md transition`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-semibold text-gray-900 text-sm">{deal.name}</h4>
                        <button className="text-gray-400 hover:text-gray-600">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-xs text-gray-600 mb-2">
                        {deal.customer?.name || 'No customer'}
                        {deal.customer?.company && ` • ${deal.customer.company}`}
                      </p>

                      <div className="flex items-center justify-between">
                        <p className="text-lg font-bold text-gray-900">
                          {formatCurrency(deal.amount || 0, deal.currency)}
                        </p>
                        {deal.probability > 0 && (
                          <span className="text-xs bg-white px-2 py-1 rounded">
                            {deal.probability}%
                          </span>
                        )}
                      </div>

                      {deal.expected_close_date && (
                        <div className="flex items-center gap-1 mt-2 text-xs text-gray-600">
                          <Calendar className="w-3 h-3" />
                          {new Date(deal.expected_close_date).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  ))}

                  {stageDeals.length === 0 && (
                    <div className="text-center py-8 text-gray-400 text-sm">
                      No deals in this stage
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}