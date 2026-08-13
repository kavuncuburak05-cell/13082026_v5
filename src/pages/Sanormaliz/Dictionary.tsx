import { useState, useEffect } from 'react';
import { BookOpen, Plus, Trash2, Search, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface DictionaryEntry {
  id: string;
  word: string;
  correct_form: string;
  category: string;
  created_at: string;
}

export default function SanormalizDictionary() {
  const [entries, setEntries] = useState<DictionaryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [newCorrect, setNewCorrect] = useState('');
  const [newCategory, setNewCategory] = useState('general');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadEntries();
  }, [page]);

  const loadEntries = async () => {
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
        body: JSON.stringify({ action: 'getDictionary', page, limit: 50, search: search || undefined }),
      });

      const data = await response.json();
      setEntries(data.entries || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setPage(1);
    loadEntries();
  };

  const handleAdd = async () => {
    if (!newWord.trim() || !newCorrect.trim()) return;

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
        body: JSON.stringify({
          action: 'addDictionaryEntry',
          word: newWord.trim(),
          correctForm: newCorrect.trim(),
          category: newCategory,
        }),
      });

      const data = await response.json();
      if (data.entry) {
        setEntries((prev) => [data.entry, ...prev]);
        setTotal((prev) => prev + 1);
      }
      setNewWord('');
      setNewCorrect('');
      setShowAdd(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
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
        body: JSON.stringify({ action: 'deleteDictionaryEntry', entryId: id }),
      });

      setEntries((prev) => prev.filter((e) => e.id !== id));
      setTotal((prev) => prev - 1);
    } catch (err) {
      console.error(err);
    }
  };

  const categories = [
    { value: 'general', label: 'Genel' },
    { value: 'medical', label: 'Tip' },
    { value: 'legal', label: 'Hukuk' },
    { value: 'tech', label: 'Teknoloji' },
    { value: 'finance', label: 'Finans' },
    { value: 'custom', label: 'Ozel' },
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
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Sozluk</h1>
          <p className="text-slate-500 text-sm mt-1">{total} kelime kaydi - Ozel terimler ve duzeltmeler</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-medium transition-all text-sm shadow-sm hover:shadow-md"
        >
          <Plus className="w-4 h-4" />
          Kelime Ekle
        </button>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div className="bg-white border border-sky-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">Yeni Kelime Ekle</h3>
            <button onClick={() => setShowAdd(false)} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Hatali Form</label>
              <input
                type="text"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                placeholder="ornegin: herkez"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Dogru Form</label>
              <input
                type="text"
                value={newCorrect}
                onChange={(e) => setNewCorrect(e.target.value)}
                placeholder="ornegin: herkes"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Kategori</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 transition-all"
              >
                {categories.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              onClick={handleAdd}
              disabled={!newWord.trim() || !newCorrect.trim()}
              className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-sm font-medium transition-all shadow-sm"
            >
              Kaydet
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Kelime ara..."
            className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200/80 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 shadow-sm transition-all"
          />
        </div>
        <button
          onClick={handleSearch}
          className="px-5 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50 transition-colors font-medium shadow-sm"
        >
          Ara
        </button>
      </div>

      {/* Entries */}
      {entries.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-14 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7 text-slate-300" />
          </div>
          <p className="text-slate-600 font-medium text-sm">Sozlukte kelime yok</p>
          <p className="text-slate-400 text-xs mt-1">Ozel kelimeler ekleyerek normalizasyonu iyilestirin</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Hatali Form</th>
                <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Dogru Form</th>
                <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Kategori</th>
                <th className="text-right text-xs font-semibold text-slate-500 px-5 py-3.5 uppercase tracking-wider">Islem</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, idx) => (
                <tr key={entry.id} className={`hover:bg-sky-50/50 transition-colors ${idx < entries.length - 1 ? 'border-b border-slate-50' : ''}`}>
                  <td className="px-5 py-3.5">
                    <span className="text-sm text-red-500 font-mono font-medium">{entry.word}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-sm text-emerald-600 font-mono font-semibold">{entry.correct_form}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-xs px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full font-medium">
                      {categories.find((c) => c.value === entry.category)?.label || entry.category}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => handleDelete(entry.id)}
                      className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
