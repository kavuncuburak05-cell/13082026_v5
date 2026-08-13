import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';

interface SkillCount {
  skill: string;
  count: number;
}

interface PortalStats {
  name: string;
  count: number;
  percentage: number;
}

export function Charts() {
  const [topSkills, setTopSkills] = useState<SkillCount[]>([]);
  const [portalStats, setPortalStats] = useState<PortalStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchChartData();
  }, []);

  async function fetchChartData() {
    try {
      const { data: candidates } = await supabase.from('candidates').select('skills, portal_id');
      const { data: portals } = await supabase.from('career_portals').select('id, name');

      if (candidates && portals) {
        const skillMap = new Map<string, number>();
        candidates.forEach(candidate => {
          candidate.skills?.forEach((skill: string) => {
            skillMap.set(skill, (skillMap.get(skill) || 0) + 1);
          });
        });

        const sortedSkills = Array.from(skillMap.entries())
          .map(([skill, count]) => ({ skill, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 8);

        setTopSkills(sortedSkills);

        const portalMap = new Map<string, number>();
        candidates.forEach(candidate => {
          const portal = portals.find(p => p.id === candidate.portal_id);
          if (portal) {
            portalMap.set(portal.name, (portalMap.get(portal.name) || 0) + 1);
          }
        });

        const total = candidates.length;
        const stats = Array.from(portalMap.entries()).map(([name, count]) => ({
          name,
          count,
          percentage: Math.round((count / total) * 100),
        }));

        setPortalStats(stats);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error fetching chart data:', error);
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const maxSkillCount = Math.max(...topSkills.map(s => s.count), 1);
  const colors = [
    'bg-blue-500',
    'bg-cyan-500',
    'bg-green-500',
    'bg-emerald-500',
    'bg-yellow-500',
    'bg-orange-500',
    'bg-red-500',
    'bg-pink-500',
  ];

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-200">
        <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center space-x-2">
          <BarChart3 className="w-6 h-6 text-blue-600" />
          <span>Top Skills</span>
        </h3>
        <div className="space-y-4">
          {topSkills.map((item, idx) => (
            <div key={item.skill} className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">{item.skill}</span>
                <span className="text-slate-600">{item.count}</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                <div
                  className={`h-full ${colors[idx]} rounded-full transition-all duration-500 ease-out`}
                  style={{ width: `${(item.count / maxSkillCount) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-200">
        <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center space-x-2">
          <PieChartIcon className="w-6 h-6 text-green-600" />
          <span>Candidates by Portal</span>
        </h3>
        <div className="space-y-4">
          {portalStats.map((stat, idx) => (
            <div key={stat.name} className="flex items-center space-x-4">
              <div className={`w-4 h-4 rounded ${colors[idx]}`} />
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-slate-700">{stat.name}</span>
                  <span className="text-sm text-slate-600">{stat.percentage}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full ${colors[idx]} rounded-full transition-all duration-500 ease-out`}
                    style={{ width: `${stat.percentage}%` }}
                  />
                </div>
              </div>
              <div className="text-right min-w-[60px]">
                <div className="text-lg font-bold text-slate-900">{stat.count}</div>
              </div>
            </div>
          ))}
        </div>

        {portalStats.length > 0 && (
          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-center space-x-4">
              <div className="text-center">
                <div className="text-3xl font-bold text-slate-900">
                  {portalStats.reduce((sum, s) => sum + s.count, 0)}
                </div>
                <div className="text-sm text-slate-600">Total Candidates</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
