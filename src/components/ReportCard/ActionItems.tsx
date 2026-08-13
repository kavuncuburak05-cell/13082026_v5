import {
  AlertTriangle, AlertCircle, Info, ChevronRight, Lightbulb
} from 'lucide-react';

interface Action {
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
}

interface Props {
  actions: Action[];
  tr: boolean;
}

export default function ActionItems({ actions, tr }: Props) {
  if (actions.length === 0) return null;

  const priorityConfig = {
    high: {
      bg: 'bg-red-50',
      border: 'border-red-200',
      text: 'text-red-700',
      icon: AlertTriangle,
      iconColor: 'text-red-500',
      badge: 'bg-red-100 text-red-700 border-red-200',
      label: tr ? 'Yuksek' : 'High',
      dot: 'bg-red-500',
    },
    medium: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      text: 'text-amber-700',
      icon: AlertCircle,
      iconColor: 'text-amber-500',
      badge: 'bg-amber-100 text-amber-700 border-amber-200',
      label: tr ? 'Orta' : 'Medium',
      dot: 'bg-amber-500',
    },
    low: {
      bg: 'bg-sky-50',
      border: 'border-sky-200',
      text: 'text-sky-700',
      icon: Info,
      iconColor: 'text-sky-500',
      badge: 'bg-sky-100 text-sky-700 border-sky-200',
      label: tr ? 'Dusuk' : 'Low',
      dot: 'bg-sky-500',
    },
  };

  const sorted = [...actions].sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.priority] - order[b.priority];
  });

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl flex items-center justify-center">
          <Lightbulb className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900">
            {tr ? 'Alinacak Aksiyonlar' : 'Recommended Actions'}
          </h3>
          <p className="text-xs text-slate-500">
            {tr ? 'Calisan icin onerilen adimlar ve mudahaleler' : 'Recommended steps and interventions for the employee'}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {(['high', 'medium', 'low'] as const).map(p => {
            const count = actions.filter(a => a.priority === p).length;
            if (count === 0) return null;
            const cfg = priorityConfig[p];
            return (
              <span key={p} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${cfg.badge}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                {count} {cfg.label}
              </span>
            );
          })}
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {sorted.map((action, i) => {
          const cfg = priorityConfig[action.priority];
          const Icon = cfg.icon;
          return (
            <div
              key={i}
              className={`px-6 py-4 flex items-start gap-4 hover:${cfg.bg} transition-colors group`}
            >
              <div className={`w-9 h-9 rounded-xl ${cfg.bg} border ${cfg.border} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                <Icon className={`w-4.5 h-4.5 ${cfg.iconColor}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="text-sm font-bold text-slate-800">{action.title}</h4>
                  <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border ${cfg.badge}`}>
                    {cfg.label}
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{action.description}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors flex-shrink-0 mt-1" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
