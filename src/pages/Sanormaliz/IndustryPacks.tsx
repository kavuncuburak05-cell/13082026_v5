import { useState } from 'react';
import { Package, CheckCircle2, Stethoscope, Scale, Landmark, GraduationCap, Headphones, ShoppingCart, Loader2, Plus, Minus } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface IndustryPack {
  id: string;
  name: string;
  description: string;
  icon: string;
  rules: { word: string; correct_form: string; category: string }[];
  enabled: boolean;
}

const INDUSTRY_PACKS: IndustryPack[] = [
  {
    id: 'medical',
    name: 'Tip & Saglik',
    description: 'Tibbi terminoloji, ilac isimleri, anatomik terimler ve saglik sektoru jargonu',
    icon: 'stethoscope',
    enabled: false,
    rules: [
      { word: 'tansiyon', correct_form: 'tansiyon', category: 'medical' },
      { word: 'diyabet', correct_form: 'diyabet', category: 'medical' },
      { word: 'hipertansiyon', correct_form: 'hipertansiyon', category: 'medical' },
      { word: 'reçete', correct_form: 'recete', category: 'medical' },
      { word: 'ameliyathane', correct_form: 'ameliyathane', category: 'medical' },
      { word: 'tomografi', correct_form: 'tomografi', category: 'medical' },
      { word: 'ultrason', correct_form: 'ultrasonografi', category: 'medical' },
      { word: 'emar', correct_form: 'MR', category: 'medical' },
      { word: 'doktor bey', correct_form: 'doktor', category: 'medical' },
      { word: 'asprin', correct_form: 'aspirin', category: 'medical' },
    ],
  },
  {
    id: 'legal',
    name: 'Hukuk',
    description: 'Hukuki terimler, mahkeme dili, sozlesme terminolojisi ve mevzuat ifadeleri',
    icon: 'scale',
    enabled: false,
    rules: [
      { word: 'dava acmak', correct_form: 'dava acmak', category: 'legal' },
      { word: 'mahkume', correct_form: 'mahkum', category: 'legal' },
      { word: 'savci', correct_form: 'savci', category: 'legal' },
      { word: 'vekaletname', correct_form: 'vekaletname', category: 'legal' },
      { word: 'temyiz', correct_form: 'temyiz', category: 'legal' },
      { word: 'itiraz dileksesi', correct_form: 'itiraz dilekcesi', category: 'legal' },
      { word: 'noter tasdigi', correct_form: 'noter tasdiki', category: 'legal' },
      { word: 'icra takip', correct_form: 'icra takibi', category: 'legal' },
    ],
  },
  {
    id: 'finance',
    name: 'Finans & Bankacilik',
    description: 'Bankacilik terimleri, finansal enstrumanlar, muhasebe kavramlari',
    icon: 'landmark',
    enabled: false,
    rules: [
      { word: 'faiz orani', correct_form: 'faiz orani', category: 'finance' },
      { word: 'taksid', correct_form: 'taksit', category: 'finance' },
      { word: 'hesab', correct_form: 'hesap', category: 'finance' },
      { word: 'dekondu', correct_form: 'dekont', category: 'finance' },
      { word: 'eft', correct_form: 'EFT', category: 'finance' },
      { word: 'swift', correct_form: 'SWIFT', category: 'finance' },
      { word: 'kredi karti', correct_form: 'kredi karti', category: 'finance' },
      { word: 'teminad', correct_form: 'teminat', category: 'finance' },
      { word: 'muhasib', correct_form: 'muhasebeci', category: 'finance' },
    ],
  },
  {
    id: 'education',
    name: 'Egitim',
    description: 'Akademik terimler, egitim sistemi kavramlari, sinav terminolojisi',
    icon: 'graduation',
    enabled: false,
    rules: [
      { word: 'ogrenci', correct_form: 'ogrenci', category: 'education' },
      { word: 'mufredat', correct_form: 'mufredat', category: 'education' },
      { word: 'sinav', correct_form: 'sinav', category: 'education' },
      { word: 'okuldaki', correct_form: 'okuldaki', category: 'education' },
      { word: 'ogretim uyesi', correct_form: 'ogretim uyesi', category: 'education' },
      { word: 'ders programi', correct_form: 'ders programi', category: 'education' },
      { word: 'bitirme odevi', correct_form: 'bitirme tezi', category: 'education' },
    ],
  },
  {
    id: 'customer_service',
    name: 'Musteri Hizmetleri',
    description: 'Cagri merkezi dili, musteri sikayetleri, destek terminolojisi',
    icon: 'headphones',
    enabled: false,
    rules: [
      { word: 'gorusme', correct_form: 'gorusme', category: 'customer_service' },
      { word: 'talebiniz', correct_form: 'talebiniz', category: 'customer_service' },
      { word: 'sikayetiniz', correct_form: 'sikayetiniz', category: 'customer_service' },
      { word: 'yardimci olabilirmiyim', correct_form: 'yardimci olabilir miyim', category: 'customer_service' },
      { word: 'beklettiğim icin', correct_form: 'bekletttigim icin', category: 'customer_service' },
      { word: 'cozum', correct_form: 'cozum', category: 'customer_service' },
      { word: 'ilgili birim', correct_form: 'ilgili birim', category: 'customer_service' },
      { word: 'geri donus', correct_form: 'geri donus', category: 'customer_service' },
    ],
  },
  {
    id: 'ecommerce',
    name: 'E-Ticaret',
    description: 'Online satis terminolojisi, lojistik, kargo ve siparis islemleri',
    icon: 'shopping',
    enabled: false,
    rules: [
      { word: 'siparisim', correct_form: 'siparisim', category: 'ecommerce' },
      { word: 'kargo', correct_form: 'kargo', category: 'ecommerce' },
      { word: 'iade', correct_form: 'iade', category: 'ecommerce' },
      { word: 'stokda', correct_form: 'stokta', category: 'ecommerce' },
      { word: 'tedarik', correct_form: 'tedarik', category: 'ecommerce' },
      { word: 'fatura', correct_form: 'fatura', category: 'ecommerce' },
      { word: 'kupon kodu', correct_form: 'kupon kodu', category: 'ecommerce' },
      { word: 'urun detayi', correct_form: 'urun detayi', category: 'ecommerce' },
    ],
  },
];

export default function IndustryPacks() {
  const [packs, setPacks] = useState<IndustryPack[]>(INDUSTRY_PACKS);
  const [activating, setActivating] = useState<string | null>(null);
  const [expandedPack, setExpandedPack] = useState<string | null>(null);

  const togglePack = async (packId: string) => {
    const pack = packs.find(p => p.id === packId);
    if (!pack) return;

    setActivating(packId);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      if (!pack.enabled) {
        const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;
        await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'import_industry_pack',
            pack_id: packId,
            rules: pack.rules,
          }),
        });
      }

      setPacks(prev => prev.map(p => p.id === packId ? { ...p, enabled: !p.enabled } : p));
    } catch {} finally {
      setActivating(null);
    }
  };

  const getIcon = (icon: string) => {
    switch (icon) {
      case 'stethoscope': return <Stethoscope className="w-5 h-5" />;
      case 'scale': return <Scale className="w-5 h-5" />;
      case 'landmark': return <Landmark className="w-5 h-5" />;
      case 'graduation': return <GraduationCap className="w-5 h-5" />;
      case 'headphones': return <Headphones className="w-5 h-5" />;
      case 'shopping': return <ShoppingCart className="w-5 h-5" />;
      default: return <Package className="w-5 h-5" />;
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Sektor Paketleri</h1>
        <p className="text-slate-500 text-sm mt-1">Sektorunuze ozel hazir kural ve sozluk paketlerini tek tikla aktiflestin</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {packs.map(pack => (
          <div key={pack.id} className={`bg-white border rounded-2xl shadow-sm overflow-hidden transition-all ${pack.enabled ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'}`}>
            <div className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${pack.enabled ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-500'}`}>
                    {getIcon(pack.icon)}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">{pack.name}</h3>
                    <p className="text-[10px] text-slate-400">{pack.rules.length} kural</p>
                  </div>
                </div>
                {pack.enabled && (
                  <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-md text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    Aktif
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">{pack.description}</p>

              {expandedPack === pack.id && (
                <div className="mb-4 bg-slate-50 rounded-xl p-3 max-h-[200px] overflow-y-auto">
                  <p className="text-[10px] font-semibold text-slate-500 mb-2">Dahil Kurallar:</p>
                  <div className="space-y-1">
                    {pack.rules.map((r, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        <span className="text-slate-500">{r.word}</span>
                        <span className="text-slate-300">-&gt;</span>
                        <span className="text-emerald-600 font-medium">{r.correct_form}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  onClick={() => togglePack(pack.id)}
                  disabled={activating === pack.id}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pack.enabled
                      ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                      : 'bg-sky-600 hover:bg-sky-700 text-white'
                  }`}
                >
                  {activating === pack.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : pack.enabled ? (
                    <>
                      <Minus className="w-4 h-4" />
                      Kaldir
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Etkinlestir
                    </>
                  )}
                </button>
                <button
                  onClick={() => setExpandedPack(expandedPack === pack.id ? null : pack.id)}
                  className="px-3 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-600 font-medium transition-colors"
                >
                  {expandedPack === pack.id ? 'Gizle' : 'Detay'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
