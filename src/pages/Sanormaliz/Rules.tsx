import { useState, useEffect } from 'react';
import { Settings2, Plus, Trash2, X, ToggleLeft, ToggleRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Rule {
  id: string;
  name: string;
  category: string;
  pattern: string;
  replacement: string;
  is_active: boolean;
  priority: number;
  created_at: string;
}

export default function SanormalizRules() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', category: 'spelling', pattern: '', replacement: '', priority: 0 });

  useEffect(() => {
    loadRules();
  }, []);

  const loadRules = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'getRules' }),
      });

      const data = await response.json();
      setRules(data.rules || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!form.name.trim() || !form.pattern.trim()) return;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'addRule', ...form }),
      });

      const data = await response.json();
      if (data.rule) {
        setRules((prev) => [data.rule, ...prev]);
      }
      setForm({ name: '', category: 'spelling', pattern: '', replacement: '', priority: 0 });
      setShowAdd(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bu kurali silmek istediginize emin misiniz?')) return;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
      await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'deleteRule', ruleId: id }),
      });

      setRules((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const categoryOptions = [
    { value: 'vowel_harmony', label: 'Unlu Uyumu', color: 'text-rose-600 bg-rose-50 border-rose-100' },
    { value: 'consonant_mutation', label: 'Unsuz Degisimi', color: 'text-orange-600 bg-orange-50 border-orange-100' },
    { value: 'spelling', label: 'Yazim', color: 'text-amber-600 bg-amber-50 border-amber-100' },
    { value: 'punctuation', label: 'Noktalama', color: 'text-sky-600 bg-sky-50 border-sky-100' },
    { value: 'conjunction', label: 'Baglac', color: 'text-emerald-600 bg-emerald-50 border-emerald-100' },
    { value: 'suffix', label: 'Ek Hatasi', color: 'text-teal-600 bg-teal-50 border-teal-100' },
    { value: 'capitalization', label: 'Buyuk/Kucuk Harf', color: 'text-cyan-600 bg-cyan-50 border-cyan-100' },
    { value: 'custom', label: 'Ozel', color: 'text-slate-600 bg-slate-50 border-slate-100' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-sky-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Normalizasyon Kurallari</h1>
          <p className="text-slate-500 text-sm mt-1">{rules.length} kural tanimli - Regex tabanli ozel duzeltmeler</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-medium transition-all text-sm shadow-sm hover:shadow-md"
        >
          <Plus className="w-4 h-4" />
          Kural Ekle
        </button>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div className="bg-white border border-sky-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">Yeni Kural Olustur</h3>
            <button onClick={() => setShowAdd(false)} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Kural Adi</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ornek: De/da baglac duzeltme"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Kategori</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
              >
                {categoryOptions.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Pattern (regex)</label>
              <input
                type="text"
                value={form.pattern}
                onChange={(e) => setForm({ ...form, pattern: e.target.value })}
                placeholder="\\b(ben)(de|da)\\b"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Replacement</label>
              <input
                type="text"
                value={form.replacement}
                onChange={(e) => setForm({ ...form, replacement: e.target.value })}
                placeholder="$1 $2"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Oncelik (yuksek = once uygulanir)</label>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value) || 0 })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              onClick={handleAdd}
              disabled={!form.name.trim() || !form.pattern.trim()}
              className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-sm font-medium transition-all shadow-sm"
            >
              Kaydet
            </button>
          </div>
        </div>
      )}

      {/* Rules List */}
      {rules.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-14 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center mx-auto mb-4">
            <Settings2 className="w-7 h-7 text-slate-300" />
          </div>
          <p className="text-slate-600 font-medium text-sm">Henuz ozel kural tanimlanmamis</p>
          <p className="text-slate-400 text-xs mt-1">Regex tabanli kurallar ekleyerek normalizasyonu ozellestirin</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rules.map((rule) => {
            const catOption = categoryOptions.find((c) => c.value === rule.category);
            return (
              <div key={rule.id} className="bg-white border border-slate-200/80 rounded-2xl p-5 hover:border-slate-300 hover:shadow-md transition-all group">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-sm font-semibold text-slate-800">{rule.name}</h3>
                      <span className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${catOption?.color || 'text-slate-600 bg-slate-50 border-slate-100'}`}>
                        {catOption?.label || rule.category}
                      </span>
                      {rule.priority > 0 && (
                        <span className="text-[11px] px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full font-medium">P:{rule.priority}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <code className="text-xs text-sky-700 bg-sky-50 px-3 py-1.5 rounded-lg border border-sky-100 font-mono">{rule.pattern}</code>
                      {rule.replacement && (
                        <>
                          <span className="text-xs text-slate-400 font-medium">{'→'}</span>
                          <code className="text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100 font-mono">{rule.replacement}</code>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 ml-4">
                    {rule.is_active ? (
                      <ToggleRight className="w-6 h-6 text-emerald-500" />
                    ) : (
                      <ToggleLeft className="w-6 h-6 text-slate-300" />
                    )}
                    <button
                      onClick={() => handleDelete(rule.id)}
                      className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
