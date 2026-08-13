import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { CheckCircle2, XCircle, AlertTriangle, Info, Brain, Play, Wrench, ArrowRight, Users, FileWarning, Copy } from 'lucide-react';
import { mockValidationIssues, mockAgentScorecards } from './mockData';

const severityConfig: Record<string, { bg: string; text: string; icon: typeof AlertTriangle }> = {
  critical: { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle },
  warning: { bg: 'bg-amber-100', text: 'text-amber-700', icon: AlertTriangle },
  info: { bg: 'bg-blue-100', text: 'text-blue-700', icon: Info },
};

export default function Validation() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);

  const matched = mockAgentScorecards.filter(a => a.dataQuality === 'complete').length;
  const unmatched = mockAgentScorecards.filter(a => a.dataQuality === 'partial' || a.dataQuality === 'missing').length;
  const missing = mockValidationIssues.filter(i => i.issueType === 'Missing Data').length;
  const duplicates = mockValidationIssues.filter(i => i.issueType === 'Duplicate Record').length;
  const invalid = mockValidationIssues.filter(i => i.issueType === 'Out of Range' || i.issueType === 'Format Error').length;
  const ready = matched;

  const summaryCards = [
    { label: tr ? 'Eslesen Agent' : 'Matched Agents', value: matched, color: 'text-emerald-600', bg: 'bg-emerald-50', icon: CheckCircle2 },
    { label: tr ? 'Eslesmeyen Agent' : 'Unmatched Agents', value: unmatched, color: 'text-red-600', bg: 'bg-red-50', icon: XCircle },
    { label: tr ? 'Eksik KPI' : 'Missing KPI Values', value: missing, color: 'text-amber-600', bg: 'bg-amber-50', icon: FileWarning },
    { label: tr ? 'Tekrar Kayit' : 'Duplicate Records', value: duplicates, color: 'text-orange-600', bg: 'bg-orange-50', icon: Copy },
    { label: tr ? 'Gecersiz Deger' : 'Invalid Scale Values', value: invalid, color: 'text-red-600', bg: 'bg-red-50', icon: AlertTriangle },
    { label: tr ? 'Hesaplamaya Hazir' : 'Ready for Calculation', value: ready, color: 'text-blue-600', bg: 'bg-blue-50', icon: ArrowRight },
  ];

  const toggleIssue = (id: string) => {
    setSelectedIssues(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / Validation</p>
        <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Veri Dogrulama & Kalite' : 'Validation & Data Quality'}</h1>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {summaryCards.map((card, i) => (
          <div key={i} className={`rounded-xl border border-slate-200 p-4 ${card.bg}`}>
            <card.icon className={`w-5 h-5 ${card.color} mb-2`} />
            <p className="text-xs text-slate-500">{card.label}</p>
            <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Issues Table */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">{tr ? 'Dogrulama Sorunlari' : 'Validation Issues'}</h3>
            <div className="flex gap-2">
              <button className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5">
                <Play className="w-3 h-3" />{tr ? 'Dogrulamayi Calistir' : 'Run Validation'}
              </button>
              <button disabled={selectedIssues.length === 0} className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-40 flex items-center gap-1.5">
                <Wrench className="w-3 h-3" />{tr ? 'Secilenleri Duzelt' : 'Fix Selected'}
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-3 py-2.5 text-left w-8"></th>
                  <th className="px-3 py-2.5 text-left font-semibold text-slate-600">Type</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-slate-600">Agent</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-slate-600">Source</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-slate-600">Field</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-slate-600">Value</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-slate-600">Fix</th>
                  <th className="px-3 py-2.5 text-center font-semibold text-slate-600">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mockValidationIssues.map(issue => {
                  const sev = severityConfig[issue.severity];
                  const SevIcon = sev.icon;
                  return (
                    <tr key={issue.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIssues.includes(issue.id)}
                          onChange={() => toggleIssue(issue.id)}
                          className="rounded border-slate-300"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 font-medium">{issue.issueType}</td>
                      <td className="px-3 py-2.5 text-slate-800 font-medium">{issue.agentName}</td>
                      <td className="px-3 py-2.5 text-slate-500">{issue.source}</td>
                      <td className="px-3 py-2.5 text-slate-600 font-mono">{issue.field}</td>
                      <td className="px-3 py-2.5 text-slate-600">{issue.currentValue}</td>
                      <td className="px-3 py-2.5 text-emerald-700 font-medium">{issue.suggestedFix}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${sev.bg} ${sev.text} font-semibold`}>
                          <SevIcon className="w-3 h-3" />{issue.severity}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* AI Data Analyst Panel */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">AI Data Analyst</h3>
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">AI Coach</p>
            </div>
          </div>
          <div className="p-5 space-y-4">
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <p className="text-xs text-slate-700 leading-relaxed">
                {tr
                  ? '3 agent icin tum KPI verileri eksiksizdir. 1 agent icin calisma gun carpani eksiktir (Emre Kaya). 1 agent icin TBO degeri skala disinda gorunuyor (Zeynep Koc). Toplam 5 dogrulama sorunu tespit edilmistir. 2 tanesi kritik seviyededir.'
                  : '3 agents have complete KPI data. 1 agent is missing attendance multiplier data (Emre Kaya). 1 agent has TBO value appearing out of scale range (Zeynep Koc). Total 5 validation issues detected. 2 are critical severity.'}
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-700">{tr ? 'Oneriler' : 'Recommendations'}</h4>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />{tr ? 'Emre Kaya icin HR sisteminden devamsizlik verisi alinmali' : 'Retrieve attendance data from HR system for Emre Kaya'}</li>
                <li className="flex items-start gap-2"><AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />{tr ? 'Zeynep Koc TBO degerini QA ekibiyle dogrulayin' : 'Verify Zeynep Koc TBO value with QA team'}</li>
                <li className="flex items-start gap-2"><Info className="w-3.5 h-3.5 text-blue-500 mt-0.5 flex-shrink-0" />{tr ? 'Tekrar kayitlar temizlendikten sonra hesaplama baslatilabilir' : 'Calculation can proceed after duplicate records are cleaned'}</li>
              </ul>
            </div>
            <button className="w-full py-2.5 text-xs font-semibold rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 text-white hover:from-blue-700 hover:to-cyan-700 transition-all flex items-center justify-center gap-1.5">
              <ArrowRight className="w-3.5 h-3.5" />{tr ? 'Hesaplamaya Devam Et' : 'Continue to Calculation'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
