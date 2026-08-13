import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Loader2, Plus, X, RotateCcw, ChevronLeft, ChevronRight, Check,
  Zap, Brain, BookOpen, Target, TrendingUp, Layers, Clock, Trash2, Star
} from 'lucide-react';

interface FlashCard {
  id: string;
  user_id: string;
  category: string;
  front_text: string;
  back_text: string;
  difficulty: string;
  mastery_level: number;
  last_reviewed_at: string | null;
  next_review_at: string | null;
  review_count: number;
  is_active: boolean;
  created_at: string;
}

const CATEGORIES = [
  { key: 'empathy', tr: 'Empati', en: 'Empathy', color: 'from-rose-500 to-pink-500', bg: 'bg-rose-100', text: 'text-rose-700' },
  { key: 'objection_handling', tr: 'Itiraz Yonetimi', en: 'Objection Handling', color: 'from-amber-500 to-orange-500', bg: 'bg-amber-100', text: 'text-amber-700' },
  { key: 'closing', tr: 'Kapanış', en: 'Closing', color: 'from-emerald-500 to-teal-500', bg: 'bg-emerald-100', text: 'text-emerald-700' },
  { key: 'rapport', tr: 'Ilişki Kurma', en: 'Rapport Building', color: 'from-sky-500 to-blue-500', bg: 'bg-sky-100', text: 'text-sky-700' },
  { key: 'product_knowledge', tr: 'Urun Bilgisi', en: 'Product Knowledge', color: 'from-teal-500 to-cyan-500', bg: 'bg-teal-100', text: 'text-teal-700' },
  { key: 'communication', tr: 'Iletisim', en: 'Communication', color: 'from-blue-500 to-sky-600', bg: 'bg-blue-100', text: 'text-blue-700' },
  { key: 'general', tr: 'Genel', en: 'General', color: 'from-slate-500 to-slate-600', bg: 'bg-slate-100', text: 'text-slate-700' },
];

export default function FlashCards() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';

  const [cards, setCards] = useState<FlashCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'study' | 'manage'>('study');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [saving, setSaving] = useState(false);

  // Study state
  const [studyCategory, setStudyCategory] = useState<string>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const [form, setForm] = useState({ front_text: '', back_text: '', category: 'general', difficulty: 'medium' });

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const { data } = await supabase.from('roleplay_flash_cards').select('*')
        .eq('user_id', user?.id).eq('is_active', true).order('created_at', { ascending: false });
      setCards(data || []);
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const studyCards = useMemo(() => {
    let filtered = cards;
    if (studyCategory !== 'all') filtered = filtered.filter(c => c.category === studyCategory);
    return filtered.sort((a, b) => a.mastery_level - b.mastery_level);
  }, [cards, studyCategory]);

  const currentCard = studyCards[currentIndex];

  const stats = useMemo(() => {
    const mastered = cards.filter(c => c.mastery_level >= 4).length;
    const learning = cards.filter(c => c.mastery_level > 0 && c.mastery_level < 4).length;
    const newCards = cards.filter(c => c.mastery_level === 0).length;
    return { total: cards.length, mastered, learning, newCards };
  }, [cards]);

  const categoryStats = useMemo(() => {
    const map = new Map<string, number>();
    cards.forEach(c => map.set(c.category, (map.get(c.category) || 0) + 1));
    return map;
  }, [cards]);

  const handleCreate = async () => {
    if (!form.front_text || !form.back_text || !userProfile?.tenant_id) return;
    setSaving(true);
    try {
      await supabase.from('roleplay_flash_cards').insert({
        tenant_id: userProfile.tenant_id,
        user_id: user?.id,
        ...form,
      });
      setShowCreateModal(false);
      setForm({ front_text: '', back_text: '', category: 'general', difficulty: 'medium' });
      fetchData();
    } catch { /* silent */ } finally { setSaving(false); }
  };

  const handleRate = async (level: number) => {
    if (!currentCard) return;
    const newMastery = Math.max(0, Math.min(5, currentCard.mastery_level + level));
    const now = new Date();
    const intervals = [0, 1, 3, 7, 14, 30];
    const nextReview = new Date(now.getTime() + intervals[newMastery] * 86400000);

    await supabase.from('roleplay_flash_cards').update({
      mastery_level: newMastery,
      review_count: currentCard.review_count + 1,
      last_reviewed_at: now.toISOString(),
      next_review_at: nextReview.toISOString(),
    }).eq('id', currentCard.id);

    setIsFlipped(false);
    if (currentIndex < studyCards.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setCurrentIndex(0);
    }
    fetchData();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('roleplay_flash_cards').delete().eq('id', id);
    fetchData();
  };

  const getMasteryColor = (level: number) => {
    if (level >= 4) return 'text-emerald-600 bg-emerald-100';
    if (level >= 2) return 'text-amber-600 bg-amber-100';
    return 'text-slate-600 bg-slate-100';
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Bilgi Kartlari' : 'Flash Cards'}</h1>
          <p className="text-slate-500 mt-1">{tr ? 'Zayif noktalariniza yonelik tekrar kartlari ile alistirma yapin' : 'Practice with review cards targeting your weak areas'}</p>
        </div>
        <button onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-semibold shadow-sm hover:shadow-md transition-all">
          <Plus className="w-4 h-4" /> {tr ? 'Kart Ekle' : 'Add Card'}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: tr ? 'Toplam' : 'Total', value: stats.total, icon: Layers, iconBg: 'bg-sky-100', iconColor: 'text-sky-600' },
          { label: tr ? 'Ogreniliyor' : 'Learning', value: stats.learning, icon: Brain, iconBg: 'bg-amber-100', iconColor: 'text-amber-600' },
          { label: tr ? 'Ustalik' : 'Mastered', value: stats.mastered, icon: Star, iconBg: 'bg-emerald-100', iconColor: 'text-emerald-600' },
          { label: tr ? 'Yeni' : 'New', value: stats.newCards, icon: Zap, iconBg: 'bg-rose-100', iconColor: 'text-rose-600' },
        ].map((s, i) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 ${s.iconBg} rounded-xl flex items-center justify-center`}><s.icon className={`w-5 h-5 ${s.iconColor}`} /></div>
              <div><p className="text-lg font-bold text-slate-900">{s.value}</p><p className="text-[10px] text-slate-500 uppercase">{s.label}</p></div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-slate-200 pb-0.5">
        {[
          { key: 'study' as const, label: tr ? 'Calisma Modu' : 'Study Mode', icon: Brain },
          { key: 'manage' as const, label: tr ? 'Kartlarim' : 'My Cards', icon: Layers },
        ].map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-[2.5px] transition-colors ${
              activeTab === tab.key ? 'text-sky-600 border-sky-600' : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}>
            <tab.icon className="w-4 h-4" /> {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'study' && (
        <div className="space-y-6">
          {/* Category Filter */}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { setStudyCategory('all'); setCurrentIndex(0); setIsFlipped(false); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${studyCategory === 'all' ? 'bg-sky-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
              {tr ? 'Tumunu' : 'All'} ({cards.length})
            </button>
            {CATEGORIES.filter(c => categoryStats.has(c.key)).map(cat => (
              <button key={cat.key} onClick={() => { setStudyCategory(cat.key); setCurrentIndex(0); setIsFlipped(false); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${studyCategory === cat.key ? `bg-gradient-to-r ${cat.color} text-white` : `${cat.bg} ${cat.text} hover:opacity-80`}`}>
                {tr ? cat.tr : cat.en} ({categoryStats.get(cat.key) || 0})
              </button>
            ))}
          </div>

          {studyCards.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
              <Brain className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-700 mb-1">{tr ? 'Bu kategoride kart yok' : 'No cards in this category'}</h3>
              <p className="text-sm text-slate-400">{tr ? 'Yeni kart ekleyin' : 'Add new cards to get started'}</p>
            </div>
          ) : (
            <div className="max-w-xl mx-auto">
              {/* Progress */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs text-slate-500 font-medium">{currentIndex + 1} / {studyCards.length}</span>
                <div className="flex-1 mx-4 bg-slate-100 rounded-full h-1.5">
                  <div className="bg-sky-500 h-1.5 rounded-full transition-all" style={{ width: `${((currentIndex + 1) / studyCards.length) * 100}%` }} />
                </div>
                <span className={`text-xs font-bold px-2 py-0.5 rounded ${getMasteryColor(currentCard?.mastery_level || 0)}`}>
                  Lv.{currentCard?.mastery_level || 0}
                </span>
              </div>

              {/* Card */}
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className="relative w-full aspect-[3/2] cursor-pointer perspective-1000"
              >
                <div className={`absolute inset-0 transition-transform duration-500 transform-style-preserve-3d ${isFlipped ? '[transform:rotateY(180deg)]' : ''}`}>
                  {/* Front */}
                  <div className="absolute inset-0 backface-hidden bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-8 flex flex-col items-center justify-center text-center shadow-xl">
                    <div className="mb-4">
                      {(() => { const cat = CATEGORIES.find(c => c.key === currentCard?.category); return cat ? (
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/10 text-white/70`}>{tr ? cat.tr : cat.en}</span>
                      ) : null; })()}
                    </div>
                    <p className="text-lg font-bold text-white leading-relaxed">{currentCard?.front_text}</p>
                    <p className="text-xs text-white/40 mt-6">{tr ? 'Cevabi gormek icin tiklayin' : 'Click to reveal answer'}</p>
                  </div>
                  {/* Back */}
                  <div className="absolute inset-0 backface-hidden [transform:rotateY(180deg)] bg-gradient-to-br from-sky-500 to-cyan-600 rounded-2xl p-8 flex flex-col items-center justify-center text-center shadow-xl">
                    <p className="text-lg font-bold text-white leading-relaxed">{currentCard?.back_text}</p>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-3 mt-6">
                <button onClick={() => { setCurrentIndex(Math.max(0, currentIndex - 1)); setIsFlipped(false); }}
                  disabled={currentIndex === 0}
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center disabled:opacity-30 transition-colors">
                  <ChevronLeft className="w-5 h-5 text-slate-600" />
                </button>
                {isFlipped && (
                  <>
                    <button onClick={() => handleRate(-1)}
                      className="flex items-center gap-1.5 px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-semibold transition-colors border border-red-200">
                      <X className="w-4 h-4" /> {tr ? 'Tekrar' : 'Again'}
                    </button>
                    <button onClick={() => handleRate(0)}
                      className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-600 rounded-xl text-xs font-semibold transition-colors border border-amber-200">
                      <RotateCcw className="w-4 h-4" /> {tr ? 'Zor' : 'Hard'}
                    </button>
                    <button onClick={() => handleRate(1)}
                      className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-xl text-xs font-semibold transition-colors border border-emerald-200">
                      <Check className="w-4 h-4" /> {tr ? 'Kolay' : 'Easy'}
                    </button>
                  </>
                )}
                {!isFlipped && (
                  <button onClick={() => setIsFlipped(true)}
                    className="flex items-center gap-2 px-6 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors">
                    <RotateCcw className="w-4 h-4" /> {tr ? 'Cevir' : 'Flip'}
                  </button>
                )}
                <button onClick={() => { setCurrentIndex(Math.min(studyCards.length - 1, currentIndex + 1)); setIsFlipped(false); }}
                  disabled={currentIndex >= studyCards.length - 1}
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center disabled:opacity-30 transition-colors">
                  <ChevronRight className="w-5 h-5 text-slate-600" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'manage' && (
        <div className="space-y-3">
          {cards.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
              <Layers className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-700 mb-1">{tr ? 'Henuz kart yok' : 'No cards yet'}</h3>
            </div>
          ) : cards.map(card => {
            const cat = CATEGORIES.find(c => c.key === card.category);
            return (
              <div key={card.id} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-all">
                <div className="flex items-start gap-3">
                  <div className={`w-2 h-full min-h-[40px] rounded-full bg-gradient-to-b ${cat?.color || 'from-slate-400 to-slate-500'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${cat?.bg || 'bg-slate-100'} ${cat?.text || 'text-slate-600'}`}>
                        {tr ? (cat?.tr || card.category) : (cat?.en || card.category)}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${getMasteryColor(card.mastery_level)}`}>
                        Lv.{card.mastery_level}
                      </span>
                      <span className="text-[10px] text-slate-400">{card.review_count}x {tr ? 'tekrar' : 'reviewed'}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-800 mb-0.5">{card.front_text}</p>
                    <p className="text-xs text-slate-500">{card.back_text}</p>
                  </div>
                  <button onClick={() => handleDelete(card.id)} className="p-1.5 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0">
                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-bold text-slate-900">{tr ? 'Yeni Kart' : 'New Card'}</h3>
              <button onClick={() => setShowCreateModal(false)} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'On Yuz (Soru)' : 'Front (Question)'}</label>
                <textarea value={form.front_text} onChange={e => setForm({ ...form, front_text: e.target.value })}
                  rows={3} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:ring-2 focus:ring-sky-500 outline-none"
                  placeholder={tr ? 'Musteri "cok pahali" dediginde ne yapmalisiniz?' : 'What should you do when the customer says "too expensive"?'} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Arka Yuz (Cevap)' : 'Back (Answer)'}</label>
                <textarea value={form.back_text} onChange={e => setForm({ ...form, back_text: e.target.value })}
                  rows={3} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:ring-2 focus:ring-sky-500 outline-none"
                  placeholder={tr ? 'Fiyat/deger karsilastirmasi yapin, odeme planlari onerin...' : 'Make price/value comparison, suggest payment plans...'} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Kategori' : 'Category'}</label>
                  <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 outline-none">
                    {CATEGORIES.map(c => <option key={c.key} value={c.key}>{tr ? c.tr : c.en}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Zorluk' : 'Difficulty'}</label>
                  <select value={form.difficulty} onChange={e => setForm({ ...form, difficulty: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-sky-500 outline-none">
                    <option value="easy">{tr ? 'Kolay' : 'Easy'}</option>
                    <option value="medium">{tr ? 'Orta' : 'Medium'}</option>
                    <option value="hard">{tr ? 'Zor' : 'Hard'}</option>
                  </select>
                </div>
              </div>
              <button onClick={handleCreate} disabled={!form.front_text || !form.back_text || saving}
                className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl font-semibold disabled:opacity-50 hover:shadow-md transition-all">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {tr ? 'Kart Olustur' : 'Create Card'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
