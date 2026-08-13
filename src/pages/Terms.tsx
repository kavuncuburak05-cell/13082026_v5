import { FileText, Shield, Users, CreditCard, Database, Brain, Lock, XCircle, AlertTriangle, Scale, Mail, BookOpen } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { translations } from '../translations';

const sectionIcons = [
  FileText, BookOpen, Shield, Users, CreditCard, Database, Brain, Lock, XCircle, AlertTriangle, Scale, Mail
];

export function Terms() {
  const { language } = useLanguage();
  const t = translations[language];

  const sectionKeys = [
    'company', 'acceptance', 'services', 'account', 'usage',
    'subscription', 'data', 'ai', 'privacy', 'termination',
    'liability', 'changes', 'law', 'contact'
  ] as const;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 right-0 w-[600px] h-[600px] bg-emerald-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/4 w-[500px] h-[500px] bg-teal-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-400 rounded-2xl shadow-lg shadow-emerald-500/20 mb-6">
            <FileText className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            {t.terms.title}
          </h1>
          <p className="text-slate-400 text-lg">
            {t.terms.lastUpdated}: 28 {language === 'tr' ? 'Ekim' : 'October'} 2025
          </p>
        </div>

        <div className="space-y-6">
          {sectionKeys.map((key, index) => {
            const section = (t.terms.sections as Record<string, { title: string; content: string }>)[key];
            if (!section) return null;

            const Icon = sectionIcons[index % sectionIcons.length];
            const isCompany = key === 'company';

            return (
              <div
                key={key}
                className={`group rounded-2xl border transition-all duration-300 hover:border-emerald-500/30 ${
                  isCompany
                    ? 'bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border-emerald-500/20 p-8'
                    : 'bg-slate-800/50 backdrop-blur-sm border-slate-700/50 p-6 sm:p-8'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${
                    isCompany ? 'bg-emerald-500/20' : 'bg-slate-700/50 group-hover:bg-emerald-500/10'
                  } transition-colors`}>
                    <Icon className={`w-5 h-5 ${isCompany ? 'text-emerald-400' : 'text-slate-400 group-hover:text-emerald-400'} transition-colors`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-semibold text-white mb-3">
                      {section.title}
                    </h2>
                    <p className="text-slate-300 leading-relaxed text-[15px]">
                      {section.content}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-12 pt-8 border-t border-slate-700/50">
          <div className="flex flex-col items-center gap-6">
            <img
              src="/iyzico_ile_ode_horizontal_white.png"
              alt="iyzico ile Ode"
              className="h-10 object-contain opacity-60 hover:opacity-100 transition-opacity"
            />
            <img
              src="/logo_band_white@2x.png"
              alt="iyzico payment methods"
              className="h-6 object-contain opacity-40 hover:opacity-70 transition-opacity"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
