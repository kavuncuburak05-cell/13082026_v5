import { useState } from 'react';
import {
  Target, Brain, MessageSquare, Shield, Zap,
  Star, TrendingUp, Users, Award, BookOpen
} from 'lucide-react';

interface Props {
  stats: {
    avgScore: number;
    quizPassRate: number;
    avgQuizScore: number;
    completedSessions: number;
    completedTraining: number;
    totalTraining: number;
    certificates: number;
    completedAssignments: number;
    totalAssignments: number;
    totalRewardPoints: number;
    weakAreas: { area: string; severity: string; score?: number; maxScore?: number }[];
  };
  insight: {
    overallPerformance: number;
    engagementScore: number;
    consistencyScore: number;
  };
  tr: boolean;
}

interface SkillNode {
  id: string;
  label: string;
  value: number;
  maxValue: number;
  icon: typeof Target;
  color: string;
  bgColor: string;
  borderColor: string;
}

export default function SkillTree({ stats, insight, tr }: Props) {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const communicationScore = Math.min(100, stats.avgScore);
  const knowledgeScore = Math.min(100, stats.avgQuizScore);
  const completionScore = stats.totalAssignments > 0
    ? Math.round((stats.completedAssignments / stats.totalAssignments) * 100)
    : 0;
  const learningScore = stats.totalTraining > 0
    ? Math.round((stats.completedTraining / stats.totalTraining) * 100)
    : 0;
  const adaptabilityScore = Math.min(100, Math.round(stats.completedSessions * 8 + stats.certificates * 15));
  const leadershipScore = Math.min(100, Math.round(stats.totalRewardPoints * 0.1 + stats.certificates * 20));

  const nodes: SkillNode[] = [
    {
      id: 'communication',
      label: tr ? 'Iletisim' : 'Communication',
      value: communicationScore,
      maxValue: 100,
      icon: MessageSquare,
      color: 'text-sky-600',
      bgColor: 'bg-sky-50',
      borderColor: 'border-sky-300',
    },
    {
      id: 'knowledge',
      label: tr ? 'Bilgi Duzeyi' : 'Knowledge',
      value: knowledgeScore,
      maxValue: 100,
      icon: Brain,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-300',
    },
    {
      id: 'completion',
      label: tr ? 'Gorev Tamamlama' : 'Task Completion',
      value: completionScore,
      maxValue: 100,
      icon: Target,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50',
      borderColor: 'border-amber-300',
    },
    {
      id: 'learning',
      label: tr ? 'Ogrenme' : 'Learning',
      value: learningScore,
      maxValue: 100,
      icon: BookOpen,
      color: 'text-teal-600',
      bgColor: 'bg-teal-50',
      borderColor: 'border-teal-300',
    },
    {
      id: 'adaptability',
      label: tr ? 'Uyum' : 'Adaptability',
      value: adaptabilityScore,
      maxValue: 100,
      icon: Zap,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
      borderColor: 'border-orange-300',
    },
    {
      id: 'leadership',
      label: tr ? 'Liderlik' : 'Leadership',
      value: leadershipScore,
      maxValue: 100,
      icon: Shield,
      color: 'text-cyan-600',
      bgColor: 'bg-cyan-50',
      borderColor: 'border-cyan-300',
    },
  ];

  const getLevel = (value: number): { label: string; stars: number } => {
    if (value >= 90) return { label: tr ? 'Usta' : 'Master', stars: 5 };
    if (value >= 70) return { label: tr ? 'Uzman' : 'Expert', stars: 4 };
    if (value >= 50) return { label: tr ? 'Yetkin' : 'Proficient', stars: 3 };
    if (value >= 30) return { label: tr ? 'Gelisen' : 'Developing', stars: 2 };
    return { label: tr ? 'Baslangic' : 'Beginner', stars: 1 };
  };

  const getBarColor = (value: number) => {
    if (value >= 80) return 'bg-emerald-500';
    if (value >= 60) return 'bg-sky-500';
    if (value >= 40) return 'bg-amber-500';
    return 'bg-red-500';
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl flex items-center justify-center">
          <TrendingUp className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900">
            {tr ? 'Yetenek Agaci' : 'Skill Tree'}
          </h3>
          <p className="text-xs text-slate-500">
            {tr ? 'Kisisel yetkinlik haritasi' : 'Personal competency map'}
          </p>
        </div>
      </div>

      <div className="p-6">
        <div className="relative mb-8">
          <svg viewBox="0 0 400 280" className="w-full h-auto">
            {/* Center node */}
            <circle cx="200" cy="140" r="35" fill="url(#centerGradient)" className="drop-shadow-lg" />
            <text x="200" y="135" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold">
              {insight.overallPerformance}
            </text>
            <text x="200" y="153" textAnchor="middle" fill="rgba(255,255,255,0.8)" fontSize="9">
              {tr ? 'GENEL' : 'OVERALL'}
            </text>

            {nodes.map((node, i) => {
              const angle = (i * 60 - 90) * (Math.PI / 180);
              const cx = 200 + 120 * Math.cos(angle);
              const cy = 140 + 100 * Math.sin(angle);
              const isHovered = hoveredNode === node.id;

              return (
                <g key={node.id}>
                  <line
                    x1="200" y1="140"
                    x2={cx} y2={cy}
                    stroke={isHovered ? '#0ea5e9' : '#e2e8f0'}
                    strokeWidth={isHovered ? 2.5 : 1.5}
                    strokeDasharray={isHovered ? 'none' : '4,4'}
                    className="transition-all duration-300"
                  />
                  <circle
                    cx={cx} cy={cy}
                    r={isHovered ? 28 : 24}
                    fill="white"
                    stroke={isHovered ? '#0ea5e9' : '#cbd5e1'}
                    strokeWidth={isHovered ? 2.5 : 1.5}
                    className="transition-all duration-300 cursor-pointer drop-shadow-sm"
                    onMouseEnter={() => setHoveredNode(node.id)}
                    onMouseLeave={() => setHoveredNode(null)}
                  />
                  <text
                    x={cx} y={cy - 3}
                    textAnchor="middle"
                    fill={isHovered ? '#0ea5e9' : '#334155'}
                    fontSize="14"
                    fontWeight="bold"
                    className="pointer-events-none"
                  >
                    {node.value}
                  </text>
                  <text
                    x={cx} y={cy + 10}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="7"
                    className="pointer-events-none"
                  >
                    {node.label.toUpperCase()}
                  </text>
                </g>
              );
            })}

            <defs>
              <linearGradient id="centerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="space-y-3">
          {nodes.map(node => {
            const Icon = node.icon;
            const level = getLevel(node.value);
            return (
              <div
                key={node.id}
                className={`flex items-center gap-3 p-2.5 rounded-xl transition-all ${
                  hoveredNode === node.id ? 'bg-sky-50 ring-1 ring-sky-200' : 'hover:bg-slate-50'
                }`}
                onMouseEnter={() => setHoveredNode(node.id)}
                onMouseLeave={() => setHoveredNode(null)}
              >
                <div className={`w-8 h-8 rounded-lg ${node.bgColor} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-4 h-4 ${node.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-700">{node.label}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-500 font-medium">{level.label}</span>
                      <div className="flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, si) => (
                          <Star
                            key={si}
                            className={`w-2.5 h-2.5 ${si < level.stars ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${getBarColor(node.value)}`}
                      style={{ width: `${node.value}%` }}
                    />
                  </div>
                </div>
                <span className="text-sm font-bold text-slate-800 w-8 text-right">{node.value}</span>
              </div>
            );
          })}
        </div>

        {stats.weakAreas.length > 0 && (
          <div className="mt-5 pt-5 border-t border-slate-100">
            <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-3">
              {tr ? 'Gelistirilmesi Gereken Alanlar' : 'Areas for Improvement'}
            </h4>
            <div className="flex flex-wrap gap-2">
              {stats.weakAreas.slice(0, 6).map((area, i) => (
                <span
                  key={i}
                  className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium border ${
                    area.severity === 'high'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : area.severity === 'medium'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {area.area}
                  {area.score !== undefined && area.maxScore !== undefined && (
                    <span className="ml-1 opacity-70">({area.score}/{area.maxScore})</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
