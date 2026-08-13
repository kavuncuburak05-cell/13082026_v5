import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Save, RefreshCw, DollarSign, Package, AlertCircle, Check } from 'lucide-react';

interface PricingPlan {
  id: string;
  product_id: string;
  plan_name: string;
  monthly_price: string;
  annual_price: string;
  is_active: boolean;
  sort_order: number;
  updated_at: string;
}

const PRODUCTS = [
  { id: 'cv-analyzer', name: 'Sanalyzer', color: 'from-sky-500 to-cyan-400' },
  { id: 'interview-scheduler', name: 'SAI Agent', color: 'from-emerald-500 to-teal-400' },
  { id: 'sata-miner', name: 'SAtA Miner', color: 'from-amber-500 to-orange-400' },
  { id: 'savatar', name: 'Savatar', color: 'from-rose-500 to-pink-400' },
  { id: 'saliytcs', name: 'Saliytcs', color: 'from-blue-500 to-sky-400' },
];

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  basic: 'Basic',
  plus: 'Plus',
  enterprise: 'Enterprise',
};

export function PricingManagement() {
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [editedPlans, setEditedPlans] = useState<Record<string, Partial<PricingPlan>>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState(PRODUCTS[0].id);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      setError(null);
      const { data, error: fetchError } = await supabase
        .from('pricing_plans')
        .select('*')
        .order('product_id')
        .order('sort_order');

      if (fetchError) throw fetchError;
      setPlans(data || []);
      setEditedPlans({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fiyatlar yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (planId: string, field: 'monthly_price' | 'annual_price', value: string) => {
    setEditedPlans(prev => ({
      ...prev,
      [planId]: { ...prev[planId], [field]: value },
    }));
  };

  const getEditedValue = (plan: PricingPlan, field: 'monthly_price' | 'annual_price') => {
    return editedPlans[plan.id]?.[field] ?? plan[field];
  };

  const hasChanges = (planId: string) => {
    return !!editedPlans[planId];
  };

  const handleSavePlan = async (plan: PricingPlan) => {
    const edits = editedPlans[plan.id];
    if (!edits) return;

    try {
      setSaving(plan.id);
      setError(null);

      const { error: updateError } = await supabase
        .from('pricing_plans')
        .update({
          monthly_price: edits.monthly_price ?? plan.monthly_price,
          annual_price: edits.annual_price ?? plan.annual_price,
        })
        .eq('id', plan.id);

      if (updateError) throw updateError;

      setPlans(prev => prev.map(p =>
        p.id === plan.id
          ? { ...p, monthly_price: edits.monthly_price ?? p.monthly_price, annual_price: edits.annual_price ?? p.annual_price, updated_at: new Date().toISOString() }
          : p
      ));

      setEditedPlans(prev => {
        const next = { ...prev };
        delete next[plan.id];
        return next;
      });

      setSuccessMessage(`${PLAN_LABELS[plan.plan_name]} planı güncellendi`);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fiyat güncellenirken hata oluştu');
    } finally {
      setSaving(null);
    }
  };

  const handleSaveAll = async () => {
    const productPlans = plans.filter(p => p.product_id === selectedProduct);
    const changedPlans = productPlans.filter(p => hasChanges(p.id));

    if (changedPlans.length === 0) return;

    try {
      setSaving('all');
      setError(null);

      for (const plan of changedPlans) {
        const edits = editedPlans[plan.id];
        const { error: updateError } = await supabase
          .from('pricing_plans')
          .update({
            monthly_price: edits?.monthly_price ?? plan.monthly_price,
            annual_price: edits?.annual_price ?? plan.annual_price,
          })
          .eq('id', plan.id);

        if (updateError) throw updateError;
      }

      await fetchPlans();
      setSuccessMessage('Tüm fiyatlar başarıyla güncellendi');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fiyatlar güncellenirken hata oluştu');
    } finally {
      setSaving(null);
    }
  };

  const productPlans = plans.filter(p => p.product_id === selectedProduct);
  const hasAnyChanges = productPlans.some(p => hasChanges(p.id));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-sky-600 mx-auto"></div>
          <p className="mt-4 text-slate-600 font-medium">Fiyatlar yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {successMessage && (
        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 text-emerald-800 px-5 py-4 rounded-xl animate-fade-in">
          <Check className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span className="font-medium text-sm">{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-800 px-5 py-4 rounded-xl">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
          <span className="font-medium text-sm">{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-100 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-sky-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Ürün Seçin</h3>
              <p className="text-xs text-slate-500">Fiyatını düzenlemek istediğiniz ürünü seçin</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchPlans}
              className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors text-sm font-medium"
            >
              <RefreshCw className="w-4 h-4" />
              Yenile
            </button>
            {hasAnyChanges && (
              <button
                onClick={handleSaveAll}
                disabled={saving === 'all'}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-600 to-cyan-500 text-white rounded-xl hover:from-sky-700 hover:to-cyan-600 transition-all shadow-lg hover:shadow-xl font-semibold text-sm disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving === 'all' ? 'Kaydediliyor...' : 'Tümünü Kaydet'}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRODUCTS.map(product => (
            <button
              key={product.id}
              onClick={() => setSelectedProduct(product.id)}
              className={`px-4 py-2.5 rounded-xl font-semibold transition-all text-sm ${
                selectedProduct === product.id
                  ? `bg-gradient-to-r ${product.color} text-white shadow-lg`
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {product.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {productPlans.map(plan => {
          const isEnterprise = plan.plan_name === 'enterprise';
          const changed = hasChanges(plan.id);
          const isSaving = saving === plan.id;

          return (
            <div
              key={plan.id}
              className={`bg-white rounded-2xl shadow-sm border-2 transition-all ${
                changed ? 'border-sky-300 shadow-sky-100' : 'border-slate-200'
              }`}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${
                      plan.plan_name === 'free' ? 'from-slate-500 to-slate-400' :
                      plan.plan_name === 'basic' ? 'from-sky-500 to-cyan-400' :
                      plan.plan_name === 'plus' ? 'from-amber-500 to-orange-400' :
                      'from-rose-500 to-pink-400'
                    } flex items-center justify-center`}>
                      <Package className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">{PLAN_LABELS[plan.plan_name]}</h4>
                      <p className="text-xs text-slate-500">
                        Son güncelleme: {new Date(plan.updated_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  {changed && (
                    <button
                      onClick={() => handleSavePlan(plan)}
                      disabled={isSaving}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors text-xs font-semibold disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {isSaving ? '...' : 'Kaydet'}
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                      Aylık Fiyat ($)
                    </label>
                    <div className="relative">
                      {!isEnterprise && (
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-medium">$</span>
                      )}
                      <input
                        type="text"
                        value={getEditedValue(plan, 'monthly_price')}
                        onChange={(e) => handleFieldChange(plan.id, 'monthly_price', e.target.value)}
                        className={`w-full ${isEnterprise ? 'pl-4' : 'pl-8'} pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-transparent text-slate-900 font-semibold transition-all`}
                        placeholder={isEnterprise ? 'Custom' : '0'}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                      Yıllık Fiyat ($)
                    </label>
                    <div className="relative">
                      {!isEnterprise && (
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-medium">$</span>
                      )}
                      <input
                        type="text"
                        value={getEditedValue(plan, 'annual_price')}
                        onChange={(e) => handleFieldChange(plan.id, 'annual_price', e.target.value)}
                        className={`w-full ${isEnterprise ? 'pl-4' : 'pl-8'} pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-transparent text-slate-900 font-semibold transition-all`}
                        placeholder={isEnterprise ? 'Custom' : '0'}
                      />
                    </div>
                    {!isEnterprise && getEditedValue(plan, 'annual_price') !== 'Custom' && getEditedValue(plan, 'annual_price') !== '0' && (
                      <p className="text-xs text-slate-500 mt-1.5">
                        Aylık karşılığı: ${Math.round(Number(getEditedValue(plan, 'annual_price')) / 12)}/ay
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {productPlans.length === 0 && (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">Bu ürün için fiyat planı bulunamadı</p>
        </div>
      )}
    </div>
  );
}
