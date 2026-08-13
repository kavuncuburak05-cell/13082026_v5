import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { Calculator, CheckCircle2, XCircle, RefreshCw, Eye, AlertTriangle, Info, X, Loader2, Play } from 'lucide-react';
import { mockCalculationRuns, mockAgentScorecards } from './mockData';
import type { CalculationRun } from './types';

const runStatusColors: Record<string, { bg: string; text: string }> = {
  completed: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
  failed: { bg: 'bg-red-100', text: 'text-red-700' },
  running: { bg: 'bg-blue-100', text: 'text-blue-700' },
  partial: { bg: 'bg-amber-100', text: 'text-amber-700' },
};

export default function CalculationRuns() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [selectedRun, setSelectedRun] = useState<string | null>(null);
  const [showNewCalcModal, setShowNewCalcModal] = useState(false);
  const [calcRunning, setCalcRunning] = useState(false);
  const [calcProgress, setCalcProgress] = useState(0);
  const [calcStep, setCalcStep] = useState('');
  const [calcComplete, setCalcComplete] = useState(false);
  const [calcPeriod, setCalcPeriod] = useState('may_2026');
  const [calcTeam, setCalcTeam] = useState('all');
  const [runs, setRuns] = useState<CalculationRun[]>(mockCalculationRuns);

  const startCalculation = () => {
    setCalcRunning(true);
    setCalcProgress(0);
    setCalcComplete(false);

    const steps = [
      { progress: 10, label: tr ? 'Veri kaynaklari kontrol ediliyor...' : 'Checking data sources...' },
      { progress: 25, label: tr ? 'KPI verileri yukleniyor...' : 'Loading KPI data...' },
      { progress: 40, label: tr ? 'Skala degerleri uygulanıyor...' : 'Applying scale values...' },
      { progress: 55, label: tr ? 'Agirlikli puanlar hesaplaniyor...' : 'Calculating weighted scores...' },
      { progress: 70, label: tr ? 'Devamsizlik carpanlari uygulanıyor...' : 'Applying attendance multipliers...' },
      { progress: 85, label: tr ? 'Prim tutarlari hesaplaniyor...' : 'Calculating premium amounts...' },
      { progress: 95, label: tr ? 'Sonuclar dogrulaniyor...' : 'Validating results...' },
      { progress: 100, label: tr ? 'Hesaplama tamamlandi!' : 'Calculation complete!' },
    ];

    let i = 0;
    const interval = setInterval(() => {
      if (i < steps.length) {
        setCalcProgress(steps[i].progress);
        setCalcStep(steps[i].label);
        i++;
      } else {
        clearInterval(interval);
        setCalcRunning(false);
        setCalcComplete(true);
        const newRun: CalculationRun = {
          id: `CR-${String(runs.length + 1).padStart(3, '0')}`,
          period: calcPeriod === 'may_2026' ? 'May 2026' : calcPeriod === 'june_2026' ? 'June 2026' : 'April 2026',
          triggeredBy: 'Current User',
          calculationDate: new Date().toISOString().replace('T', ' ').slice(0, 16),
          agentsCount: 5,
          successCount: 4,
          failedCount: 1,
          status: 'partial',
          version: 'v2.1',
        };
        setRuns([newRun, ...runs]);
      }
    }, 800);
  };

  const resetModal = () => {
    setShowNewCalcModal(false);
    setCalcRunning(false);
    setCalcProgress(0);
    setCalcStep('');
    setCalcComplete(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / Calculations</p>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Hesaplama Gecmisi' : 'Calculation Runs'}</h1>
        </div>
        <button onClick={() => setShowNewCalcModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-700 to-blue-900 text-white rounded-xl text-sm font-semibold hover:from-blue-800 hover:to-blue-950 transition-all shadow-lg">
          <Calculator className="w-4 h-4" />
          {tr ? 'Yeni Hesaplama Baslat' : 'Start New Calculation'}
        </button>
      </div>

      {/* Important Notice */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-blue-800 mb-1">{tr ? 'Onemli Bilgi' : 'Important Notice'}</p>
          <p className="text-xs text-blue-700 leading-relaxed">
            {tr
              ? 'Hesaplama Motoru deterministik hesaplamalar yapar. AI finansal sonuclari hesaplamaz; AI yalnizca dogrulanmis hesaplama ciktilarini aciklar.'
              : 'Calculation Engine performs deterministic calculations. AI does not calculate financial results; AI only explains validated calculation outputs.'}
          </p>
        </div>
      </div>

      {/* Runs Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Run ID</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Donem' : 'Period'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Tetikleyen' : 'Triggered By'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Tarih' : 'Date'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Agent' : 'Agents'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Basarili' : 'Success'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Basarisiz' : 'Failed'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Durum' : 'Status'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Version</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runs.map(run => {
                const st = runStatusColors[run.status];
                return (
                  <tr key={run.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-mono font-medium text-slate-800">{run.id}</td>
                    <td className="px-4 py-3 text-slate-700">{run.period}</td>
                    <td className="px-4 py-3 text-slate-600">{run.triggeredBy}</td>
                    <td className="px-4 py-3 text-slate-500">{run.calculationDate}</td>
                    <td className="px-4 py-3 text-center text-slate-700 font-medium">{run.agentsCount}</td>
                    <td className="px-4 py-3 text-center text-emerald-600 font-medium">{run.successCount}</td>
                    <td className="px-4 py-3 text-center text-red-600 font-medium">{run.failedCount}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.bg} ${st.text}`}>{run.status}</span>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-500 font-mono text-xs">{run.version}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => setSelectedRun(selectedRun === run.id ? null : run.id)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors">
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Panel */}
      {selectedRun && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800">{tr ? 'Hesaplama Detayi' : 'Calculation Detail'}: {selectedRun}</h3>
            <button onClick={() => setSelectedRun(null)} className="text-xs text-slate-400 hover:text-slate-600">Close</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">{tr ? 'Motor Sonucu' : 'Engine Result'}</h4>
                <div className="bg-slate-50 rounded-lg p-4 space-y-2 text-xs text-slate-700">
                  <p><span className="font-medium">Formula:</span> Sum(KPI_Score x Weight) = Final Score</p>
                  <p><span className="font-medium">Premium:</span> Base x Attendance_Multiplier - Penalty = Final</p>
                  <p><span className="font-medium">Version:</span> v2.1</p>
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">{tr ? 'Hata Kayitlari' : 'Error Logs'}</h4>
                <div className="bg-red-50 rounded-lg p-4 text-xs text-red-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <p>Agent "Emre Kaya": Missing attendance_multiplier data. Calculation skipped for this agent.</p>
                </div>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">{tr ? 'KPI Ozeti' : 'KPI Summary'}</h4>
              <div className="space-y-2">
                {['MESAI (15%)', 'MOLA (15%)', 'KALITE (10%)', 'TBO (45%)', 'SL (15%)'].map((kpi, i) => (
                  <div key={i} className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded-lg">
                    <span className="text-xs font-medium text-slate-700">{kpi}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  </div>
                ))}
              </div>
              <button className="mt-4 w-full py-2.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center justify-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" />{tr ? 'Yeniden Hesapla' : 'Re-run Calculation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Calculation Modal */}
      {showNewCalcModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-700 to-blue-900 flex items-center justify-center">
                  <Calculator className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{tr ? 'Yeni Hesaplama' : 'New Calculation'}</h3>
                  <p className="text-xs text-slate-500">{tr ? 'Performans & prim hesaplamasi baslat' : 'Start performance & premium calculation'}</p>
                </div>
              </div>
              <button onClick={resetModal} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {!calcRunning && !calcComplete && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Donem' : 'Period'}</label>
                      <select value={calcPeriod} onChange={e => setCalcPeriod(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
                        <option value="may_2026">May 2026</option>
                        <option value="june_2026">June 2026</option>
                        <option value="april_2026">April 2026</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Takim' : 'Team'}</label>
                      <select value={calcTeam} onChange={e => setCalcTeam(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
                        <option value="all">{tr ? 'Tum Takimlar' : 'All Teams'}</option>
                        <option value="operation">Operation</option>
                        <option value="sales">Sales</option>
                        <option value="outbound">Outbound</option>
                        <option value="customer_service">Customer Service</option>
                      </select>
                    </div>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                    <h4 className="text-xs font-bold text-slate-700">{tr ? 'Hesaplama Icerigi' : 'Calculation Scope'}</h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'Agent Sayisi' : 'Agents'}</span><span className="font-medium text-slate-800">5</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'KPI Sayisi' : 'KPIs'}</span><span className="font-medium text-slate-800">5</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'Skala Versiyonu' : 'Scale Version'}</span><span className="font-medium text-slate-800">v2.1</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'Veri Durumu' : 'Data Status'}</span><span className="font-medium text-amber-600">4/5 Ready</span></div>
                    </div>
                  </div>

                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-700">
                      {tr ? '1 agent icin eksik veri bulunmaktadir (Emre Kaya). Bu agent hesaplama disinda kalacaktir.' : '1 agent has missing data (Emre Kaya). This agent will be excluded from calculation.'}
                    </p>
                  </div>
                </>
              )}

              {calcRunning && (
                <div className="space-y-4">
                  <div className="flex items-center justify-center py-4">
                    <div className="relative">
                      <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-[10px] font-bold text-blue-700">{calcProgress}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div className="bg-gradient-to-r from-blue-600 to-cyan-500 h-2 rounded-full transition-all duration-500" style={{ width: `${calcProgress}%` }} />
                  </div>
                  <p className="text-sm text-center text-slate-600 font-medium">{calcStep}</p>
                  <div className="bg-slate-50 rounded-lg p-3 space-y-1.5">
                    {calcProgress >= 10 && <p className="text-xs text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3" />{tr ? 'Veri kaynaklari dogrulandi' : 'Data sources verified'}</p>}
                    {calcProgress >= 25 && <p className="text-xs text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3" />{tr ? 'KPI verileri yuklendi' : 'KPI data loaded'}</p>}
                    {calcProgress >= 40 && <p className="text-xs text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3" />{tr ? 'Skala degerleri uygulandi' : 'Scale values applied'}</p>}
                    {calcProgress >= 55 && <p className="text-xs text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3" />{tr ? 'Agirlikli puanlar hesaplandi' : 'Weighted scores calculated'}</p>}
                    {calcProgress >= 70 && <p className="text-xs text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3" />{tr ? 'Carpanlar uygulandi' : 'Multipliers applied'}</p>}
                    {calcProgress >= 85 && <p className="text-xs text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3" />{tr ? 'Primler hesaplandi' : 'Premiums calculated'}</p>}
                    {calcProgress >= 95 && <p className="text-xs text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3" />{tr ? 'Dogrulama tamamlandi' : 'Validation completed'}</p>}
                  </div>
                </div>
              )}

              {calcComplete && (
                <div className="space-y-4">
                  <div className="flex flex-col items-center py-4">
                    <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center mb-3">
                      <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                    </div>
                    <h4 className="text-lg font-bold text-slate-900">{tr ? 'Hesaplama Tamamlandi' : 'Calculation Complete'}</h4>
                    <p className="text-sm text-slate-500 mt-1">{tr ? '4 agent basariyla hesaplandi, 1 agent eksik veri nedeniyle atlanmistir' : '4 agents calculated successfully, 1 agent skipped due to missing data'}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-xl font-bold text-emerald-600">4</p>
                      <p className="text-[10px] text-slate-500">{tr ? 'Basarili' : 'Success'}</p>
                    </div>
                    <div>
                      <p className="text-xl font-bold text-red-600">1</p>
                      <p className="text-[10px] text-slate-500">{tr ? 'Basarisiz' : 'Failed'}</p>
                    </div>
                    <div>
                      <p className="text-xl font-bold text-blue-700">535 TL</p>
                      <p className="text-[10px] text-slate-500">{tr ? 'Toplam Prim' : 'Total Premium'}</p>
                    </div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-700 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <p>{tr ? 'Emre Kaya: Devamsizlik verisi eksik. Hesaplama yapilamamistir.' : 'Emre Kaya: Missing attendance data. Calculation could not be completed.'}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={resetModal} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">
                {calcComplete ? (tr ? 'Kapat' : 'Close') : (tr ? 'Iptal' : 'Cancel')}
              </button>
              {!calcRunning && !calcComplete && (
                <button onClick={startCalculation} className="px-5 py-2.5 text-sm font-semibold bg-gradient-to-r from-blue-700 to-blue-900 text-white rounded-lg hover:from-blue-800 hover:to-blue-950 flex items-center gap-2 shadow-lg transition-all">
                  <Play className="w-4 h-4" />{tr ? 'Hesaplamayi Baslat' : 'Start Calculation'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
