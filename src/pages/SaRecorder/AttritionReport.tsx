import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  AlertTriangle, Users, TrendingDown, TrendingUp, Shield, Search,
  Filter, ChevronDown, ChevronUp, Clock, BarChart3, User, FileText,
  Activity, Target, Eye, ArrowRight, X, Calendar, CheckCircle,
  XCircle, AlertCircle, Briefcase, MapPin, Loader2, Download, Monitor,
  PlayCircle, Video
} from 'lucide-react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, LineChart, Line, CartesianGrid, Legend } from 'recharts';

interface AIAnalysis {
  id: string;
  recording_id: string;
  analysis_type: string;
  status: string;
  summary: string | null;
  emotion_analysis: Array<{ criteria: string; score: number; maxScore: number; percentage: number; notes?: string }> | null;
  risk_score: number | null;
  risk_indicators: Array<{ key: string; value: string }> | Record<string, string> | null;
  recommendations: string[] | null;
  sentiment_overall: string | null;
  keywords: string[] | null;
  created_at: string;
}

interface Recording {
  id: string;
  title: string;
  description: string | null;
  user_id: string;
  duration_seconds: number;
  status: string;
  created_at: string;
  completed_at: string | null;
  user_email?: string;
  user_full_name?: string;
}

interface Assignment {
  id: string;
  employee_name: string;
  employee_department: string;
  risk_level: string;
  status: string;
  recording_id: string | null;
  due_date: string | null;
  notes: string | null;
}

interface Outcome {
  id: string;
  employee_name: string;
  employee_department: string;
  outcome: string;
  risk_level: string;
  satisfaction_score: number | null;
  interview_date: string;
  outcome_date: string | null;
  retention_days: number | null;
  recording_id: string | null;
  assignment_id: string | null;
}

interface ActionItem {
  id: string;
  employee_name: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  category: string;
  due_date: string | null;
  completed_at: string | null;
  recording_id: string | null;
}

interface RiskProfile {
  id: string;
  employee_name: string;
  email: string;
  department: string;
  position: string;
  risk_level: string;
  risk_factors: string[];
  satisfaction_history: Array<{ date: string; score: number }>;
  interview_count: number;
  last_interview_date: string | null;
  last_outcome: string | null;
  is_active: boolean;
}

interface EmployeeReport {
  name: string;
  department: string;
  position?: string;
  email?: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskScore: number;
  riskFactors: string[];
  satisfactionScore: number | null;
  interviewCount: number;
  lastInterviewDate: string | null;
  lastOutcome: string | null;
  aiScores: Array<{ criteria: string; score: number; maxScore: number; percentage: number }>;
  aiSummary: string | null;
  aiRecommendations: string[];
  sentiment: string | null;
  keywords: string[];
  actions: ActionItem[];
  retentionDays: number | null;
  recordings: Recording[];
  satisfactionHistory: Array<{ date: string; score: number }>;
}

const RISK_CONFIG = {
  critical: { color: '#ef4444', bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', badge: 'bg-red-100 text-red-800', label: 'Kritik', icon: AlertTriangle },
  high: { color: '#f97316', bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', badge: 'bg-orange-100 text-orange-800', label: 'Yüksek', icon: TrendingDown },
  medium: { color: '#eab308', bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700', badge: 'bg-yellow-100 text-yellow-800', label: 'Orta', icon: Activity },
  low: { color: '#22c55e', bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', badge: 'bg-green-100 text-green-800', label: 'Düşük', icon: Shield },
};

const CATEGORY_LABELS: Record<string, string> = {
  salary: 'Maaş', role_change: 'Rol Değişikliği', training: 'Eğitim',
  environment: 'Çalışma Ortamı', management: 'Yönetim', benefits: 'Yan Haklar', other: 'Diğer',
};

const SENTIMENT_LABELS: Record<string, { label: string; color: string }> = {
  positive: { label: 'Pozitif', color: 'text-green-600' },
  neutral: { label: 'Nötr', color: 'text-slate-600' },
  negative: { label: 'Negatif', color: 'text-red-600' },
  mixed: { label: 'Karışık', color: 'text-yellow-600' },
};

export default function AttritionReport() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [analyses, setAnalyses] = useState<AIAnalysis[]>([]);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [actionItems, setActionItems] = useState<ActionItem[]>([]);
  const [riskProfiles, setRiskProfiles] = useState<RiskProfile[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeReport | null>(null);
  const [sortBy, setSortBy] = useState<'risk' | 'name' | 'date' | 'score'>('risk');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    if (userProfile?.tenant_id) fetchAll();
  }, [userProfile?.tenant_id]);

  const fetchAll = async () => {
    setLoading(true);
    const tid = userProfile!.tenant_id;
    const [rAn, rRec, rAsg, rOut, rAct, rProf] = await Promise.all([
      supabase.from('recording_ai_analyses').select('*').eq('tenant_id', tid).eq('status', 'completed'),
      supabase.from('screen_recordings').select('*').eq('tenant_id', tid).eq('status', 'completed'),
      supabase.from('recording_assignments').select('*').eq('tenant_id', tid),
      supabase.from('interview_outcomes').select('*').eq('tenant_id', tid),
      supabase.from('interview_action_items').select('*').eq('tenant_id', tid),
      supabase.from('employee_risk_profiles').select('*').eq('tenant_id', tid).eq('is_active', true),
    ]);
    setAnalyses(rAn.data || []);
    setRecordings(rRec.data || []);
    setAssignments(rAsg.data || []);
    setOutcomes(rOut.data || []);
    setActionItems(rAct.data || []);
    setRiskProfiles(rProf.data || []);
    setLoading(false);
  };

  const employeeReports = useMemo<EmployeeReport[]>(() => {
    const map = new Map<string, EmployeeReport>();

    const getOrCreate = (name: string, dept: string): EmployeeReport => {
      const key = `${name.toLowerCase().trim()}::${dept.toLowerCase().trim()}`;
      if (!map.has(key)) {
        map.set(key, {
          name: name.trim(), department: dept.trim(), riskLevel: 'low', riskScore: 0,
          riskFactors: [], satisfactionScore: null, interviewCount: 0, lastInterviewDate: null,
          lastOutcome: null, aiScores: [], aiSummary: null, aiRecommendations: [], sentiment: null,
          keywords: [], actions: [], retentionDays: null, recordings: [], satisfactionHistory: [],
        });
      }
      return map.get(key)!;
    };

    for (const p of riskProfiles) {
      const emp = getOrCreate(p.employee_name, p.department);
      emp.position = p.position;
      emp.email = p.email;
      emp.riskLevel = p.risk_level as EmployeeReport['riskLevel'];
      emp.riskFactors = p.risk_factors || [];
      emp.interviewCount = p.interview_count;
      emp.lastInterviewDate = p.last_interview_date;
      emp.lastOutcome = p.last_outcome;
      emp.satisfactionHistory = p.satisfaction_history || [];
      if (emp.satisfactionHistory.length > 0) {
        emp.satisfactionScore = emp.satisfactionHistory[emp.satisfactionHistory.length - 1].score;
      }
    }

    for (const a of assignments) {
      if (!a.employee_name) continue;
      const emp = getOrCreate(a.employee_name, a.employee_department || 'Bilinmiyor');
      if (['high', 'critical'].includes(a.risk_level) && ['low', 'medium'].includes(emp.riskLevel)) {
        emp.riskLevel = a.risk_level as EmployeeReport['riskLevel'];
      }
      if (a.recording_id) {
        const rec = recordings.find(r => r.id === a.recording_id);
        if (rec && !emp.recordings.find(r2 => r2.id === rec.id)) emp.recordings.push(rec);
      }
    }

    for (const o of outcomes) {
      if (!o.employee_name) continue;
      const emp = getOrCreate(o.employee_name, o.employee_department || 'Bilinmiyor');
      emp.lastOutcome = o.outcome;
      emp.retentionDays = o.retention_days;
      if (o.satisfaction_score) emp.satisfactionScore = o.satisfaction_score;
      if (o.risk_level && riskPriority(o.risk_level) > riskPriority(emp.riskLevel)) {
        emp.riskLevel = o.risk_level as EmployeeReport['riskLevel'];
      }
      if (o.recording_id) {
        const rec = recordings.find(r => r.id === o.recording_id);
        if (rec && !emp.recordings.find(r2 => r2.id === rec.id)) emp.recordings.push(rec);
      }
    }

    for (const act of actionItems) {
      if (!act.employee_name) continue;
      const name = act.employee_name.trim();
      for (const [, emp] of map) {
        if (emp.name.toLowerCase() === name.toLowerCase()) {
          emp.actions.push(act);
        }
      }
    }

    const recordingAnalysisMap = new Map<string, AIAnalysis>();
    for (const an of analyses) {
      recordingAnalysisMap.set(an.recording_id, an);
    }

    for (const [, emp] of map) {
      for (const rec of emp.recordings) {
        const an = recordingAnalysisMap.get(rec.id);
        if (!an) continue;
        if (an.emotion_analysis && Array.isArray(an.emotion_analysis)) {
          emp.aiScores = an.emotion_analysis;
        }
        if (an.summary) emp.aiSummary = an.summary;
        if (an.recommendations && Array.isArray(an.recommendations)) {
          emp.aiRecommendations = [...emp.aiRecommendations, ...an.recommendations];
        }
        if (an.sentiment_overall) emp.sentiment = an.sentiment_overall;
        if (an.keywords && Array.isArray(an.keywords)) {
          emp.keywords = [...new Set([...emp.keywords, ...an.keywords])];
        }
        if (an.risk_score != null) emp.riskScore = Math.max(emp.riskScore, an.risk_score);
      }

      if (emp.riskScore === 0) {
        emp.riskScore = emp.riskLevel === 'critical' ? 85 : emp.riskLevel === 'high' ? 65 : emp.riskLevel === 'medium' ? 40 : 15;
      }
    }

    return Array.from(map.values());
  }, [riskProfiles, assignments, outcomes, actionItems, analyses, recordings]);

  const filteredEmployees = useMemo(() => {
    let list = employeeReports;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      list = list.filter(e => e.name.toLowerCase().includes(s) || e.department.toLowerCase().includes(s) || (e.email && e.email.toLowerCase().includes(s)));
    }
    if (riskFilter !== 'all') list = list.filter(e => e.riskLevel === riskFilter);
    if (departmentFilter !== 'all') list = list.filter(e => e.department === departmentFilter);

    const riskOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'risk') cmp = riskOrder[a.riskLevel] - riskOrder[b.riskLevel];
      else if (sortBy === 'name') cmp = a.name.localeCompare(b.name, 'tr');
      else if (sortBy === 'score') cmp = a.riskScore - b.riskScore;
      else if (sortBy === 'date') cmp = (a.lastInterviewDate || '').localeCompare(b.lastInterviewDate || '');
      return sortDir === 'desc' ? -cmp : cmp;
    });
    return list;
  }, [employeeReports, searchTerm, riskFilter, departmentFilter, sortBy, sortDir]);

  const departments = useMemo(() => [...new Set(employeeReports.map(e => e.department))].sort((a, b) => a.localeCompare(b, 'tr')), [employeeReports]);

  const stats = useMemo(() => {
    const total = employeeReports.length;
    const critical = employeeReports.filter(e => e.riskLevel === 'critical').length;
    const high = employeeReports.filter(e => e.riskLevel === 'high').length;
    const medium = employeeReports.filter(e => e.riskLevel === 'medium').length;
    const low = employeeReports.filter(e => e.riskLevel === 'low').length;
    const avgSat = employeeReports.filter(e => e.satisfactionScore != null).reduce((s, e) => s + e.satisfactionScore!, 0) / (employeeReports.filter(e => e.satisfactionScore != null).length || 1);
    const leftCount = employeeReports.filter(e => e.lastOutcome === 'left').length;
    const pendingActions = actionItems.filter(a => a.status === 'pending' || a.status === 'in_progress').length;
    return { total, critical, high, medium, low, avgSat: Math.round(avgSat * 10) / 10, leftCount, pendingActions };
  }, [employeeReports, actionItems]);

  const riskDistribution = useMemo(() => [
    { name: 'Kritik', value: stats.critical, color: '#ef4444' },
    { name: 'Yüksek', value: stats.high, color: '#f97316' },
    { name: 'Orta', value: stats.medium, color: '#eab308' },
    { name: 'Düşük', value: stats.low, color: '#22c55e' },
  ].filter(d => d.value > 0), [stats]);

  const departmentRisk = useMemo(() => {
    const deptMap = new Map<string, { dept: string; critical: number; high: number; medium: number; low: number; total: number }>();
    for (const e of employeeReports) {
      if (!deptMap.has(e.department)) deptMap.set(e.department, { dept: e.department, critical: 0, high: 0, medium: 0, low: 0, total: 0 });
      const d = deptMap.get(e.department)!;
      d[e.riskLevel]++;
      d.total++;
    }
    return Array.from(deptMap.values()).sort((a, b) => (b.critical + b.high) - (a.critical + a.high));
  }, [employeeReports]);

  const toggleSort = (key: typeof sortBy) => {
    if (sortBy === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(key); setSortDir('desc'); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shadow-lg shadow-red-500/20">
              <TrendingDown className="w-5 h-5 text-white" />
            </div>
            Ayrılma Riski Raporu
          </h1>
          <p className="text-sm text-slate-500 mt-1">Personel ayrılma risklerini analiz edin, aksiyonları takip edin</p>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors shadow-sm print:hidden"
        >
          <Download className="w-4 h-4" />
          Raporu Yazdır
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPICard icon={Users} label="Toplam Personel" value={stats.total} color="blue" />
        <KPICard icon={AlertTriangle} label="Kritik + Yüksek Risk" value={stats.critical + stats.high} color="red" subtitle={`${stats.total > 0 ? Math.round(((stats.critical + stats.high) / stats.total) * 100) : 0}% oran`} />
        <KPICard icon={XCircle} label="Ayrılan Personel" value={stats.leftCount} color="orange" />
        <KPICard icon={Target} label="Bekleyen Aksiyonlar" value={stats.pendingActions} color="yellow" />
      </div>

      {/* Charts Row */}
      {employeeReports.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Risk Distribution Pie */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-slate-400" />
              Risk Dağılımı
            </h3>
            <div className="flex items-center justify-center gap-8">
              <ResponsiveContainer width={180} height={180}>
                <PieChart>
                  <Pie data={riskDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" stroke="none">
                    {riskDistribution.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`${v} kişi`, '']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2">
                {riskDistribution.map(d => (
                  <div key={d.name} className="flex items-center gap-2 text-sm">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="text-slate-600">{d.name}</span>
                    <span className="font-semibold text-slate-800 ml-auto">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Department Risk Chart */}
          {departmentRisk.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-slate-400" />
                Departman Bazlı Risk
              </h3>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={departmentRisk} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="dept" type="category" width={90} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="critical" name="Kritik" stackId="a" fill="#ef4444" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="high" name="Yüksek" stackId="a" fill="#f97316" />
                  <Bar dataKey="medium" name="Orta" stackId="a" fill="#eab308" />
                  <Bar dataKey="low" name="Düşük" stackId="a" fill="#22c55e" radius={[0, 4, 4, 0]} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* Filters & Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3 print:hidden">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="İsim, departman veya e-posta ile ara..."
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <select
            value={riskFilter}
            onChange={e => setRiskFilter(e.target.value)}
            className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="all">Tüm Riskler</option>
            <option value="critical">Kritik</option>
            <option value="high">Yüksek</option>
            <option value="medium">Orta</option>
            <option value="low">Düşük</option>
          </select>
          <select
            value={departmentFilter}
            onChange={e => setDepartmentFilter(e.target.value)}
            className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="all">Tüm Departmanlar</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        {filteredEmployees.length === 0 ? (
          <div className="text-center py-16">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">Henüz rapor verisi bulunamadı</p>
            <p className="text-sm text-slate-400 mt-1">Risk profilleri oluşturun veya görüşme kayıtlarını analiz edin</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50/80">
                  <SortHeader label="Personel" sortKey="name" currentSort={sortBy} sortDir={sortDir} onSort={toggleSort} />
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Departman</th>
                  <SortHeader label="Risk Seviyesi" sortKey="risk" currentSort={sortBy} sortDir={sortDir} onSort={toggleSort} />
                  <SortHeader label="Risk Skoru" sortKey="score" currentSort={sortBy} sortDir={sortDir} onSort={toggleSort} />
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Duygu Durumu</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Son Sonuç</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Aksiyonlar</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wider print:hidden">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((emp, i) => {
                  const rc = RISK_CONFIG[emp.riskLevel];
                  const pendingActs = emp.actions.filter(a => a.status !== 'completed' && a.status !== 'cancelled').length;
                  const completedActs = emp.actions.filter(a => a.status === 'completed').length;
                  return (
                    <tr key={i} className={`hover:bg-slate-50/50 transition-colors ${emp.riskLevel === 'critical' ? 'bg-red-50/30' : ''}`}>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold ${rc.badge}`}>
                            {emp.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-800">{emp.name}</p>
                            {emp.email && <p className="text-xs text-slate-400">{emp.email}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-sm text-slate-600">{emp.department}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${rc.badge}`}>
                          <rc.icon className="w-3 h-3" />
                          {rc.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full transition-all" style={{ width: `${emp.riskScore}%`, backgroundColor: rc.color }} />
                          </div>
                          <span className="text-xs font-semibold text-slate-700">{emp.riskScore}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {emp.sentiment ? (
                          <span className={`text-xs font-medium ${SENTIMENT_LABELS[emp.sentiment]?.color || 'text-slate-500'}`}>
                            {SENTIMENT_LABELS[emp.sentiment]?.label || emp.sentiment}
                          </span>
                        ) : <span className="text-xs text-slate-300">-</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        <OutcomeBadge outcome={emp.lastOutcome} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          {pendingActs > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                              <Clock className="w-3 h-3" /> {pendingActs}
                            </span>
                          )}
                          {completedActs > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                              <CheckCircle className="w-3 h-3" /> {completedActs}
                            </span>
                          )}
                          {emp.actions.length === 0 && <span className="text-xs text-slate-300">-</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center print:hidden">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setSelectedEmployee(emp)}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Detay"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {emp.recordings.length > 0 && (
                            <button
                              onClick={() => navigate(`/sarecorder/library?recording=${emp.recordings[0].id}`)}
                              className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                              title="Videoyu Görüntüle"
                            >
                              <PlayCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-400 print:hidden">
          Toplam {filteredEmployees.length} personel listeleniyor
        </div>
      </div>

      {/* Aggregate Action Items Summary */}
      {actionItems.length > 0 && (
        <ActionsSummary actionItems={actionItems} />
      )}

      {/* Employee Detail Modal */}
      {selectedEmployee && (
        <EmployeeDetailModal employee={selectedEmployee} onClose={() => setSelectedEmployee(null)} />
      )}
    </div>
  );
}

function KPICard({ icon: Icon, label, value, color, subtitle }: { icon: any; label: string; value: number; color: string; subtitle?: string }) {
  const colors: Record<string, string> = {
    blue: 'from-blue-500 to-blue-600',
    red: 'from-red-500 to-orange-500',
    orange: 'from-orange-500 to-amber-500',
    yellow: 'from-yellow-500 to-amber-500',
    green: 'from-green-500 to-emerald-500',
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${colors[color]} flex items-center justify-center shadow-lg`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <span className="text-3xl font-bold text-slate-800">{value}</span>
      </div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
    </div>
  );
}

function SortHeader({ label, sortKey, currentSort, sortDir, onSort }: { label: string; sortKey: string; currentSort: string; sortDir: string; onSort: (k: any) => void }) {
  return (
    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-700 select-none" onClick={() => onSort(sortKey)}>
      <div className="flex items-center gap-1">
        {label}
        {currentSort === sortKey && (sortDir === 'desc' ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />)}
      </div>
    </th>
  );
}

function OutcomeBadge({ outcome }: { outcome: string | null }) {
  if (!outcome) return <span className="text-xs text-slate-300">-</span>;
  const map: Record<string, { label: string; cls: string }> = {
    stayed: { label: 'Kaldı', cls: 'bg-green-100 text-green-700' },
    left: { label: 'Ayrıldı', cls: 'bg-red-100 text-red-700' },
    pending: { label: 'Bekliyor', cls: 'bg-yellow-100 text-yellow-700' },
    probation: { label: 'Deneme', cls: 'bg-blue-100 text-blue-700' },
  };
  const m = map[outcome] || { label: outcome, cls: 'bg-slate-100 text-slate-700' };
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${m.cls}`}>{m.label}</span>;
}

function ActionsSummary({ actionItems }: { actionItems: ActionItem[] }) {
  const byCategory = useMemo(() => {
    const catMap = new Map<string, { total: number; pending: number; completed: number }>();
    for (const a of actionItems) {
      const cat = a.category || 'other';
      if (!catMap.has(cat)) catMap.set(cat, { total: 0, pending: 0, completed: 0 });
      const c = catMap.get(cat)!;
      c.total++;
      if (a.status === 'completed') c.completed++;
      else if (a.status !== 'cancelled') c.pending++;
    }
    return Array.from(catMap.entries()).sort((a, b) => b[1].pending - a[1].pending);
  }, [actionItems]);

  const byPriority = useMemo(() => {
    const counts = { urgent: 0, high: 0, medium: 0, low: 0 };
    for (const a of actionItems) {
      if (a.status !== 'completed' && a.status !== 'cancelled') {
        const p = a.priority as keyof typeof counts;
        if (p in counts) counts[p]++;
      }
    }
    return counts;
  }, [actionItems]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-700 mb-5 flex items-center gap-2">
        <Target className="w-4 h-4 text-slate-400" />
        Kümüle Aksiyon Özeti
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-3 uppercase tracking-wider">Kategoriye Göre</p>
          <div className="space-y-2.5">
            {byCategory.map(([cat, counts]) => (
              <div key={cat} className="flex items-center justify-between">
                <span className="text-sm text-slate-600">{CATEGORY_LABELS[cat] || cat}</span>
                <div className="flex items-center gap-3">
                  {counts.pending > 0 && <span className="text-xs font-medium text-amber-600">{counts.pending} bekleyen</span>}
                  {counts.completed > 0 && <span className="text-xs font-medium text-green-600">{counts.completed} tamamlanan</span>}
                  <div className="w-24 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full" style={{ width: `${counts.total > 0 ? (counts.completed / counts.total) * 100 : 0}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 mb-3 uppercase tracking-wider">Önceliğe Göre Bekleyenler</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { key: 'urgent', label: 'Acil', cls: 'bg-red-50 border-red-200 text-red-700' },
              { key: 'high', label: 'Yüksek', cls: 'bg-orange-50 border-orange-200 text-orange-700' },
              { key: 'medium', label: 'Orta', cls: 'bg-yellow-50 border-yellow-200 text-yellow-700' },
              { key: 'low', label: 'Düşük', cls: 'bg-green-50 border-green-200 text-green-700' },
            ].map(p => (
              <div key={p.key} className={`rounded-xl border p-3 text-center ${p.cls}`}>
                <p className="text-2xl font-bold">{byPriority[p.key as keyof typeof byPriority]}</p>
                <p className="text-xs font-medium mt-0.5">{p.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function EmployeeDetailModal({ employee: emp, onClose }: { employee: EmployeeReport; onClose: () => void }) {
  const navigate = useNavigate();
  const rc = RISK_CONFIG[emp.riskLevel];

  const radarData = emp.aiScores.length > 0 ? emp.aiScores.map(s => ({
    subject: s.criteria.length > 14 ? s.criteria.slice(0, 14) + '…' : s.criteria,
    score: s.percentage,
    fullMark: 100,
  })) : [];

  const satData = emp.satisfactionHistory.map(h => ({ date: h.date.slice(0, 7), score: h.score }));

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-start justify-center overflow-y-auto p-4 pt-8 pb-8">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className={`${rc.bg} ${rc.border} border-b rounded-t-2xl px-6 py-5`}>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold ${rc.badge} shadow-lg`}>
                {emp.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">{emp.name}</h2>
                <div className="flex items-center gap-3 mt-1 text-sm text-slate-600">
                  {emp.position && <span className="flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> {emp.position}</span>}
                  <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {emp.department}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className={`flex items-center gap-2 px-4 py-2 rounded-xl ${rc.badge} text-sm font-bold shadow-sm`}>
                <rc.icon className="w-4 h-4" />
                {rc.label} Risk - Skor: {emp.riskScore}/100
              </div>
              <button onClick={onClose} className="p-2 hover:bg-white/60 rounded-xl transition-colors">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {/* Quick Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MiniStat label="Görüşme Sayısı" value={emp.interviewCount || emp.recordings.length} icon={FileText} />
            <MiniStat label="Memnuniyet" value={emp.satisfactionScore ?? '-'} suffix="/10" icon={Activity} />
            <MiniStat label="Son Sonuç" value={emp.lastOutcome ? (emp.lastOutcome === 'stayed' ? 'Kaldı' : emp.lastOutcome === 'left' ? 'Ayrıldı' : emp.lastOutcome === 'pending' ? 'Bekliyor' : 'Deneme') : '-'} icon={Target} />
            <MiniStat label="Kayıt Sayısı" value={emp.recordings.length} icon={Monitor} />
          </div>

          {/* Risk Factors */}
          {emp.riskFactors.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-orange-500" />
                Risk Faktörleri
              </h4>
              <div className="flex flex-wrap gap-2">
                {emp.riskFactors.map((f, i) => (
                  <span key={i} className="px-3 py-1.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-medium">{f}</span>
                ))}
              </div>
            </div>
          )}

          {/* AI Summary */}
          {emp.aiSummary && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <h4 className="text-sm font-semibold text-blue-800 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                AI Analiz Özeti
              </h4>
              <p className="text-sm text-blue-700 leading-relaxed">{emp.aiSummary}</p>
              {emp.sentiment && (
                <p className="mt-2 text-xs">
                  Genel duygu durumu: <span className={`font-semibold ${SENTIMENT_LABELS[emp.sentiment]?.color || ''}`}>{SENTIMENT_LABELS[emp.sentiment]?.label || emp.sentiment}</span>
                </p>
              )}
            </div>
          )}

          {/* Charts Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Radar */}
            {radarData.length >= 3 && (
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Kriter Bazlı Performans</h4>
                <ResponsiveContainer width="100%" height={220}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: '#64748b' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                    <Radar name="Skor" dataKey="score" stroke={rc.color} fill={rc.color} fillOpacity={0.2} strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Satisfaction History */}
            {satData.length > 1 && (
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Memnuniyet Trendi</h4>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={satData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="score" stroke={rc.color} strokeWidth={2} dot={{ fill: rc.color, r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* AI Criteria Scores */}
          {emp.aiScores.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-700 mb-3">Detaylı Kriter Skorları</h4>
              <div className="space-y-2">
                {emp.aiScores.map((s, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-xs text-slate-600 w-36 truncate">{s.criteria}</span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${s.percentage}%`,
                          backgroundColor: s.percentage >= 80 ? '#22c55e' : s.percentage >= 60 ? '#eab308' : s.percentage >= 40 ? '#f97316' : '#ef4444',
                        }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-700 w-12 text-right">{Math.round(s.percentage)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {emp.aiRecommendations.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-green-500" />
                AI Önerileri
              </h4>
              <ul className="space-y-2">
                {emp.aiRecommendations.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                    <ArrowRight className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Items for this Employee */}
          {emp.actions.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Target className="w-4 h-4 text-amber-500" />
                Aksiyonlar ({emp.actions.length})
              </h4>
              <div className="space-y-2">
                {emp.actions.map(a => {
                  const statusMap: Record<string, { label: string; cls: string }> = {
                    pending: { label: 'Bekliyor', cls: 'bg-yellow-100 text-yellow-700' },
                    in_progress: { label: 'Devam Ediyor', cls: 'bg-blue-100 text-blue-700' },
                    completed: { label: 'Tamamlandı', cls: 'bg-green-100 text-green-700' },
                    cancelled: { label: 'İptal', cls: 'bg-slate-100 text-slate-500' },
                  };
                  const prioMap: Record<string, string> = {
                    urgent: 'border-l-red-500', high: 'border-l-orange-500', medium: 'border-l-yellow-500', low: 'border-l-green-500',
                  };
                  const st = statusMap[a.status] || { label: a.status, cls: 'bg-slate-100 text-slate-600' };
                  return (
                    <div key={a.id} className={`border border-slate-200 border-l-4 ${prioMap[a.priority] || 'border-l-slate-300'} rounded-xl p-3 flex items-center justify-between`}>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-700">{a.title}</p>
                        {a.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{a.description}</p>}
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="text-xs text-slate-400">{CATEGORY_LABELS[a.category] || a.category}</span>
                          {a.due_date && (
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(a.due_date).toLocaleDateString('tr-TR')}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${st.cls}`}>{st.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Keywords */}
          {emp.keywords.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-slate-500 mb-2">Anahtar Kelimeler</h4>
              <div className="flex flex-wrap gap-1.5">
                {emp.keywords.slice(0, 20).map((k, i) => (
                  <span key={i} className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs">{k}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/50 rounded-b-2xl flex items-center justify-between print:hidden">
          {emp.recordings.length > 0 ? (
            <button
              onClick={() => { onClose(); navigate(`/sarecorder/library?recording=${emp.recordings[0].id}`); }}
              className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-sm"
            >
              <Video className="w-4 h-4" />
              Videoyu Görüntüle
            </button>
          ) : <div />}
          <button onClick={onClose} className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, suffix, icon: Icon }: { label: string; value: string | number; suffix?: string; icon: any }) {
  return (
    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-xs text-slate-500">{label}</span>
      </div>
      <p className="text-lg font-bold text-slate-800">{value}{suffix}</p>
    </div>
  );
}

function riskPriority(level: string): number {
  return { critical: 4, high: 3, medium: 2, low: 1 }[level] || 0;
}