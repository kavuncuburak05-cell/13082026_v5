import { useEffect, useState } from 'react';
import { supabase, CareerPortal, Candidate, ScraperLog } from '../lib/supabase';
import { Activity, Users, Database, TrendingUp, Bot, Clock, CheckCircle, XCircle } from 'lucide-react';

interface Stats {
  totalCandidates: number;
  activePortals: number;
  activeRobots: number;
  todayScraped: number;
}

export function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    totalCandidates: 0,
    activePortals: 0,
    activeRobots: 0,
    todayScraped: 0,
  });
  const [portals, setPortals] = useState<CareerPortal[]>([]);
  const [recentCandidates, setRecentCandidates] = useState<Candidate[]>([]);
  const [recentLogs, setRecentLogs] = useState<ScraperLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  async function fetchDashboardData() {
    try {
      const [portalsRes, candidatesRes, logsRes] = await Promise.all([
        supabase.from('career_portals').select('*').order('total_candidates', { ascending: false }),
        supabase.from('candidates').select('*').order('scraped_at', { ascending: false }).limit(5),
        supabase.from('scraper_logs').select('*').order('started_at', { ascending: false }).limit(10),
      ]);

      if (portalsRes.data) setPortals(portalsRes.data);
      if (candidatesRes.data) setRecentCandidates(candidatesRes.data);
      if (logsRes.data) setRecentLogs(logsRes.data);

      const totalCandidates = portalsRes.data?.reduce((sum, p) => sum + p.total_candidates, 0) || 0;
      const activePortals = portalsRes.data?.filter(p => p.status === 'active').length || 0;
      const activeRobots = logsRes.data?.filter(l => l.status === 'running').length || 0;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayScraped = candidatesRes.data?.filter(c => new Date(c.scraped_at) >= today).length || 0;

      setStats({ totalCandidates, activePortals, activeRobots, todayScraped });
      setLoading(false);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-3 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Users className="w-6 h-6" />}
          title="Total Candidates"
          value={stats.totalCandidates.toLocaleString()}
          gradient="from-sky-500 to-cyan-400"
        />
        <StatCard
          icon={<Database className="w-6 h-6" />}
          title="Active Portals"
          value={stats.activePortals}
          gradient="from-emerald-500 to-teal-400"
        />
        <StatCard
          icon={<Bot className="w-6 h-6" />}
          title="Active Robots"
          value={stats.activeRobots}
          gradient="from-amber-500 to-orange-400"
        />
        <StatCard
          icon={<TrendingUp className="w-6 h-6" />}
          title="Scraped Today"
          value={stats.todayScraped}
          gradient="from-rose-500 to-pink-400"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-soft">
          <h3 className="text-base font-bold text-slate-900 mb-5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center">
              <Database className="w-4 h-4 text-sky-600" />
            </div>
            <span>Data Sources</span>
          </h3>
          <div className="space-y-3">
            {portals.map((portal) => (
              <div key={portal.id} className="flex items-center justify-between p-3.5 bg-slate-50/80 rounded-xl hover:bg-slate-50 transition-colors">
                <div className="flex items-center space-x-3">
                  <div className={`w-2.5 h-2.5 rounded-full ${
                    portal.status === 'active' ? 'bg-emerald-500' :
                    portal.status === 'paused' ? 'bg-amber-500' : 'bg-red-500'
                  }`} />
                  <div>
                    <div className="font-semibold text-sm text-slate-900">{portal.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Last active: {portal.last_scraped_at ? new Date(portal.last_scraped_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never'}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold text-slate-900">{portal.total_candidates}</div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider">candidates</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-soft">
          <h3 className="text-base font-bold text-slate-900 mb-5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
              <Activity className="w-4 h-4 text-emerald-600" />
            </div>
            <span>Robot Activity</span>
          </h3>
          <div className="space-y-2 max-h-[400px] overflow-y-auto custom-scrollbar">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex items-start space-x-3 p-3 bg-slate-50/80 rounded-xl">
                <div className="mt-0.5">
                  {log.status === 'running' && <Clock className="w-4 h-4 text-sky-500 animate-pulse" />}
                  {log.status === 'completed' && <CheckCircle className="w-4 h-4 text-emerald-500" />}
                  {log.status === 'failed' && <XCircle className="w-4 h-4 text-red-500" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-slate-900">{log.robot_name}</div>
                  <div className="text-[11px] text-slate-500">
                    {log.candidates_found} candidates - {log.pages_scraped} pages
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {new Date(log.started_at).toLocaleString('tr-TR')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-soft">
        <h3 className="text-base font-bold text-slate-900 mb-5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-50 flex items-center justify-center">
            <Users className="w-4 h-4 text-rose-600" />
          </div>
          <span>Recent Candidates</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Name</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Job Title</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Location</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Experience</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Skills</th>
              </tr>
            </thead>
            <tbody>
              {recentCandidates.map((candidate) => (
                <tr key={candidate.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-sm text-slate-900">{candidate.full_name}</div>
                    <div className="text-[11px] text-slate-500">{candidate.email}</div>
                  </td>
                  <td className="py-3.5 px-4 text-sm text-slate-600">{candidate.job_title || '-'}</td>
                  <td className="py-3.5 px-4 text-sm text-slate-600">{candidate.location || '-'}</td>
                  <td className="py-3.5 px-4 text-sm text-slate-600">{candidate.experience_years} years</td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap gap-1">
                      {candidate.skills.slice(0, 3).map((skill, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-sky-50 text-sky-700 text-[11px] rounded-md font-medium">
                          {skill}
                        </span>
                      ))}
                      {candidate.skills.length > 3 && (
                        <span className="px-2 py-0.5 bg-slate-50 text-slate-500 text-[11px] rounded-md font-medium">
                          +{candidate.skills.length - 3}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  gradient: string;
}

function StatCard({ icon, title, value, gradient }: StatCardProps) {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-soft hover:shadow-soft-lg transition-all duration-300">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-xs font-medium text-slate-500 mb-1.5 uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-extrabold text-slate-900 tracking-tight">{value}</p>
        </div>
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-sm`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
