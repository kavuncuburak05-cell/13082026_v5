import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { User, TrendingUp, TrendingDown, Minus, ArrowLeft, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend } from 'recharts';
import { mockAgentScorecards, mockTrendData } from './mockData';
import type { AgentScorecard } from './types';

const statusColors: Record<string, { bg: string; text: string; label: string }> = {
  approved: { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Approved' },
  waiting_approval: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Waiting Approval' },
  data_issue: { bg: 'bg-red-100', text: 'text-red-700', label: 'Data Issue' },
  draft: { bg: 'bg-slate-100', text: 'text-slate-600', label: 'Draft' },
  rejected: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Rejected' },
};

const kpiStatusColors: Record<string, string> = {
  excellent: 'bg-emerald-100 text-emerald-700',
  good: 'bg-blue-100 text-blue-700',
  average: 'bg-amber-100 text-amber-700',
  below: 'bg-orange-100 text-orange-700',
  critical: 'bg-red-100 text-red-700',
};

export default function AgentScorecards() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [selectedAgent, setSelectedAgent] = useState<AgentScorecard | null>(null);

  if (selectedAgent) {
    const sc = selectedAgent;
    const st = statusColors[sc.status];
    const contributionData = sc.kpiScores.map(k => ({ name: k.code, weighted: k.weightedScore, weight: k.weight * 100 }));
    const teamAvg = mockAgentScorecards.filter(a => a.agent.team === sc.agent.team).reduce((s, a) => s + a.finalScore, 0) / mockAgentScorecards.filter(a => a.agent.team === sc.agent.team).length;

    return (
      <div className="space-y-6">
        <button onClick={() => setSelectedAgent(null)} className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-800 transition-colors">
          <ArrowLeft className="w-4 h-4" />{tr ? 'Listeye Don' : 'Back to List'}
        </button>

        {/* Agent Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center">
                <User className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">{sc.agent.name}</h2>
                <p className="text-sm text-slate-500">{sc.agent.team} &middot; {tr ? 'Lider' : 'Leader'}: {sc.agent.leader}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-3xl font-bold text-slate-900">{sc.finalScore.toFixed(2)}</p>
                <p className="text-xs text-slate-500">{sc.performanceBand}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${st.bg} ${st.text}`}>{st.label}</span>
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {sc.kpiScores.map(k => (
            <div key={k.code} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">{k.code}</span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${kpiStatusColors[k.status]}`}>{k.status}</span>
              </div>
              <p className="text-xs text-slate-600 mb-1">{k.name}</p>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs"><span className="text-slate-400">Raw</span><span className="font-bold text-slate-800">{k.rawValue}</span></div>
                <div className="flex justify-between text-xs"><span className="text-slate-400">Scale</span><span className="font-medium text-slate-700">{k.scaleScore}</span></div>
                <div className="flex justify-between text-xs"><span className="text-slate-400">Weight</span><span className="text-slate-600">{(k.weight * 100).toFixed(0)}%</span></div>
                <div className="flex justify-between text-xs"><span className="text-slate-400">Weighted</span><span className="font-bold text-blue-700">{k.weightedScore.toFixed(3)}</span></div>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-100 flex items-center gap-1">
                {k.trend === 'up' && <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />}
                {k.trend === 'down' && <TrendingDown className="w-3.5 h-3.5 text-red-500" />}
                {k.trend === 'stable' && <Minus className="w-3.5 h-3.5 text-slate-400" />}
                <span className="text-[10px] text-slate-400">{k.trend}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-4">{tr ? 'KPI Katki Oranlari' : 'KPI Contribution'}</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={contributionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="weighted" fill="#0f4c81" radius={[4, 4, 0, 0]} name="Weighted Score" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-4">{tr ? 'Puan vs Takim Ortalamasi' : 'Score vs Team Average'}</h3>
            <div className="flex items-center justify-center h-[200px]">
              <div className="text-center space-y-3">
                <div className="flex items-center gap-8">
                  <div>
                    <p className="text-3xl font-bold text-blue-700">{sc.finalScore.toFixed(2)}</p>
                    <p className="text-xs text-slate-500">{tr ? 'Agent Puani' : 'Agent Score'}</p>
                  </div>
                  <div className="text-slate-300 text-2xl">vs</div>
                  <div>
                    <p className="text-3xl font-bold text-slate-500">{teamAvg.toFixed(2)}</p>
                    <p className="text-xs text-slate-500">{tr ? 'Takim Ort.' : 'Team Avg.'}</p>
                  </div>
                </div>
                <p className={`text-sm font-semibold ${sc.finalScore >= teamAvg ? 'text-emerald-600' : 'text-red-600'}`}>
                  {sc.finalScore >= teamAvg ? (tr ? 'Ortalamanin Uzerinde' : 'Above Average') : (tr ? 'Ortalamanin Altinda' : 'Below Average')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Premium Calculation Detail */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-4">{tr ? 'Prim Hesaplama Detayi' : 'Premium Calculation Detail'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Base Premium</p>
              <p className="text-xl font-bold text-slate-800">{sc.basePremium} TL</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Attendance Multiplier</p>
              <p className="text-xl font-bold text-slate-800">{sc.attendanceMultiplier.toFixed(2)}</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Penalty</p>
              <p className="text-xl font-bold text-red-600">-{sc.penaltyAmount} TL</p>
            </div>
            <div className="bg-gradient-to-br from-blue-700 to-blue-900 rounded-xl p-4">
              <p className="text-xs text-blue-200 mb-1">Final Premium</p>
              <p className="text-xl font-bold text-white">{sc.finalPremium} TL</p>
            </div>
          </div>
          <div className="mt-4 bg-slate-50 rounded-lg p-3 text-xs text-slate-600 font-mono">
            {sc.basePremium} x {sc.attendanceMultiplier.toFixed(2)} - {sc.penaltyAmount} = {sc.finalPremium} TL
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / Scorecards</p>
        <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Agent Performans Karneleri' : 'Agent Scorecards'}</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {mockAgentScorecards.map(sc => {
          const st = statusColors[sc.status];
          return (
            <div key={sc.id} onClick={() => setSelectedAgent(sc)} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all cursor-pointer group">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center">
                    <User className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800 group-hover:text-blue-700 transition-colors">{sc.agent.name}</p>
                    <p className="text-xs text-slate-500">{sc.agent.team}</p>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.bg} ${st.text}`}>{st.label}</span>
              </div>
              <div className="grid grid-cols-3 gap-3 mb-3">
                <div className="text-center">
                  <p className="text-lg font-bold text-slate-800">{sc.finalScore.toFixed(2)}</p>
                  <p className="text-[10px] text-slate-400">Score</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-slate-800">{sc.finalPremium}</p>
                  <p className="text-[10px] text-slate-400">Premium</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-slate-800">{sc.attendanceMultiplier.toFixed(2)}</p>
                  <p className="text-[10px] text-slate-400">Multiplier</p>
                </div>
              </div>
              <div className="flex gap-1">
                {sc.kpiScores.map(k => (
                  <div key={k.code} className="flex-1 h-1.5 rounded-full" style={{ backgroundColor: k.status === 'excellent' ? '#10b981' : k.status === 'good' ? '#3b82f6' : k.status === 'average' ? '#f59e0b' : k.status === 'below' ? '#f97316' : '#ef4444' }} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
