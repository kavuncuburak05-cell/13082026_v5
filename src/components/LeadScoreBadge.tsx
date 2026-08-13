import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface LeadScoreBadgeProps {
  score: number;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export default function LeadScoreBadge({ score, showLabel = true, size = 'md' }: LeadScoreBadgeProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return { bg: 'bg-green-100', text: 'text-green-800', border: 'border-green-200', ring: 'ring-green-500' };
    if (score >= 60) return { bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-200', ring: 'ring-blue-500' };
    if (score >= 40) return { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-200', ring: 'ring-yellow-500' };
    if (score >= 20) return { bg: 'bg-orange-100', text: 'text-orange-800', border: 'border-orange-200', ring: 'ring-orange-500' };
    return { bg: 'bg-gray-100', text: 'text-gray-800', border: 'border-gray-200', ring: 'ring-gray-500' };
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return { label: 'Hot Lead', icon: <TrendingUp className="w-4 h-4" /> };
    if (score >= 60) return { label: 'Warm Lead', icon: <TrendingUp className="w-4 h-4" /> };
    if (score >= 40) return { label: 'Moderate', icon: <Minus className="w-4 h-4" /> };
    if (score >= 20) return { label: 'Cold Lead', icon: <TrendingDown className="w-4 h-4" /> };
    return { label: 'New Lead', icon: <Minus className="w-4 h-4" /> };
  };

  const colors = getScoreColor(score);
  const { label, icon } = getScoreLabel(score);

  const sizeClasses = {
    sm: 'text-xs px-2 py-1',
    md: 'text-sm px-3 py-1.5',
    lg: 'text-base px-4 py-2',
  };

  return (
    <div className="flex items-center gap-2">
      <div className={`inline-flex items-center gap-2 ${sizeClasses[size]} ${colors.bg} ${colors.text} border ${colors.border} rounded-full font-semibold`}>
        {icon}
        <span>{score}/100</span>
      </div>
      {showLabel && (
        <span className={`text-sm font-medium ${colors.text}`}>{label}</span>
      )}
    </div>
  );
}

export function LeadScoreProgress({ score, size = 'md' }: { score: number; size?: 'sm' | 'md' | 'lg' }) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-blue-500';
    if (score >= 40) return 'bg-yellow-500';
    if (score >= 20) return 'bg-orange-500';
    return 'bg-gray-400';
  };

  const heightClasses = {
    sm: 'h-1',
    md: 'h-2',
    lg: 'h-3',
  };

  return (
    <div className="w-full">
      <div className={`w-full bg-gray-200 rounded-full overflow-hidden ${heightClasses[size]}`}>
        <div
          className={`${getScoreColor(score)} ${heightClasses[size]} transition-all duration-500`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}