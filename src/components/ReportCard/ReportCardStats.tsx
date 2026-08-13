import {
  Play, BookOpen, HelpCircle, Award, Gift, Target,
  Clock, CheckCircle2, TrendingUp, Percent
} from 'lucide-react';

interface Stats {
  totalSessions: number;
  completedSessions: number;
  avgScore: number;
  totalDuration: number;
  quizAttempts: number;
  quizPassRate: number;
  avgQuizScore: number;
  certificates: number;
  rewards: number;
  totalRewardPoints: number;
  completedTraining: number;
  totalTraining: number;
  completedAssignments: number;
  totalAssignments: number;
  devPlanProgress: number;
}

interface Props {
  stats: Stats;
  tr: boolean;
}

export default function ReportCardStats({ stats, tr }: Props) {
  const formatDuration = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const cards = [
    {
      label: tr ? 'Senaryo Otrumlari' : 'Scenario Sessions',
      value: `${stats.completedSessions}/${stats.totalSessions}`,
      sub: tr ? 'Tamamlanan/Toplam' : 'Completed/Total',
      icon: Play,
      color: 'from-sky-500 to-cyan-500',
      bg: 'bg-sky-50',
      iconColor: 'text-sky-600',
    },
    {
      label: tr ? 'Ortalama Puan' : 'Average Score',
      value: `${stats.avgScore}/100`,
      sub: tr ? 'Senaryo performansi' : 'Scenario performance',
      icon: Target,
      color: 'from-emerald-500 to-teal-500',
      bg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
    },
    {
      label: tr ? 'Toplam Sure' : 'Total Duration',
      value: formatDuration(stats.totalDuration),
      sub: tr ? 'Harcanan toplam sure' : 'Total time spent',
      icon: Clock,
      color: 'from-amber-500 to-orange-500',
      bg: 'bg-amber-50',
      iconColor: 'text-amber-600',
    },
    {
      label: tr ? 'Quiz Denemesi' : 'Quiz Attempts',
      value: stats.quizAttempts.toString(),
      sub: `${tr ? 'Basari orani' : 'Pass rate'}: %${stats.quizPassRate}`,
      icon: HelpCircle,
      color: 'from-rose-500 to-pink-500',
      bg: 'bg-rose-50',
      iconColor: 'text-rose-600',
    },
    {
      label: tr ? 'Quiz Ort. Puan' : 'Quiz Avg. Score',
      value: `%${stats.avgQuizScore}`,
      sub: tr ? 'Ortalama quiz puani' : 'Average quiz score',
      icon: Percent,
      color: 'from-orange-500 to-red-500',
      bg: 'bg-orange-50',
      iconColor: 'text-orange-600',
    },
    {
      label: tr ? 'Egitimler' : 'Trainings',
      value: `${stats.completedTraining}/${stats.totalTraining}`,
      sub: tr ? 'Tamamlanan/Toplam' : 'Completed/Total',
      icon: BookOpen,
      color: 'from-teal-500 to-emerald-500',
      bg: 'bg-teal-50',
      iconColor: 'text-teal-600',
    },
    {
      label: tr ? 'Sertifikalar' : 'Certificates',
      value: stats.certificates.toString(),
      sub: tr ? 'Kazanilan sertifika' : 'Earned certificates',
      icon: Award,
      color: 'from-amber-500 to-yellow-500',
      bg: 'bg-amber-50',
      iconColor: 'text-amber-600',
    },
    {
      label: tr ? 'Gorevler' : 'Assignments',
      value: `${stats.completedAssignments}/${stats.totalAssignments}`,
      sub: tr ? 'Tamamlanan/Toplam' : 'Completed/Total',
      icon: CheckCircle2,
      color: 'from-sky-500 to-blue-500',
      bg: 'bg-sky-50',
      iconColor: 'text-sky-600',
    },
    {
      label: tr ? 'Oduller' : 'Rewards',
      value: stats.rewards.toString(),
      sub: `${stats.totalRewardPoints} ${tr ? 'puan' : 'pts'}`,
      icon: Gift,
      color: 'from-cyan-500 to-teal-500',
      bg: 'bg-cyan-50',
      iconColor: 'text-cyan-600',
    },
    {
      label: tr ? 'Gelisim Plani' : 'Dev. Plan',
      value: `%${stats.devPlanProgress}`,
      sub: tr ? 'Ilerleme' : 'Progress',
      icon: TrendingUp,
      color: 'from-emerald-500 to-green-500',
      bg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {cards.map((card, i) => {
        const Icon = card.icon;
        return (
          <div
            key={i}
            className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <Icon className={`w-4.5 h-4.5 ${card.iconColor}`} />
              </div>
            </div>
            <div className="text-xl font-bold text-slate-900">{card.value}</div>
            <div className="text-xs font-medium text-slate-700 mt-0.5">{card.label}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">{card.sub}</div>
          </div>
        );
      })}
    </div>
  );
}
