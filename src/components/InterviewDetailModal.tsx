import { useState } from 'react';
import {
  Brain, Download, Eye, Trash2, Calendar, Clock, Award, Users, CheckCircle,
  AlertCircle, XCircle, Phone, Mic, FileText, Briefcase, Mail, MapPin,
  Shield, Star, TrendingUp, ChevronDown, ChevronUp, Copy, Check,
  GraduationCap, Building2, Globe, Zap, Target, BarChart3, X, Play
} from 'lucide-react';

interface InterviewResult {
  id: string;
  tenant_id: string;
  user_email: string;
  agent_name: string;
  interview_data: any;
  status: 'completed' | 'in_progress' | 'scheduled' | 'failed' | 'incomplete';
  score: number | null;
  duration: number;
  created_at: string;
  updated_at: string;
  source?: 'n8n' | 'vapi';
  call_id?: string;
  recording_url?: string;
  notes?: string;
  role_name?: string;
  call_status?: string;
  crm_comfort?: string;
  language_ok?: string;
  call_outcome?: string;
  high_volume_ok?: string;
  interview_type?: string;
  candidate_full_name?: string;
  candidate_phone_e164?: string;
  remote_environment_ok?: string;
  call_center_experience?: string;
  call_direction_experience?: string;
}

interface Props {
  result: InterviewResult;
  language: string;
  onClose: () => void;
  onDownload: (result: InterviewResult) => void;
  onDelete?: (id: string) => void;
  canDelete?: boolean;
}

function parseAiAnalysisJson(text: string): Record<string, any> | null {
  try {
    const jsonMatch = text.match(/```json\s*([\s\S]*?)```/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[1].trim());
    }
    const trimmed = text.trim();
    if (trimmed.startsWith('{')) {
      return JSON.parse(trimmed);
    }
  } catch {
    // not JSON
  }
  return null;
}

function parseCvDetails(text: string, lang: string = 'tr'): { sections: { title: string; items: { label: string; value: string }[] }[]; raw?: string } {
  if (!text || typeof text !== 'string') return { sections: [], raw: text };

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const sections: { title: string; items: { label: string; value: string }[] }[] = [];
  let currentSection: { title: string; items: { label: string; value: string }[] } | null = null;
  let pendingLabel: string | null = null;

  const sectionKeywords = [
    'Kişisel Bilgiler', 'Personal Info', 'Özel Bilgiler', 'İletişim', 'Contact',
    'Eğitim', 'Education', 'Deneyim', 'Experience', 'İş Deneyimi', 'Work Experience',
    'Beceriler', 'Skills', 'Yetkinlikler', 'Competencies', 'Sertifika', 'Certificate',
    'Dil', 'Language', 'Referans', 'Reference', 'Askerlik', 'Military',
    'Sürücü Belgesi', 'Driver', 'Hobiler', 'Hobbies', 'Özet', 'Summary',
    'Profil', 'Profile', 'Hakkında', 'About'
  ];

  const knownLabels = [
    'Cinsiyet', 'Gender', 'Vatandaşlık', 'Citizenship', 'Medeni Durum', 'Marital',
    'Doğum', 'Birth', 'Askerlik', 'Military', 'Tecil', 'Sürücü', 'Driver',
    'Adres', 'Address', 'İl', 'City', 'İlçe', 'District', 'Telefon', 'Phone',
    'E-posta', 'Email', 'Üniversite', 'University', 'Bölüm', 'Department',
    'Fakülte', 'Faculty', 'Lise', 'High School', 'Pozisyon', 'Position',
    'Şirket', 'Company', 'Tarih', 'Date', 'Başlangıç', 'Start', 'Bitiş', 'End'
  ];

  for (const line of lines) {
    if (line.startsWith('Bu özgeçmiş')) {
      if (!currentSection) {
        currentSection = { title: '', items: [] };
        sections.push(currentSection);
      }
      currentSection.items.push({ label: '', value: line });
      continue;
    }

    const isSectionTitle = sectionKeywords.some(kw => line.toLowerCase().includes(kw.toLowerCase())) && line.length < 50;

    if (isSectionTitle) {
      if (pendingLabel && currentSection) {
        currentSection.items.push({ label: pendingLabel, value: '' });
        pendingLabel = null;
      }
      currentSection = { title: line, items: [] };
      sections.push(currentSection);
      continue;
    }

    if (!currentSection) {
      currentSection = { title: lang === 'tr' ? 'Genel Bilgiler' : 'General Info', items: [] };
      sections.push(currentSection);
    }

    const isLabel = knownLabels.some(kw => line.toLowerCase().includes(kw.toLowerCase())) && line.length < 40;

    if (isLabel && !line.includes(':')) {
      if (pendingLabel) {
        currentSection.items.push({ label: pendingLabel, value: '' });
      }
      pendingLabel = line;
      continue;
    }

    if (pendingLabel) {
      currentSection.items.push({ label: pendingLabel, value: line });
      pendingLabel = null;
      continue;
    }

    if (line.includes(':')) {
      const colonIdx = line.indexOf(':');
      const lbl = line.substring(0, colonIdx).trim();
      const val = line.substring(colonIdx + 1).trim();
      if (lbl.length < 40 && lbl.length > 0) {
        currentSection.items.push({ label: lbl, value: val });
        continue;
      }
    }

    currentSection.items.push({ label: '', value: line });
  }

  if (pendingLabel && currentSection) {
    currentSection.items.push({ label: pendingLabel, value: '' });
  }

  return { sections };
}

function AiAnalysisCard({ data, lang }: { data: Record<string, any>; lang: string }) {
  const [expanded, setExpanded] = useState(false);

  const fieldConfig: Record<string, { label: { tr: string; en: string }; icon: any; color: string }> = {
    uygunlukDurumu: { label: { tr: 'Uygunluk Durumu', en: 'Suitability' }, icon: Target, color: 'emerald' },
    uygunlukGerekesi: { label: { tr: 'Uygunluk Gerekçesi', en: 'Suitability Reason' }, icon: FileText, color: 'slate' },
    uygunlukGerekçesi: { label: { tr: 'Uygunluk Gerekçesi', en: 'Suitability Reason' }, icon: FileText, color: 'slate' },
    toplamDeneyimYil: { label: { tr: 'Toplam Deneyim', en: 'Total Experience' }, icon: Briefcase, color: 'blue' },
    enUzunPozisyon: { label: { tr: 'En Uzun Pozisyon', en: 'Longest Position' }, icon: Building2, color: 'slate' },
    kariyerYonu: { label: { tr: 'Kariyer Yönü', en: 'Career Direction' }, icon: TrendingUp, color: 'cyan' },
    baskinSektor: { label: { tr: 'Baskın Sektör', en: 'Dominant Sector' }, icon: Globe, color: 'teal' },
    istikrarSkoru: { label: { tr: 'İstikrar Skoru', en: 'Stability Score' }, icon: Shield, color: 'amber' },
    uzmanlikAlani: { label: { tr: 'Uzmanlık Alanı', en: 'Expertise' }, icon: Star, color: 'yellow' },
    yonetimPotansiyeli: { label: { tr: 'Yönetim Potansiyeli', en: 'Management Potential' }, icon: Users, color: 'blue' },
    kurumsalSeviye: { label: { tr: 'Kurumsal Seviye', en: 'Corporate Level' }, icon: Building2, color: 'slate' },
    gucluYonler: { label: { tr: 'Güçlü Yönler', en: 'Strengths' }, icon: Zap, color: 'emerald' },
    zayifNoktalar: { label: { tr: 'Zayıf Noktalar', en: 'Weaknesses' }, icon: AlertCircle, color: 'red' },
    pilestonetaslari: { label: { tr: 'Kariyer Kilometre Taşları', en: 'Career Milestones' }, icon: Award, color: 'amber' },
    egitimAnalizi: { label: { tr: 'Eğitim Analizi', en: 'Education Analysis' }, icon: GraduationCap, color: 'blue' },
    sektorDeneyimi: { label: { tr: 'Sektör Deneyimi', en: 'Sector Experience' }, icon: BarChart3, color: 'teal' },
    pilestoneTaslari: { label: { tr: 'Kilometre Taşları', en: 'Milestones' }, icon: Award, color: 'amber' },
  };

  const suitability = data.uygunlukDurumu;
  const suitabilityColor = suitability === 'Yüksek' || suitability === 'High'
    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
    : suitability === 'Orta' || suitability === 'Medium'
    ? 'bg-amber-100 text-amber-800 border-amber-200'
    : 'bg-red-100 text-red-800 border-red-200';

  const stabilityScore = data.istikrarSkoru;

  const reason = data.uygunlukGerekesi || data.uygunlukGerekçesi || data.uygunlukGerekcesi;

  const highlightFields = ['toplamDeneyimYil', 'kariyerYonu', 'baskinSektor', 'uzmanlikAlani', 'yonetimPotansiyeli', 'kurumsalSeviye'];
  const arrayFields = ['gucluYonler', 'zayifNoktalar', 'pilestoneTaslari', 'pilestonetaslari'];
  const skipFields = ['uygunlukDurumu', 'uygunlukGerekesi', 'uygunlukGerekçesi', 'uygunlukGerekcesi', 'istikrarSkoru', ...highlightFields, ...arrayFields];

  const remainingFields = Object.entries(data).filter(
    ([key, val]) => !skipFields.includes(key) && val !== null && val !== undefined && val !== ''
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        {suitability && (
          <div className={`px-4 py-2 rounded-xl border font-semibold text-sm ${suitabilityColor}`}>
            <Target className="w-4 h-4 inline mr-1.5" />
            {lang === 'tr' ? 'Uygunluk:' : 'Suitability:'} {suitability}
          </div>
        )}
        {stabilityScore && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-500 font-medium">{lang === 'tr' ? 'İstikrar' : 'Stability'}</span>
            <div className="flex items-center gap-1">
              <div className="w-24 h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all"
                  style={{ width: `${Math.min(Number(stabilityScore) * 10, 100)}%` }}
                />
              </div>
              <span className="text-sm font-bold text-amber-600">{stabilityScore}/10</span>
            </div>
          </div>
        )}
      </div>

      {reason && (
        <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-4 border border-slate-100">
          {reason}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {highlightFields.map(key => {
          const val = data[key];
          if (!val) return null;
          const cfg = fieldConfig[key];
          const Icon = cfg?.icon || FileText;
          const label = cfg ? cfg.label[lang as 'tr' | 'en'] || cfg.label.en : key;
          return (
            <div key={key} className="bg-white border border-slate-200 rounded-xl p-3 hover:shadow-sm transition-shadow">
              <div className="flex items-center gap-2 mb-1.5">
                <Icon className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</span>
              </div>
              <p className="text-sm font-semibold text-slate-800 leading-snug">{String(val)}</p>
            </div>
          );
        })}
      </div>

      {arrayFields.map(key => {
        const val = data[key];
        if (!val || !Array.isArray(val) || val.length === 0) return null;
        const cfg = fieldConfig[key];
        const Icon = cfg?.icon || FileText;
        const label = cfg ? cfg.label[lang as 'tr' | 'en'] || cfg.label.en : key;
        const isStrength = key === 'gucluYonler';

        return (
          <div key={key}>
            <div className="flex items-center gap-2 mb-2">
              <Icon className={`w-4 h-4 ${isStrength ? 'text-emerald-500' : 'text-red-400'}`} />
              <span className="text-sm font-semibold text-slate-700">{label}</span>
            </div>
            <div className="space-y-1.5">
              {val.map((item: string, i: number) => (
                <div
                  key={i}
                  className={`flex items-start gap-2.5 text-sm px-3 py-2 rounded-lg ${
                    isStrength ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
                  }`}
                >
                  <span className={`mt-0.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${isStrength ? 'bg-emerald-400' : 'bg-red-400'}`} />
                  <span className="leading-snug">{item}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {remainingFields.length > 0 && (
        <div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors font-medium"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {lang === 'tr' ? `Diğer Alanlar (${remainingFields.length})` : `Other Fields (${remainingFields.length})`}
          </button>
          {expanded && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {remainingFields.map(([key, val]) => {
                const displayKey = key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
                let displayVal = val;
                if (Array.isArray(val)) {
                  displayVal = val.join(', ');
                } else if (typeof val === 'object') {
                  displayVal = JSON.stringify(val, null, 2);
                }
                return (
                  <div key={key} className="bg-white border border-slate-200 rounded-xl p-3">
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">{displayKey}</p>
                    <p className="text-sm text-slate-800 font-medium whitespace-pre-wrap break-words">{String(displayVal)}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CvDetailsCard({ text, lang }: { text: string; lang: string }) {
  const { sections } = parseCvDetails(text, lang);

  if (sections.length === 0) {
    return (
      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{text}</p>
    );
  }

  const allItems = sections.flatMap(s => s.items);
  const nameItem = allItems.find(i => !i.label && i.value && !i.value.startsWith('Bu') && i.value.length < 60);
  const contactItems = allItems.filter(i =>
    i.value && (i.value.includes('@') || i.value.match(/\+?\d[\d\s().-]{7,}/))
  );

  return (
    <div className="space-y-4">
      {nameItem && (
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
            {nameItem.value.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-slate-900">{nameItem.value}</p>
            {contactItems.map((ci, i) => (
              <p key={i} className="text-xs text-slate-500">{ci.value || ci.label}</p>
            ))}
          </div>
        </div>
      )}

      {sections.map((section, sIdx) => (
        <div key={sIdx}>
          {section.title && (
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2">
              <span className="w-5 h-px bg-slate-300" />
              {section.title}
            </h4>
          )}
          <div className="space-y-1">
            {section.items.map((item, iIdx) => {
              if (!item.label && !item.value) return null;
              if (nameItem && !item.label && item.value === nameItem.value && sIdx === 0) return null;

              if (item.label && item.value) {
                return (
                  <div key={iIdx} className="flex items-start gap-2 py-1">
                    <span className="text-xs font-medium text-slate-500 min-w-[120px] flex-shrink-0 pt-0.5">{item.label}</span>
                    <span className="text-sm text-slate-800">{item.value}</span>
                  </div>
                );
              }
              if (item.label && !item.value) {
                return (
                  <div key={iIdx} className="flex items-start gap-2 py-1">
                    <span className="text-sm text-slate-800 font-medium">{item.label}</span>
                  </div>
                );
              }
              return (
                <p key={iIdx} className="text-sm text-slate-700 leading-relaxed py-0.5">{item.value}</p>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function AssessmentBadge({ label, value }: { label: string; value: string }) {
  const lower = value.toLowerCase();
  const isPositive = ['evet', 'yes', 'var', 'true', 'completed'].includes(lower);
  const isNegative = ['hayır', 'no', 'yok', 'false', 'failed'].includes(lower);

  return (
    <div className="flex items-center justify-between py-2 px-3 bg-white rounded-lg border border-slate-100 hover:border-slate-200 transition-colors">
      <span className="text-sm text-slate-600">{label}</span>
      <span className={`text-sm font-semibold px-2.5 py-0.5 rounded-full ${
        isPositive ? 'bg-emerald-100 text-emerald-700' :
        isNegative ? 'bg-red-100 text-red-700' :
        'bg-slate-100 text-slate-700'
      }`}>
        {value}
      </span>
    </div>
  );
}

export default function InterviewDetailModal({ result, language, onClose, onDownload, onDelete, canDelete }: Props) {
  const [activeTab, setActiveTab] = useState<'overview' | 'cv' | 'analysis' | 'assessment'>('overview');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const tr = language === 'tr';

  const aiJson = result.interview_data?.text ? parseAiAnalysisJson(result.interview_data.text) : null;
  const hasCv = !!result.interview_data?.cv_details;
  const hasAiAnalysis = !!result.interview_data?.text;
  const hasAssessment = result.source === 'vapi' && !!(
    result.call_status || result.call_outcome || result.language_ok ||
    result.crm_comfort || result.call_center_experience || result.notes
  );
  const hasStructuredData = result.source === 'vapi' && result.interview_data && Object.keys(result.interview_data).length > 0;

  const tabs = [
    { id: 'overview' as const, label: tr ? 'Genel' : 'Overview', show: true },
    { id: 'cv' as const, label: tr ? 'Özgeçmiş' : 'Resume', show: hasCv },
    { id: 'analysis' as const, label: tr ? 'AI Analiz' : 'AI Analysis', show: hasAiAnalysis },
    { id: 'assessment' as const, label: tr ? 'Değerlendirme' : 'Assessment', show: hasAssessment || hasStructuredData },
  ].filter(t => t.show);

  const getStatusConfig = (status: string) => {
    const map: Record<string, { bg: string; text: string; icon: any; label: string }> = {
      completed: { bg: 'bg-emerald-100', text: 'text-emerald-700', icon: CheckCircle, label: tr ? 'Tamamlandı' : 'Completed' },
      in_progress: { bg: 'bg-blue-100', text: 'text-blue-700', icon: AlertCircle, label: tr ? 'Devam Ediyor' : 'In Progress' },
      scheduled: { bg: 'bg-amber-100', text: 'text-amber-700', icon: Calendar, label: tr ? 'Planlandı' : 'Scheduled' },
      failed: { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle, label: tr ? 'Başarısız' : 'Failed' },
      incomplete: { bg: 'bg-orange-100', text: 'text-orange-700', icon: AlertCircle, label: tr ? 'Tamamlanmadı' : 'Incomplete' },
    };
    return map[status] || map.scheduled;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(tr ? 'tr-TR' : 'en-US', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs} ${tr ? 'sn' : 's'}`;
    return `${mins} ${tr ? 'dk' : 'min'}${secs > 0 ? ` ${secs} ${tr ? 'sn' : 's'}` : ''}`;
  };

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const statusConfig = getStatusConfig(result.status);
  const StatusIcon = statusConfig.icon;

  const skipKeysInStructured = new Set([
    'candidate_full_name', 'candidate_phone_e164', 'candidate_email',
    'notes', 'call_status', 'call_outcome', 'interview_type',
    'language_ok', 'crm_comfort', 'call_center_experience',
    'call_direction_experience', 'high_volume_ok', 'remote_environment_ok',
    'role_name', 'title', 'call_id', 'tenant_id', 'agent_name',
    'start_date', 'recording_url', 'language_check', 'summary',
  ]);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex-shrink-0 border-b border-slate-200">
          <div className="px-6 pt-5 pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-xl flex-shrink-0">
                  {result.source === 'vapi' && result.candidate_full_name
                    ? result.candidate_full_name.charAt(0).toUpperCase()
                    : result.user_email?.charAt(0)?.toUpperCase() || '?'}
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-900 truncate">
                    {result.source === 'vapi' && result.candidate_full_name
                      ? result.candidate_full_name
                      : result.user_email || (tr ? 'Bilinmiyor' : 'Unknown')}
                  </h2>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    {result.role_name && (
                      <span className="text-sm text-slate-500 flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5" />
                        {result.role_name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors flex-shrink-0 ml-2"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
          </div>

          {tabs.length > 1 && (
            <div className="px-6 flex gap-1 overflow-x-auto">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap relative ${
                    activeTab === tab.id
                      ? 'text-blue-600 bg-blue-50'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                  {activeTab === tab.id && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 rounded-xl p-3 text-center">
                  <Clock className="w-4 h-4 text-slate-400 mx-auto mb-1" />
                  <p className="text-xs text-slate-500 mb-0.5">{tr ? 'Süre' : 'Duration'}</p>
                  <p className="text-sm font-bold text-slate-800">{formatDuration(result.duration)}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 text-center">
                  <StatusIcon className={`w-4 h-4 mx-auto mb-1 ${statusConfig.text}`} />
                  <p className="text-xs text-slate-500 mb-0.5">{tr ? 'Durum' : 'Status'}</p>
                  <p className={`text-sm font-bold ${statusConfig.text}`}>{statusConfig.label}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 text-center">
                  <Calendar className="w-4 h-4 text-slate-400 mx-auto mb-1" />
                  <p className="text-xs text-slate-500 mb-0.5">{tr ? 'Tarih' : 'Date'}</p>
                  <p className="text-sm font-bold text-slate-800">
                    {new Date(result.created_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' })}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 text-center">
                  {result.score !== null ? (
                    <>
                      <Award className="w-4 h-4 text-amber-500 mx-auto mb-1" />
                      <p className="text-xs text-slate-500 mb-0.5">{tr ? 'Skor' : 'Score'}</p>
                      <p className="text-sm font-bold text-amber-600">{result.score}</p>
                    </>
                  ) : (
                    <>
                      <Users className="w-4 h-4 text-slate-400 mx-auto mb-1" />
                      <p className="text-xs text-slate-500 mb-0.5">{tr ? 'Agent' : 'Agent'}</p>
                      <p className="text-sm font-bold text-slate-800 truncate">{result.agent_name}</p>
                    </>
                  )}
                </div>
              </div>

              {result.source === 'vapi' && (result.candidate_full_name || result.candidate_phone_e164 || result.user_email) && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-500" />
                    {tr ? 'Aday Bilgileri' : 'Candidate Info'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {result.candidate_full_name && (
                      <div className="flex items-center gap-2.5 text-sm">
                        <Users className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="text-slate-800">{result.candidate_full_name}</span>
                      </div>
                    )}
                    {result.user_email && result.user_email.length > 0 && (
                      <div className="flex items-center gap-2.5 text-sm group">
                        <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="text-slate-800 truncate">{result.user_email}</span>
                        <button
                          onClick={() => handleCopy(result.user_email, 'email')}
                          className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                        >
                          {copiedField === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                        </button>
                      </div>
                    )}
                    {result.candidate_phone_e164 && (
                      <div className="flex items-center gap-2.5 text-sm group">
                        <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="text-slate-800">{result.candidate_phone_e164}</span>
                        <button
                          onClick={() => handleCopy(result.candidate_phone_e164!, 'phone')}
                          className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                        >
                          {copiedField === 'phone' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                        </button>
                      </div>
                    )}
                    {result.role_name && (
                      <div className="flex items-center gap-2.5 text-sm">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="text-slate-800">{result.role_name}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {result.notes && (
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2 mb-2">
                    <FileText className="w-4 h-4 text-slate-400" />
                    {tr ? 'Notlar' : 'Notes'}
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{result.notes}</p>
                </div>
              )}

              {result.interview_data?.summary && (
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2 mb-2">
                    <FileText className="w-4 h-4 text-blue-500" />
                    {tr ? 'Özet' : 'Summary'}
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{result.interview_data.summary}</p>
                </div>
              )}

              {result.recording_url && (
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2 mb-3">
                    <Mic className="w-4 h-4 text-rose-500" />
                    {tr ? 'Görüşme Kaydı' : 'Recording'}
                  </h3>
                  <audio controls className="w-full h-10">
                    <source src={result.recording_url} type="audio/mpeg" />
                  </audio>
                </div>
              )}
            </>
          )}

          {activeTab === 'cv' && hasCv && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <CvDetailsCard text={result.interview_data.cv_details} lang={language} />
            </div>
          )}

          {activeTab === 'analysis' && hasAiAnalysis && (
            <>
              {aiJson ? (
                <div className="bg-slate-50 rounded-xl p-5 border border-slate-200">
                  <AiAnalysisCard data={aiJson} lang={language} />
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {result.interview_data.text}
                  </p>
                </div>
              )}
            </>
          )}

          {activeTab === 'assessment' && (
            <div className="space-y-4">
              {hasAssessment && (
                <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                  <h3 className="text-sm font-semibold text-slate-700 mb-2">
                    {tr ? 'Değerlendirme Sonuçları' : 'Assessment Results'}
                  </h3>
                  {result.call_status && <AssessmentBadge label={tr ? 'Arama Durumu' : 'Call Status'} value={result.call_status} />}
                  {result.call_outcome && <AssessmentBadge label={tr ? 'Arama Sonucu' : 'Call Outcome'} value={result.call_outcome} />}
                  {result.interview_type && <AssessmentBadge label={tr ? 'Mülakat Tipi' : 'Interview Type'} value={result.interview_type} />}
                  {result.language_ok && <AssessmentBadge label={tr ? 'Dil Yeterliliği' : 'Language'} value={result.language_ok} />}
                  {result.crm_comfort && <AssessmentBadge label={tr ? 'CRM Deneyimi' : 'CRM Experience'} value={result.crm_comfort} />}
                  {result.call_center_experience && <AssessmentBadge label={tr ? 'Çağrı Merkezi' : 'Call Center'} value={result.call_center_experience} />}
                  {result.call_direction_experience && <AssessmentBadge label={tr ? 'Arama Yönü' : 'Call Direction'} value={result.call_direction_experience} />}
                  {result.high_volume_ok && <AssessmentBadge label={tr ? 'Yoğun Tempo' : 'High Volume'} value={result.high_volume_ok} />}
                  {result.remote_environment_ok && <AssessmentBadge label={tr ? 'Uzaktan Çalışma' : 'Remote Work'} value={result.remote_environment_ok} />}
                </div>
              )}

              {hasStructuredData && (() => {
                const extraFields = Object.entries(result.interview_data).filter(
                  ([key, val]) => !skipKeysInStructured.has(key) && val !== null && val !== undefined && val !== ''
                );
                if (extraFields.length === 0) return null;
                return (
                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-slate-700 mb-3">
                      {tr ? 'Ek Veriler' : 'Additional Data'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {extraFields.map(([key, val]) => {
                        const displayKey = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                        let displayVal = val;
                        if (typeof val === 'boolean') displayVal = val ? (tr ? 'Evet' : 'Yes') : (tr ? 'Hayır' : 'No');
                        else if (typeof val === 'object') displayVal = JSON.stringify(val, null, 2);
                        else displayVal = String(val);
                        return (
                          <div key={key} className="flex items-start justify-between py-2 px-3 bg-slate-50 rounded-lg">
                            <span className="text-sm text-slate-500">{displayKey}</span>
                            <span className="text-sm font-medium text-slate-800 text-right max-w-[60%] break-words">{displayVal}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        <div className="flex-shrink-0 border-t border-slate-200 px-6 py-4 bg-slate-50 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
          >
            {tr ? 'Kapat' : 'Close'}
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onDownload(result)}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 transition-colors"
            >
              <Download className="w-4 h-4" />
              {tr ? 'İndir' : 'Download'}
            </button>
            {canDelete && onDelete && (
              <button
                onClick={() => { onDelete(result.id); onClose(); }}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-xl text-sm font-medium hover:bg-red-700 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                {tr ? 'Sil' : 'Delete'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
