import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { DollarSign, Download, FileText, Lock, Users, AlertTriangle, X, CheckCircle2, Send, Loader2, FileSpreadsheet } from 'lucide-react';
import { mockAgentScorecards } from './mockData';

const statusColors: Record<string, { bg: string; text: string; label: string }> = {
  approved: { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Approved' },
  waiting_approval: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Waiting' },
  data_issue: { bg: 'bg-red-100', text: 'text-red-700', label: 'Data Issue' },
  draft: { bg: 'bg-slate-100', text: 'text-slate-600', label: 'Draft' },
  rejected: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Rejected' },
};

export default function PremiumResults() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [periodLocked, setPeriodLocked] = useState(false);
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [showLockModal, setShowLockModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState<'excel' | 'pdf' | null>(null);
  const [payrollSending, setPayrollSending] = useState(false);
  const [payrollSent, setPayrollSent] = useState(false);
  const [exportProgress, setExportProgress] = useState(false);
  const [exportDone, setExportDone] = useState(false);

  const agents = mockAgentScorecards;
  const totalBase = agents.reduce((s, a) => s + a.basePremium, 0);
  const totalFinal = agents.reduce((s, a) => s + a.finalPremium, 0);
  const totalPenalty = agents.reduce((s, a) => s + a.penaltyAmount, 0);
  const avgMultiplier = (agents.reduce((s, a) => s + a.attendanceMultiplier, 0) / agents.length).toFixed(2);
  const zeroPremium = agents.filter(a => a.finalPremium === 0).length;
  const approvedCount = agents.filter(a => a.status === 'approved').length;

  const summaryCards = [
    { label: tr ? 'Toplam Baz Prim' : 'Total Base Premium', value: `${totalBase} TL`, icon: DollarSign, color: 'from-slate-700 to-slate-900' },
    { label: tr ? 'Toplam Nihai Prim' : 'Total Final Premium', value: `${totalFinal} TL`, icon: DollarSign, color: 'from-emerald-600 to-emerald-800' },
    { label: tr ? 'Toplam Ceza' : 'Total Penalty', value: `${totalPenalty} TL`, icon: AlertTriangle, color: 'from-red-500 to-red-700' },
    { label: tr ? 'Ort. Carpan' : 'Avg. Multiplier', value: avgMultiplier, icon: Users, color: 'from-blue-600 to-blue-800' },
    { label: tr ? 'Sifir Prim' : 'Zero Premium', value: zeroPremium, icon: AlertTriangle, color: 'from-amber-500 to-amber-700' },
    { label: tr ? 'Onaylanan' : 'Approved', value: approvedCount, icon: FileText, color: 'from-teal-600 to-teal-800' },
  ];

  const handleSendPayroll = () => {
    setPayrollSending(true);
    setTimeout(() => {
      setPayrollSending(false);
      setPayrollSent(true);
    }, 2500);
  };

  const handleExport = () => {
    setExportProgress(true);
    setTimeout(() => {
      setExportProgress(false);
      setExportDone(true);
    }, 1500);
  };

  const handleLockPeriod = () => {
    setPeriodLocked(true);
    setShowLockModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / Premium Results</p>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Prim Sonuclari' : 'Incentive & Premium Results'}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setShowExportModal('excel'); setExportDone(false); setExportProgress(false); }} className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors">
            <Download className="w-3.5 h-3.5" />Excel
          </button>
          <button onClick={() => { setShowExportModal('pdf'); setExportDone(false); setExportProgress(false); }} className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors">
            <FileText className="w-3.5 h-3.5" />PDF
          </button>
          <button onClick={() => { setShowPayrollModal(true); setPayrollSent(false); setPayrollSending(false); }} className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors">
            <Send className="w-3.5 h-3.5" />{tr ? 'Bordro Gonder' : 'Send to Payroll'}
          </button>
          {!periodLocked ? (
            <button onClick={() => setShowLockModal(true)} className="flex items-center gap-1.5 px-3 py-2 bg-amber-100 text-amber-700 rounded-lg text-xs font-semibold hover:bg-amber-200 transition-colors">
              <Lock className="w-3.5 h-3.5" />{tr ? 'Donemi Kilitle' : 'Lock Period'}
            </button>
          ) : (
            <span className="flex items-center gap-1.5 px-3 py-2 bg-red-100 text-red-700 rounded-lg text-xs font-semibold">
              <Lock className="w-3.5 h-3.5" />{tr ? 'Donem Kilitli' : 'Period Locked'}
            </span>
          )}
        </div>
      </div>

      {periodLocked && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <Lock className="w-5 h-5 text-red-600" />
          <p className="text-sm text-red-700 font-medium">{tr ? 'Bu donem kilitlenmistir. Degisiklik yapilamaz.' : 'This period is locked. No changes can be made.'}</p>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {summaryCards.map((card, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${card.color} flex items-center justify-center mb-3`}>
              <card.icon className="w-4 h-4 text-white" />
            </div>
            <p className="text-xs text-slate-500 mb-1">{card.label}</p>
            <p className="text-lg font-bold text-slate-900">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Results Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Agent</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Team</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Score</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Band</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">Base</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Multiplier</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">Penalty</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">Final</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Status</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {agents.map(a => {
                const st = statusColors[a.status];
                return (
                  <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-800">{a.agent.name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.agent.team}</td>
                    <td className="px-4 py-3 text-center font-bold text-slate-800">{a.finalScore.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center text-xs font-medium text-slate-600">{a.performanceBand}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{a.basePremium} TL</td>
                    <td className="px-4 py-3 text-center text-slate-600">{a.attendanceMultiplier.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right text-red-600">{a.penaltyAmount > 0 ? `-${a.penaltyAmount} TL` : '-'}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">{a.finalPremium} TL</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.bg} ${st.text}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${a.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {a.status === 'approved' ? 'Ready' : 'Pending'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Send to Payroll Modal */}
      {showPayrollModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Bordro Gonderimi' : 'Send to Payroll'}</h3>
              <button onClick={() => setShowPayrollModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6">
              {!payrollSending && !payrollSent && (
                <div className="space-y-4">
                  <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                    <h4 className="text-xs font-bold text-slate-700 uppercase">{tr ? 'Gonderi Ozeti' : 'Submission Summary'}</h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'Donem' : 'Period'}</span><span className="font-medium text-slate-800">May 2026</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'Onaylanan Agentler' : 'Approved Agents'}</span><span className="font-medium text-slate-800">{approvedCount}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'Toplam Prim' : 'Total Premium'}</span><span className="font-bold text-emerald-700">{agents.filter(a => a.status === 'approved').reduce((s, a) => s + a.finalPremium, 0)} TL</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'Bekleyen' : 'Pending'}</span><span className="font-medium text-amber-600">{agents.filter(a => a.status !== 'approved').length} agent</span></div>
                    </div>
                  </div>
                  {agents.filter(a => a.status !== 'approved').length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-700">{tr ? 'Yalnizca onaylanan agentlerin prim bilgileri gonderilecektir.' : 'Only approved agents premium data will be sent to payroll.'}</p>
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Bordro Sistemi' : 'Payroll System'}</label>
                    <select className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm">
                      <option>SAP HR</option>
                      <option>Logo IK</option>
                      <option>Custom API</option>
                    </select>
                  </div>
                </div>
              )}

              {payrollSending && (
                <div className="flex flex-col items-center py-8">
                  <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
                  <p className="text-sm font-medium text-slate-700">{tr ? 'Bordro sistemine gonderiliyor...' : 'Sending to payroll system...'}</p>
                  <p className="text-xs text-slate-400 mt-1">{tr ? 'Lutfen bekleyiniz' : 'Please wait'}</p>
                </div>
              )}

              {payrollSent && (
                <div className="flex flex-col items-center py-8">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-900">{tr ? 'Basariyla Gonderildi' : 'Successfully Sent'}</h4>
                  <p className="text-sm text-slate-500 mt-1 text-center">{tr ? `${approvedCount} agent icin prim verileri bordro sistemine iletildi.` : `Premium data for ${approvedCount} agents has been sent to payroll.`}</p>
                  <div className="mt-4 bg-slate-50 rounded-lg p-3 text-xs text-slate-600 w-full text-center">
                    Transaction ID: PAY-2026-05-001
                  </div>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowPayrollModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">
                {payrollSent ? (tr ? 'Kapat' : 'Close') : (tr ? 'Iptal' : 'Cancel')}
              </button>
              {!payrollSending && !payrollSent && (
                <button onClick={handleSendPayroll} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors">
                  <Send className="w-4 h-4" />{tr ? 'Gonder' : 'Send'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{showExportModal === 'excel' ? 'Excel Export' : 'PDF Export'}</h3>
              <button onClick={() => setShowExportModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6">
              {!exportProgress && !exportDone && (
                <div className="space-y-4">
                  <div className="flex justify-center">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-100 to-emerald-200 flex items-center justify-center">
                      {showExportModal === 'excel' ? <FileSpreadsheet className="w-8 h-8 text-emerald-700" /> : <FileText className="w-8 h-8 text-red-600" />}
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-sm text-slate-700">
                      {tr ? `${agents.length} agent icin prim raporu ${showExportModal === 'excel' ? 'Excel' : 'PDF'} formatinda indirilecek.` : `Premium report for ${agents.length} agents will be downloaded as ${showExportModal === 'excel' ? 'Excel' : 'PDF'}.`}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">{tr ? 'Donem: May 2026' : 'Period: May 2026'}</p>
                  </div>
                </div>
              )}
              {exportProgress && (
                <div className="flex flex-col items-center py-6">
                  <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-3" />
                  <p className="text-sm text-slate-600">{tr ? 'Dosya hazirlaniyor...' : 'Preparing file...'}</p>
                </div>
              )}
              {exportDone && (
                <div className="flex flex-col items-center py-6">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mb-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  </div>
                  <p className="text-sm font-medium text-slate-800">{tr ? 'Dosya hazir!' : 'File ready!'}</p>
                  <p className="text-xs text-slate-500 mt-1">premium_results_may_2026.{showExportModal === 'excel' ? 'xlsx' : 'pdf'}</p>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowExportModal(null)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">
                {exportDone ? (tr ? 'Kapat' : 'Close') : (tr ? 'Iptal' : 'Cancel')}
              </button>
              {!exportProgress && !exportDone && (
                <button onClick={handleExport} className="px-5 py-2.5 text-sm font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 flex items-center gap-2 transition-colors">
                  <Download className="w-4 h-4" />{tr ? 'Indir' : 'Download'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lock Period Modal */}
      {showLockModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Donemi Kilitle' : 'Lock Period'}</h3>
              <button onClick={() => setShowLockModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex justify-center">
                <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center">
                  <Lock className="w-7 h-7 text-amber-700" />
                </div>
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-slate-800">{tr ? 'Emin misiniz?' : 'Are you sure?'}</p>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  {tr
                    ? 'May 2026 donemini kilitlemek uzeresiniz. Kilitlendikten sonra bu donemde hesaplama, onay veya duzeltme islemi yapilamaz.'
                    : 'You are about to lock the May 2026 period. Once locked, no calculations, approvals, or corrections can be made for this period.'}
                </p>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>{tr ? 'Bu islem geri alinamaz.' : 'This action cannot be undone.'}</p>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowLockModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleLockPeriod} className="px-5 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2 transition-colors">
                <Lock className="w-4 h-4" />{tr ? 'Donemi Kilitle' : 'Lock Period'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
