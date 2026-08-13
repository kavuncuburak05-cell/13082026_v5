import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { BarChart3, Users, DollarSign, Clock, AlertTriangle, TrendingDown, CheckCircle2, Eye, Brain } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend, PieChart, Pie, Cell, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { mockAgentScorecards, mockTrendData, mockPremiumByTeam } from './mockData';

const statusColors: Record<string, { bg: string; text: string; label: string }> = {
  approved: { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Approved' },
  waiting_approval: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Waiting Approval' },
  data_issue: { bg: 'bg-red-100', text: 'text-red-700', label: 'Data Issue' },
  draft: { bg: 'bg-slate-100', text: 'text-slate-600', label: 'Draft' },
  rejected: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Rejected' },
};

const CHART_COLORS = ['#0f4c81', '#10b981', '#f59e0b', '#ef4444', '#6366f1'];

export default function PerformanceOverview() {
  const { language } = useLanguage();
  const tr = language === 'tr';

  const [periodFilter, setPeriodFilter] = useState('may_2026');
  const [teamFilter, setTeamFilter] = useState('all');

  const agents = mockAgentScorecards;
  const totalAgents = agents.length;
  const avgScore = (agents.reduce((s, a) => s + a.finalScore, 0) / totalAgents).toFixed(2);
  const totalPremium = agents.reduce((s, a) => s + a.finalPremium, 0);
  const waitingApproval = agents.filter(a => a.status === 'waiting_approval').length;
  const dataIssues = agents.filter(a => a.status === 'data_issue').length;
  const lowPerformance = agents.filter(a => a.finalScore < 2.5).length;
  const approvedCards = agents.filter(a => a.status === 'approved').length;

  const approvalDonut = [
    { name: 'Approved', value: approvedCards },
    { name: 'Waiting', value: waitingApproval },
    { name: 'Rejected', value: agents.filter(a => a.status === 'rejected').length },
    { name: 'Data Issue', value: dataIssues },
  ];

  const kpiRadar = agents[0]?.kpiScores.map(k => ({
    kpi: k.code,
    score: agents.reduce((s, a) => s + (a.kpiScores.find(x => x.code === k.code)?.scaleScore || 0), 0) / totalAgents,
  })) || [];

  const summaryCards = [
    { label: tr ? 'Toplam Agent' : 'Total Agents', value: totalAgents, icon: Users, color: 'from-slate-700 to-slate-900' },
    { label: tr ? 'Ort. Performans' : 'Avg. Performance', value: avgScore, icon: BarChart3, color: 'from-blue-600 to-blue-800' },
    { label: tr ? 'Toplam Prim' : 'Total Premium', value: `${totalPremium} TL`, icon: DollarSign, color: 'from-emerald-600 to-emerald-800' },
    { label: tr ? 'Onay Bekleyen' : 'Waiting Approval', value: waitingApproval, icon: Clock, color: 'from-amber-500 to-amber-700' },
    { label: tr ? 'Veri Sorunu' : 'Data Issues', value: dataIssues, icon: AlertTriangle, color: 'from-red-500 to-red-700' },
    { label: tr ? 'Dusuk Performans' : 'Low Performance', value: lowPerformance, icon: TrendingDown, color: 'from-orange-500 to-orange-700' },
    { label: tr ? 'Onaylanan' : 'Approved Cards', value: approvedCards, icon: CheckCircle2, color: 'from-teal-600 to-teal-800' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive</p>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Performans Genel Gorunum' : 'Performance Overview'}</h1>
        </div>
        <div className="flex items-center gap-3">
          <select value={periodFilter} onChange={e => setPeriodFilter(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
            <option value="may_2026">May 2026</option>
            <option value="june_2026">June 2026</option>
            <option value="april_2026">April 2026</option>
          </select>
          <select value={teamFilter} onChange={e => setTeamFilter(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
            <option value="all">{tr ? 'Tum Takimlar' : 'All Teams'}</option>
            <option value="operation">Operation</option>
            <option value="sales">Sales</option>
            <option value="outbound">Outbound</option>
            <option value="customer_service">Customer Service</option>
          </select>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        {summaryCards.map((card, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow">
            <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${card.color} flex items-center justify-center mb-3`}>
              <card.icon className="w-4 h-4 text-white" />
            </div>
            <p className="text-xs text-slate-500 mb-1">{card.label}</p>
            <p className="text-lg font-bold text-slate-900">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Performance Trend */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-4">{tr ? 'Takim Performans Trendi' : 'Team Performance Trend'}</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={mockTrendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="operation" stroke="#0f4c81" strokeWidth={2} name="Operation" />
              <Line type="monotone" dataKey="sales" stroke="#10b981" strokeWidth={2} name="Sales" />
              <Line type="monotone" dataKey="outbound" stroke="#f59e0b" strokeWidth={2} name="Outbound" />
              <Line type="monotone" dataKey="customerService" stroke="#ef4444" strokeWidth={2} name="Customer Service" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* KPI Distribution Radar */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-4">{tr ? 'KPI Dagilimi' : 'KPI Distribution'}</h3>
          <ResponsiveContainer width="100%" height={240}>
            <RadarChart data={kpiRadar}>
              <PolarGrid />
              <PolarAngleAxis dataKey="kpi" tick={{ fontSize: 11 }} />
              <PolarRadiusAxis domain={[0, 5]} tick={{ fontSize: 10 }} />
              <Radar name="Average" dataKey="score" stroke="#0f4c81" fill="#0f4c81" fillOpacity={0.2} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Premium by Team */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-4">{tr ? 'Takima Gore Prim Dagilimi' : 'Premium by Team'}</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={mockPremiumByTeam}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="team" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="total" fill="#0f4c81" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Approval Donut */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-4">{tr ? 'Onay Durumu' : 'Approval Status'}</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={approvalDonut} cx="50%" cy="50%" innerRadius={55} outerRadius={90} dataKey="value" nameKey="name" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                {approvalDonut.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Agent Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">{tr ? 'Agent Performans Ozeti' : 'Agent Performance Summary'}</h3>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Brain className="w-3.5 h-3.5" />
            AI Risk Flag
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Agent</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Team</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Score</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Quality</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">TBO</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">SL</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Multiplier</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">Base</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">Final</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Status</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Risk</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {agents.map(a => {
                const quality = a.kpiScores.find(k => k.code === 'KALITE');
                const tbo = a.kpiScores.find(k => k.code === 'TBO');
                const sl = a.kpiScores.find(k => k.code === 'SL');
                const st = statusColors[a.status];
                return (
                  <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-800">{a.agent.name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.agent.team}</td>
                    <td className="px-4 py-3 text-center font-bold text-slate-800">{a.finalScore.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{quality?.rawValue}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{tbo?.rawValue}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{sl?.rawValue}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{a.attendanceMultiplier.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{a.basePremium}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-800">{a.finalPremium}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.bg} ${st.text}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {a.aiRiskFlag && <AlertTriangle className="w-4 h-4 text-red-500 mx-auto" />}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors">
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
    </div>
  );
}
