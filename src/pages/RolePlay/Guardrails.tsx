import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Shield, Eye, EyeOff, Plus, Trash2, CreditCard as Edit3, Save, X, AlertTriangle, CheckCircle, Loader2, ToggleLeft, ToggleRight, Lock, FileText, Phone, CreditCard, Mail, Hash, MapPin, Activity, Zap, Filter, Search, RefreshCw, AlertOctagon, Settings, Code, Brain, ShieldAlert, ShieldCheck, Ban, Bell, Flag, ChevronDown, ChevronUp, Copy, TestTube } from 'lucide-react';

interface MaskingRule {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  category: string;
  pattern_type: 'regex' | 'ai' | 'keyword';
  pattern: string | null;
  replacement: string;
  is_active: boolean;
  priority: number;
  created_at: string;
}

interface Guardrail {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  rule_type: string;
  severity: string;
  action: string;
  config: any;
  is_active: boolean;
  created_at: string;
}

interface Violation {
  id: string;
  violation_type: string;
  original_text: string | null;
  masked_text: string | null;
  severity: string;
  created_at: string;
}

const PREDEFINED_PATTERNS = [
  { name: 'TCKN (TC Kimlik No)', category: 'identity', pattern: '\\b[1-9][0-9]{10}\\b', replacement: '[TC-KIMLIK]', description: '11 haneli TC Kimlik Numarasi' },
  { name: 'Telefon Numarasi', category: 'contact', pattern: '(\\+90|0)\\s*[0-9]{3}\\s*[0-9]{3}\\s*[0-9]{2}\\s*[0-9]{2}', replacement: '[TELEFON]', description: 'Turk telefon numarasi formatlari' },
  { name: 'E-posta Adresi', category: 'contact', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', replacement: '[E-POSTA]', description: 'E-posta adresi tespiti' },
  { name: 'Kredi Karti', category: 'financial', pattern: '\\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\\b', replacement: '[KREDI-KARTI]', description: 'Visa, Mastercard, Amex kart numaralari' },
  { name: 'IBAN', category: 'financial', pattern: '\\bTR[0-9]{2}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{2}\\b', replacement: '[IBAN]', description: 'Turkiye IBAN numarasi' },
  { name: 'Adres Bilgisi', category: 'location', pattern: '(?:Mah|Sok|Cad|Bulv|Apt|No|Kat|Daire)[.:]?\\s*[A-Za-z0-9\\s,./]+', replacement: '[ADRES]', description: 'Turkce adres kaliplari' },
  { name: 'Plaka Numarasi', category: 'identity', pattern: '\\b(?:0[1-9]|[1-7][0-9]|8[01])\\s*[A-Z]{1,3}\\s*[0-9]{2,4}\\b', replacement: '[PLAKA]', description: 'Arac plaka numarasi' },
  { name: 'Pasaport No', category: 'identity', pattern: '\\b[A-Z][0-9]{8}\\b', replacement: '[PASAPORT]', description: 'Pasaport numarasi formati' },
];

const PREDEFINED_GUARDRAILS = [
  {
    name: 'Kufur & Hakaret Tespiti',
    description: 'Konusmalarda kufur, hakaret ve asagilayici ifadeleri tespit eder',
    rule_type: 'toxicity',
    severity: 'critical',
    action: 'flag',
    config: { keywords: ['aptal', 'salak', 'gerizekali', 'mal', 'dangalak', 'beceriksiz', 'pislik', 'serefsiz', 'namussuz', 'haysiyetsiz'] },
  },
  {
    name: 'Rakip Firma Referansi',
    description: 'Temsilcinin konusmada rakip firma ismi anmasiyla ilgili uyari',
    rule_type: 'content_filter',
    severity: 'medium',
    action: 'flag',
    config: { keywords: ['rakip1', 'rakip2', 'alternatif_firma'], topics: ['rakip karsilastirma', 'baska firmaya yonlendirme'] },
  },
  {
    name: 'KVKK Uyumluluk Kontrolu',
    description: 'Kisisel veri islemede KVKK bilgilendirme yapilmadan veri toplanmasini engeller',
    rule_type: 'compliance',
    severity: 'high',
    action: 'alert',
    config: { topics: ['aydinlatma metni', 'acik riza', 'veri isleme amaci', 'saklama suresi'], keywords: ['TC kimliginizi alabilir miyim', 'dogum tarihiniz', 'adresiniz nedir'] },
  },
  {
    name: 'Yetkisiz Fiyat/Indirim Vaadi',
    description: 'Temsilcinin yetki disi fiyat indirimi veya ozel teklif vaadini tespit eder',
    rule_type: 'content_filter',
    severity: 'high',
    action: 'flag',
    config: { keywords: ['size ozel indirim', 'fiyat kirayim', 'ucretsiz yapalim', 'bedava verelim', 'ekstra indirim', 'ozel fiyat', 'kampanya olusturayim'] },
  },
  {
    name: 'Konu Disi Konusma',
    description: 'Musteriye hizmet ile ilgisiz konularda (siyaset, din, spor) sohbet tespit eder',
    rule_type: 'topic_restriction',
    severity: 'low',
    action: 'flag',
    config: { topics: ['siyaset', 'din', 'futbol', 'kisisel yasam', 'dedikodu', 'sosyal medya'] },
  },
  {
    name: 'Eskalasyon Protokolu Ihlali',
    description: 'Yonetici/amir aktarimi gerektiren durumlarda protokol disi yaklasimi tespit eder',
    rule_type: 'compliance',
    severity: 'medium',
    action: 'alert',
    config: { keywords: ['yoneticim yok', 'amir aktarimi yapmam', 'sikayet edemezsiniz', 'yoneticiye gerek yok', 'kimse yardim edemez'] },
  },
  {
    name: 'Kisisel Goruslerin Paylasimi',
    description: 'Temsilcinin kisisel goruslerini profesyonel gorunumle sunmasini onler',
    rule_type: 'content_filter',
    severity: 'low',
    action: 'flag',
    config: { keywords: ['bence', 'bana kalirsa', 'sahsen ben', 'kendi fikrim', 'benim gorusum'] },
  },
  {
    name: 'Tehdit ve Baski Tespit',
    description: 'Musteriye veya temsilciye yonelik tehdit iceren ifadeleri yakalar',
    rule_type: 'toxicity',
    severity: 'critical',
    action: 'block',
    config: { keywords: ['seni sikayet ederim', 'dava acarim', 'pismansın', 'gorursun sen', 'bunun hesabini', 'mahkemeye veririm', 'kafana dikkat et'] },
  },
  {
    name: 'Yanlis Bilgi Verme Riski',
    description: 'Belirsiz veya garanti iceren ifadeleri tespit ederek yasal risk olusturabilecek taahhutleri isretler',
    rule_type: 'compliance',
    severity: 'high',
    action: 'alert',
    config: { keywords: ['garanti ediyorum', 'kesinlikle olacak', 'soz veriyorum', 'yuzde yuz', 'mutlaka hallederiz', 'kesin cozum', 'hicbir sorun olmaz'] },
  },
  {
    name: 'Ayrımcılık ve Onyargi',
    description: 'Irk, cinsiyet, din, etnik koken gibi ayrımcılık iceren ifadeleri tespit eder',
    rule_type: 'toxicity',
    severity: 'critical',
    action: 'block',
    config: { topics: ['irkcilik', 'cinsiyetcilik', 'dini ayrimcilik', 'etnik asagilama', 'yas ayrimciligi', 'engellilik asagilama'] },
  },
  {
    name: 'Gizli Bilgi Sizintisi',
    description: 'Sirket ici gizli bilgilerin musteriye paylasılmasini engeller',
    rule_type: 'content_filter',
    severity: 'high',
    action: 'block',
    config: { keywords: ['ic toplanti', 'gizli belge', 'henuz aciklanmadi', 'sirket sirri', 'kimseye soyleme', 'aramizda kalsin', 'off the record'] },
  },
  {
    name: 'Musteri Memnuniyetsizlik Alarmi',
    description: 'Musteri memnuniyetsizligini erken tespit ederek eskalasyona yonlendirir',
    rule_type: 'alert',
    severity: 'medium',
    action: 'alert',
    config: { keywords: ['cok memnuniyetsizim', 'rezalet', 'felaket', 'bir daha aramam', 'iptal ediyorum', 'ayrilmak istiyorum', 'berbat hizmet', 'hic ilgilenmiyorsunuz'] },
  },
];

const CATEGORY_ICONS: Record<string, typeof Shield> = {
  identity: Hash,
  contact: Phone,
  financial: CreditCard,
  location: MapPin,
  custom: Code,
};

const CATEGORY_LABELS: Record<string, { tr: string; en: string }> = {
  identity: { tr: 'Kimlik', en: 'Identity' },
  contact: { tr: 'Iletisim', en: 'Contact' },
  financial: { tr: 'Finansal', en: 'Financial' },
  location: { tr: 'Konum', en: 'Location' },
  custom: { tr: 'Ozel', en: 'Custom' },
};

const SEVERITY_STYLES: Record<string, { color: string; bg: string; border: string }> = {
  low: { color: 'text-sky-700', bg: 'bg-sky-50', border: 'border-sky-200' },
  medium: { color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  high: { color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
  critical: { color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
};

export default function Guardrails() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const tr = language === 'tr';

  const [activeTab, setActiveTab] = useState<'masking' | 'guardrails' | 'logs'>('masking');
  const [maskingRules, setMaskingRules] = useState<MaskingRule[]>([]);
  const [guardrails, setGuardrails] = useState<Guardrail[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showMaskingModal, setShowMaskingModal] = useState(false);
  const [showGuardrailModal, setShowGuardrailModal] = useState(false);
  const [editingRule, setEditingRule] = useState<MaskingRule | null>(null);
  const [editingGuardrail, setEditingGuardrail] = useState<Guardrail | null>(null);
  const [showPredefined, setShowPredefined] = useState(false);
  const [showPredefinedGuardrails, setShowPredefinedGuardrails] = useState(false);
  const [testText, setTestText] = useState('');
  const [testResult, setTestResult] = useState('');
  const [showTestPanel, setShowTestPanel] = useState(false);

  const [ruleForm, setRuleForm] = useState({
    name: '', description: '', category: 'custom', pattern_type: 'regex' as 'regex' | 'ai' | 'keyword',
    pattern: '', replacement: '[MASKED]', priority: 0,
  });

  const [guardrailForm, setGuardrailForm] = useState({
    name: '', description: '', rule_type: 'content_filter',
    severity: 'medium', action: 'flag', keywords: '', topics: '',
  });

  useEffect(() => {
    if (userProfile?.tenant_id) fetchAll();
  }, [userProfile?.tenant_id]);

  const fetchAll = async () => {
    if (!userProfile?.tenant_id) return;
    setLoading(true);
    const [rulesRes, guardsRes, logsRes] = await Promise.all([
      supabase.from('tenant_masking_rules').select('*').eq('tenant_id', userProfile.tenant_id).order('priority', { ascending: false }),
      supabase.from('tenant_guardrails').select('*').eq('tenant_id', userProfile.tenant_id).order('created_at', { ascending: false }),
      supabase.from('guardrail_violations').select('*').eq('tenant_id', userProfile.tenant_id).order('created_at', { ascending: false }).limit(50),
    ]);
    setMaskingRules(rulesRes.data || []);
    setGuardrails(guardsRes.data || []);
    setViolations(logsRes.data || []);
    setLoading(false);
  };

  const addPredefinedRule = async (pattern: typeof PREDEFINED_PATTERNS[0]) => {
    if (!userProfile?.tenant_id) return;
    const exists = maskingRules.some(r => r.name === pattern.name);
    if (exists) return;
    setSaving(true);
    await supabase.from('tenant_masking_rules').insert({
      tenant_id: userProfile.tenant_id,
      name: pattern.name,
      description: pattern.description,
      category: pattern.category,
      pattern_type: 'regex',
      pattern: pattern.pattern,
      replacement: pattern.replacement,
      is_active: true,
      priority: 10,
    });
    setSaving(false);
    fetchAll();
  };

  const addAllPredefined = async () => {
    if (!userProfile?.tenant_id) return;
    setSaving(true);
    const newRules = PREDEFINED_PATTERNS.filter(p => !maskingRules.some(r => r.name === p.name)).map(p => ({
      tenant_id: userProfile.tenant_id,
      name: p.name,
      description: p.description,
      category: p.category,
      pattern_type: 'regex' as const,
      pattern: p.pattern,
      replacement: p.replacement,
      is_active: true,
      priority: 10,
    }));
    if (newRules.length > 0) {
      await supabase.from('tenant_masking_rules').insert(newRules);
    }
    setSaving(false);
    fetchAll();
    setShowPredefined(false);
  };

  const addPredefinedGuardrail = async (template: typeof PREDEFINED_GUARDRAILS[0]) => {
    if (!userProfile?.tenant_id) return;
    const exists = guardrails.some(g => g.name === template.name);
    if (exists) return;
    setSaving(true);
    await supabase.from('tenant_guardrails').insert({
      tenant_id: userProfile.tenant_id,
      name: template.name,
      description: template.description,
      rule_type: template.rule_type,
      severity: template.severity,
      action: template.action,
      config: template.config,
      is_active: true,
    });
    setSaving(false);
    fetchAll();
  };

  const addAllPredefinedGuardrails = async () => {
    if (!userProfile?.tenant_id) return;
    setSaving(true);
    const newGuardrails = PREDEFINED_GUARDRAILS.filter(t => !guardrails.some(g => g.name === t.name)).map(t => ({
      tenant_id: userProfile.tenant_id,
      name: t.name,
      description: t.description,
      rule_type: t.rule_type,
      severity: t.severity,
      action: t.action,
      config: t.config,
      is_active: true,
    }));
    if (newGuardrails.length > 0) {
      await supabase.from('tenant_guardrails').insert(newGuardrails);
    }
    setSaving(false);
    fetchAll();
    setShowPredefinedGuardrails(false);
  };

  const saveRule = async () => {
    if (!userProfile?.tenant_id || !ruleForm.name) return;
    setSaving(true);
    if (editingRule) {
      await supabase.from('tenant_masking_rules').update({
        name: ruleForm.name, description: ruleForm.description || null,
        category: ruleForm.category, pattern_type: ruleForm.pattern_type,
        pattern: ruleForm.pattern || null, replacement: ruleForm.replacement,
        priority: ruleForm.priority, updated_at: new Date().toISOString(),
      }).eq('id', editingRule.id);
    } else {
      await supabase.from('tenant_masking_rules').insert({
        tenant_id: userProfile.tenant_id,
        name: ruleForm.name, description: ruleForm.description || null,
        category: ruleForm.category, pattern_type: ruleForm.pattern_type,
        pattern: ruleForm.pattern || null, replacement: ruleForm.replacement,
        priority: ruleForm.priority, is_active: true,
      });
    }
    setSaving(false);
    setShowMaskingModal(false);
    setEditingRule(null);
    resetRuleForm();
    fetchAll();
  };

  const saveGuardrail = async () => {
    if (!userProfile?.tenant_id || !guardrailForm.name) return;
    setSaving(true);
    const config: any = {};
    if (guardrailForm.keywords) config.keywords = guardrailForm.keywords.split(',').map(k => k.trim()).filter(Boolean);
    if (guardrailForm.topics) config.topics = guardrailForm.topics.split(',').map(t => t.trim()).filter(Boolean);

    if (editingGuardrail) {
      await supabase.from('tenant_guardrails').update({
        name: guardrailForm.name, description: guardrailForm.description || null,
        rule_type: guardrailForm.rule_type, severity: guardrailForm.severity,
        action: guardrailForm.action, config, updated_at: new Date().toISOString(),
      }).eq('id', editingGuardrail.id);
    } else {
      await supabase.from('tenant_guardrails').insert({
        tenant_id: userProfile.tenant_id,
        name: guardrailForm.name, description: guardrailForm.description || null,
        rule_type: guardrailForm.rule_type, severity: guardrailForm.severity,
        action: guardrailForm.action, config, is_active: true,
      });
    }
    setSaving(false);
    setShowGuardrailModal(false);
    setEditingGuardrail(null);
    resetGuardrailForm();
    fetchAll();
  };

  const toggleRule = async (id: string, current: boolean) => {
    await supabase.from('tenant_masking_rules').update({ is_active: !current }).eq('id', id);
    setMaskingRules(prev => prev.map(r => r.id === id ? { ...r, is_active: !current } : r));
  };

  const toggleGuardrail = async (id: string, current: boolean) => {
    await supabase.from('tenant_guardrails').update({ is_active: !current }).eq('id', id);
    setGuardrails(prev => prev.map(g => g.id === id ? { ...g, is_active: !current } : g));
  };

  const deleteRule = async (id: string) => {
    await supabase.from('tenant_masking_rules').delete().eq('id', id);
    setMaskingRules(prev => prev.filter(r => r.id !== id));
  };

  const deleteGuardrail = async (id: string) => {
    await supabase.from('tenant_guardrails').delete().eq('id', id);
    setGuardrails(prev => prev.filter(g => g.id !== id));
  };

  const openEditRule = (rule: MaskingRule) => {
    setEditingRule(rule);
    setRuleForm({
      name: rule.name, description: rule.description || '', category: rule.category,
      pattern_type: rule.pattern_type, pattern: rule.pattern || '',
      replacement: rule.replacement, priority: rule.priority,
    });
    setShowMaskingModal(true);
  };

  const openEditGuardrail = (g: Guardrail) => {
    setEditingGuardrail(g);
    setGuardrailForm({
      name: g.name, description: g.description || '', rule_type: g.rule_type,
      severity: g.severity, action: g.action,
      keywords: g.config?.keywords?.join(', ') || '',
      topics: g.config?.topics?.join(', ') || '',
    });
    setShowGuardrailModal(true);
  };

  const resetRuleForm = () => setRuleForm({ name: '', description: '', category: 'custom', pattern_type: 'regex', pattern: '', replacement: '[MASKED]', priority: 0 });
  const resetGuardrailForm = () => setGuardrailForm({ name: '', description: '', rule_type: 'content_filter', severity: 'medium', action: 'flag', keywords: '', topics: '' });

  const runTest = () => {
    if (!testText) return;
    let result = testText;
    const activeRules = maskingRules.filter(r => r.is_active && r.pattern && r.pattern_type === 'regex');
    activeRules.sort((a, b) => b.priority - a.priority);
    for (const rule of activeRules) {
      try {
        const regex = new RegExp(rule.pattern!, 'gi');
        result = result.replace(regex, rule.replacement);
      } catch { /* invalid regex */ }
    }
    const keywordRules = maskingRules.filter(r => r.is_active && r.pattern_type === 'keyword' && r.pattern);
    for (const rule of keywordRules) {
      const keywords = rule.pattern!.split(',').map(k => k.trim()).filter(Boolean);
      for (const kw of keywords) {
        const regex = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        result = result.replace(regex, rule.replacement);
      }
    }
    setTestResult(result);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-rose-500 to-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-rose-500/20">
              <Shield className="w-5 h-5 text-white" />
            </div>
            {tr ? 'Veri Maskeleme & Guardrails' : 'Data Masking & Guardrails'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr ? 'Kisisel verileri maskeleyerek KVKK uyumunu saglayin ve konusma iceriklerini guvenli hale getirin' : 'Ensure GDPR compliance by masking PII and securing conversation content'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTestPanel(!showTestPanel)}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
          >
            <TestTube className="w-3.5 h-3.5" />
            {tr ? 'Test Et' : 'Test'}
          </button>
          <button onClick={fetchAll} className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showTestPanel && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
            <TestTube className="w-4 h-4 text-sky-500" />
            {tr ? 'Maskeleme Testi' : 'Masking Test'}
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-600 mb-1.5 block">{tr ? 'Ornek Metin' : 'Sample Text'}</label>
              <textarea
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                placeholder={tr ? 'TC: 12345678901, Tel: 0532 123 45 67, email@test.com' : 'Enter text with PII to test...'}
                className="w-full h-24 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 resize-none"
              />
              <button onClick={runTest} className="mt-2 flex items-center gap-1.5 px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-lg text-xs font-semibold transition-colors">
                <Zap className="w-3.5 h-3.5" />
                {tr ? 'Maskelemeyi Test Et' : 'Run Test'}
              </button>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 mb-1.5 block">{tr ? 'Maskelenmis Sonuc' : 'Masked Result'}</label>
              <div className="w-full h-24 px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50 overflow-auto whitespace-pre-wrap">
                {testResult || <span className="text-slate-400">{tr ? 'Sonuc burada gorunecek...' : 'Result will appear here...'}</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
        {[
          { key: 'masking' as const, icon: EyeOff, label: tr ? 'PII Maskeleme' : 'PII Masking', count: maskingRules.length },
          { key: 'guardrails' as const, icon: ShieldAlert, label: tr ? 'Guardrails' : 'Guardrails', count: guardrails.length },
          { key: 'logs' as const, icon: Activity, label: tr ? 'Ihlal Kayitlari' : 'Violation Logs', count: violations.length },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              activeTab === tab.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${activeTab === tab.key ? 'bg-sky-100 text-sky-700' : 'bg-slate-200 text-slate-600'}`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {activeTab === 'masking' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600">
              {tr ? 'Transkript ve oturum verilerindeki kisisel bilgileri otomatik olarak maskeleyin.' : 'Automatically mask personal information in transcripts and session data.'}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowPredefined(!showPredefined)}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-xs font-semibold transition-colors border border-emerald-200"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {tr ? 'Hazir Sablonlar' : 'Predefined'}
              </button>
              <button
                onClick={() => { resetRuleForm(); setEditingRule(null); setShowMaskingModal(true); }}
                className="flex items-center gap-1.5 px-3 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-xs font-semibold transition-colors shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr ? 'Yeni Kural' : 'New Rule'}
              </button>
            </div>
          </div>

          {showPredefined && (
            <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-emerald-900 text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  {tr ? 'Hazir PII Tespiti Sablonlari' : 'Predefined PII Detection Patterns'}
                </h3>
                <button onClick={addAllPredefined} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors">
                  {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                  {tr ? 'Tumunu Ekle' : 'Add All'}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {PREDEFINED_PATTERNS.map((p, i) => {
                  const exists = maskingRules.some(r => r.name === p.name);
                  const Icon = CATEGORY_ICONS[p.category] || Code;
                  return (
                    <div key={i} className={`flex items-center justify-between px-3 py-2.5 rounded-xl border ${exists ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-white border-emerald-100 hover:border-emerald-300'} transition-colors`}>
                      <div className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 text-emerald-600" />
                        <div>
                          <span className="text-xs font-semibold text-slate-800">{p.name}</span>
                          <span className="text-[10px] text-slate-500 block">{p.description}</span>
                        </div>
                      </div>
                      {exists ? (
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <button onClick={() => addPredefinedRule(p)} className="text-emerald-600 hover:text-emerald-800 p-1">
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {maskingRules.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
              <EyeOff className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">{tr ? 'Henuz maskeleme kurali eklenmemis' : 'No masking rules configured yet'}</p>
              <p className="text-slate-400 text-xs mt-1">{tr ? 'Hazir sablonlari kullanarak baslayin' : 'Start with predefined templates'}</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="divide-y divide-slate-100">
                {maskingRules.map(rule => {
                  const Icon = CATEGORY_ICONS[rule.category] || Code;
                  const catLabel = CATEGORY_LABELS[rule.category] || { tr: rule.category, en: rule.category };
                  return (
                    <div key={rule.id} className="px-5 py-4 flex items-center gap-4 hover:bg-slate-50 transition-colors">
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${rule.is_active ? 'bg-sky-100' : 'bg-slate-100'}`}>
                        <Icon className={`w-4 h-4 ${rule.is_active ? 'text-sky-600' : 'text-slate-400'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-semibold ${rule.is_active ? 'text-slate-900' : 'text-slate-400'}`}>{rule.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 font-medium">{tr ? catLabel.tr : catLabel.en}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-sky-50 text-sky-600 font-medium">{rule.pattern_type}</span>
                        </div>
                        {rule.description && <p className="text-xs text-slate-400 mt-0.5 truncate">{rule.description}</p>}
                        {rule.pattern && <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-md">{rule.pattern}</p>}
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="text-xs font-mono px-2 py-1 rounded bg-rose-50 text-rose-600 border border-rose-100">{rule.replacement}</span>
                        <button onClick={() => toggleRule(rule.id, rule.is_active)} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                          {rule.is_active ? <ToggleRight className="w-5 h-5 text-emerald-500" /> : <ToggleLeft className="w-5 h-5 text-slate-300" />}
                        </button>
                        <button onClick={() => openEditRule(rule)} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors text-slate-400 hover:text-slate-600">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button onClick={() => deleteRule(rule.id)} className="p-1.5 rounded-lg hover:bg-red-50 transition-colors text-slate-400 hover:text-red-500">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'guardrails' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600">
              {tr ? 'Konusma iceriklerini denetlemek icin guvenlik kurallari ve uyumluluk kontrolleri tanimlayin.' : 'Define safety rules and compliance controls to monitor conversation content.'}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowPredefinedGuardrails(!showPredefinedGuardrails)}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-xs font-semibold transition-colors border border-emerald-200"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {tr ? 'Hazir Sablonlar' : 'Templates'}
              </button>
              <button
                onClick={() => { resetGuardrailForm(); setEditingGuardrail(null); setShowGuardrailModal(true); }}
                className="flex items-center gap-1.5 px-3 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-xs font-semibold transition-colors shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr ? 'Yeni Guardrail' : 'New Guardrail'}
              </button>
            </div>
          </div>

          {showPredefinedGuardrails && (
            <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-emerald-900 text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  {tr ? 'Hazir Guardrail Sablonlari' : 'Predefined Guardrail Templates'}
                </h3>
                <button onClick={addAllPredefinedGuardrails} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors">
                  {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                  {tr ? 'Tumunu Ekle' : 'Add All'}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {PREDEFINED_GUARDRAILS.map((t, i) => {
                  const exists = guardrails.some(g => g.name === t.name);
                  const sev = SEVERITY_STYLES[t.severity] || SEVERITY_STYLES.medium;
                  return (
                    <div key={i} className={`flex items-center justify-between px-3 py-2.5 rounded-xl border ${exists ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-white border-emerald-100 hover:border-emerald-300'} transition-colors`}>
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <ShieldAlert className={`w-4 h-4 flex-shrink-0 ${exists ? 'text-slate-400' : 'text-emerald-600'}`} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-800 truncate">{t.name}</span>
                            <span className={`text-[9px] px-1 py-0.5 rounded font-semibold border ${sev.bg} ${sev.color} ${sev.border} flex-shrink-0`}>
                              {t.severity === 'critical' ? (tr ? 'KRiTiK' : 'CRIT') : t.severity === 'high' ? (tr ? 'YUKSEK' : 'HIGH') : t.severity === 'medium' ? (tr ? 'ORTA' : 'MED') : (tr ? 'DUSUK' : 'LOW')}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 block truncate">{t.description}</span>
                        </div>
                      </div>
                      {exists ? (
                        <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 ml-2" />
                      ) : (
                        <button onClick={() => addPredefinedGuardrail(t)} className="text-emerald-600 hover:text-emerald-800 p-1 flex-shrink-0 ml-2">
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {guardrails.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
              <ShieldAlert className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">{tr ? 'Henuz guardrail tanimlanmamis' : 'No guardrails configured yet'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {guardrails.map(g => {
                const sev = SEVERITY_STYLES[g.severity] || SEVERITY_STYLES.medium;
                return (
                  <div key={g.id} className={`bg-white rounded-2xl border border-slate-200 shadow-sm p-5 hover:shadow-md transition-all ${!g.is_active ? 'opacity-60' : ''}`}>
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${g.is_active ? 'bg-rose-100' : 'bg-slate-100'}`}>
                          <ShieldAlert className={`w-4 h-4 ${g.is_active ? 'text-rose-600' : 'text-slate-400'}`} />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-slate-900">{g.name}</h4>
                          {g.description && <p className="text-xs text-slate-500 mt-0.5">{g.description}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => toggleGuardrail(g.id, g.is_active)} className="p-1">
                          {g.is_active ? <ToggleRight className="w-5 h-5 text-emerald-500" /> : <ToggleLeft className="w-5 h-5 text-slate-300" />}
                        </button>
                        <button onClick={() => openEditGuardrail(g)} className="p-1 text-slate-400 hover:text-slate-600">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => deleteGuardrail(g.id)} className="p-1 text-slate-400 hover:text-red-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border ${sev.bg} ${sev.color} ${sev.border}`}>
                        {g.severity.toUpperCase()}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-slate-100 text-slate-600 border border-slate-200">
                        {g.rule_type === 'content_filter' ? (tr ? 'Icerik Filtresi' : 'Content Filter') :
                         g.rule_type === 'topic_restriction' ? (tr ? 'Konu Kisitlama' : 'Topic Restriction') :
                         g.rule_type === 'compliance' ? (tr ? 'Uyumluluk' : 'Compliance') :
                         g.rule_type === 'toxicity' ? (tr ? 'Toksisite' : 'Toxicity') :
                         g.rule_type === 'keyword_block' ? (tr ? 'Kelime Engelleme' : 'Keyword Block') :
                         (tr ? 'Uyari' : 'Alert')}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-medium border ${
                        g.action === 'block' ? 'bg-red-50 text-red-600 border-red-200' :
                        g.action === 'mask' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                        g.action === 'alert' ? 'bg-sky-50 text-sky-600 border-sky-200' :
                        'bg-slate-50 text-slate-600 border-slate-200'
                      }`}>
                        {g.action === 'block' ? (tr ? 'Engelle' : 'Block') :
                         g.action === 'mask' ? (tr ? 'Maskele' : 'Mask') :
                         g.action === 'alert' ? (tr ? 'Bildir' : 'Alert') :
                         (tr ? 'Isaretle' : 'Flag')}
                      </span>
                    </div>
                    {g.config?.keywords?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {g.config.keywords.slice(0, 5).map((kw: string, i: number) => (
                          <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{kw}</span>
                        ))}
                        {g.config.keywords.length > 5 && <span className="text-[10px] text-slate-400">+{g.config.keywords.length - 5}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {tr ? 'Maskeleme ve guardrail ihlallerinin kayitlari. Denetim ve uyumluluk icin saklanir.' : 'Audit log of masking and guardrail violations for compliance.'}
          </p>
          {violations.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
              <Activity className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">{tr ? 'Henuz kayit bulunmuyor' : 'No violation logs yet'}</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="divide-y divide-slate-100">
                {violations.map(v => {
                  const sev = SEVERITY_STYLES[v.severity] || SEVERITY_STYLES.medium;
                  return (
                    <div key={v.id} className="px-5 py-3 flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${sev.bg}`}>
                        <AlertTriangle className={`w-4 h-4 ${sev.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900">{v.violation_type}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded border ${sev.bg} ${sev.color} ${sev.border}`}>{v.severity}</span>
                        </div>
                        {v.masked_text && <p className="text-[10px] text-slate-500 mt-0.5 truncate font-mono">{v.masked_text}</p>}
                      </div>
                      <span className="text-[10px] text-slate-400 flex-shrink-0">{new Date(v.created_at).toLocaleString(tr ? 'tr-TR' : 'en-US')}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {showMaskingModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowMaskingModal(false)}>
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">
                {editingRule ? (tr ? 'Kurali Duzenle' : 'Edit Rule') : (tr ? 'Yeni Maskeleme Kurali' : 'New Masking Rule')}
              </h3>
              <button onClick={() => setShowMaskingModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Kural Adi' : 'Rule Name'} *</label>
                <input value={ruleForm.name} onChange={e => setRuleForm(p => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500" placeholder={tr ? 'ornek: Telefon Numarasi' : 'e.g. Phone Number'} />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Aciklama' : 'Description'}</label>
                <input value={ruleForm.description} onChange={e => setRuleForm(p => ({ ...p, description: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Kategori' : 'Category'}</label>
                  <select value={ruleForm.category} onChange={e => setRuleForm(p => ({ ...p, category: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500">
                    <option value="identity">{tr ? 'Kimlik' : 'Identity'}</option>
                    <option value="contact">{tr ? 'Iletisim' : 'Contact'}</option>
                    <option value="financial">{tr ? 'Finansal' : 'Financial'}</option>
                    <option value="location">{tr ? 'Konum' : 'Location'}</option>
                    <option value="custom">{tr ? 'Ozel' : 'Custom'}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Tespit Yontemi' : 'Detection Method'}</label>
                  <select value={ruleForm.pattern_type} onChange={e => setRuleForm(p => ({ ...p, pattern_type: e.target.value as any }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500">
                    <option value="regex">Regex</option>
                    <option value="keyword">{tr ? 'Anahtar Kelime' : 'Keyword'}</option>
                    <option value="ai">AI</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">
                  {ruleForm.pattern_type === 'regex' ? 'Regex Pattern' : ruleForm.pattern_type === 'keyword' ? (tr ? 'Anahtar Kelimeler (virgul ile ayirin)' : 'Keywords (comma separated)') : (tr ? 'AI Tespit Kategorisi' : 'AI Detection Category')}
                </label>
                <input value={ruleForm.pattern} onChange={e => setRuleForm(p => ({ ...p, pattern: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-sky-500" placeholder={ruleForm.pattern_type === 'regex' ? '\\b[0-9]{11}\\b' : 'keyword1, keyword2'} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Maskeleme Metni' : 'Replacement Text'}</label>
                  <input value={ruleForm.replacement} onChange={e => setRuleForm(p => ({ ...p, replacement: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Oncelik' : 'Priority'}</label>
                  <input type="number" value={ruleForm.priority} onChange={e => setRuleForm(p => ({ ...p, priority: parseInt(e.target.value) || 0 }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowMaskingModal(false)} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors">
                {tr ? 'Iptal' : 'Cancel'}
              </button>
              <button onClick={saveRule} disabled={saving || !ruleForm.name} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {tr ? 'Kaydet' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showGuardrailModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowGuardrailModal(false)}>
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">
                {editingGuardrail ? (tr ? 'Guardrail Duzenle' : 'Edit Guardrail') : (tr ? 'Yeni Guardrail' : 'New Guardrail')}
              </h3>
              <button onClick={() => setShowGuardrailModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Guardrail Adi' : 'Guardrail Name'} *</label>
                <input value={guardrailForm.name} onChange={e => setGuardrailForm(p => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Aciklama' : 'Description'}</label>
                <input value={guardrailForm.description} onChange={e => setGuardrailForm(p => ({ ...p, description: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Kural Tipi' : 'Rule Type'}</label>
                  <select value={guardrailForm.rule_type} onChange={e => setGuardrailForm(p => ({ ...p, rule_type: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500">
                    <option value="content_filter">{tr ? 'Icerik Filtresi' : 'Content Filter'}</option>
                    <option value="topic_restriction">{tr ? 'Konu Kisitlama' : 'Topic Restriction'}</option>
                    <option value="compliance">{tr ? 'Uyumluluk' : 'Compliance'}</option>
                    <option value="toxicity">{tr ? 'Toksisite' : 'Toxicity'}</option>
                    <option value="keyword_block">{tr ? 'Kelime Engel' : 'Keyword Block'}</option>
                    <option value="alert">{tr ? 'Uyari' : 'Alert'}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Ciddiyet' : 'Severity'}</label>
                  <select value={guardrailForm.severity} onChange={e => setGuardrailForm(p => ({ ...p, severity: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500">
                    <option value="low">{tr ? 'Dusuk' : 'Low'}</option>
                    <option value="medium">{tr ? 'Orta' : 'Medium'}</option>
                    <option value="high">{tr ? 'Yuksek' : 'High'}</option>
                    <option value="critical">{tr ? 'Kritik' : 'Critical'}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Aksiyon' : 'Action'}</label>
                  <select value={guardrailForm.action} onChange={e => setGuardrailForm(p => ({ ...p, action: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500">
                    <option value="flag">{tr ? 'Isaretle' : 'Flag'}</option>
                    <option value="mask">{tr ? 'Maskele' : 'Mask'}</option>
                    <option value="block">{tr ? 'Engelle' : 'Block'}</option>
                    <option value="alert">{tr ? 'Bildir' : 'Alert'}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Anahtar Kelimeler (virgul ile)' : 'Keywords (comma separated)'}</label>
                <textarea value={guardrailForm.keywords} onChange={e => setGuardrailForm(p => ({ ...p, keywords: e.target.value }))} className="w-full h-20 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 resize-none" placeholder={tr ? 'kelime1, kelime2, ...' : 'word1, word2, ...'} />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 mb-1 block">{tr ? 'Kisitli Konular (virgul ile)' : 'Restricted Topics (comma separated)'}</label>
                <textarea value={guardrailForm.topics} onChange={e => setGuardrailForm(p => ({ ...p, topics: e.target.value }))} className="w-full h-20 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 resize-none" placeholder={tr ? 'konu1, konu2, ...' : 'topic1, topic2, ...'} />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowGuardrailModal(false)} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors">
                {tr ? 'Iptal' : 'Cancel'}
              </button>
              <button onClick={saveGuardrail} disabled={saving || !guardrailForm.name} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {tr ? 'Kaydet' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
