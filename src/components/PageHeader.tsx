import { Video as LucideIcon } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  gradient?: string;
}

export function PageHeader({ title, description, icon: Icon, gradient = 'from-sky-500 to-cyan-400' }: PageHeaderProps) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-3">
        {Icon && (
          <div className={`p-2.5 rounded-xl bg-gradient-to-br ${gradient} shadow-sm`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
        )}
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{title}</h1>
          {description && (
            <p className="text-slate-500 text-sm mt-0.5">{description}</p>
          )}
        </div>
      </div>
    </div>
  );
}
