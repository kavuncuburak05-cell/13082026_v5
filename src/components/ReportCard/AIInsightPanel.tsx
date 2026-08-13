import {
  Brain, TrendingDown, TrendingUp, Briefcase, AlertTriangle,
  SmilePlus, Frown, Minus, Shield, Sparkles, Target
} from 'lucide-react';

interface Props {
  insight: {
    generalEvaluation: string;
    sentimentAnalysis: { positive: number; neutral: number; negative: number };
    attritionRisk: number;
    careerGrowth: number;
    positionSuggestions: string[];
    overallPerformance: number;
  };
  tr: boolean;
}

export default function AIInsightPanel({ insight, tr }: Props) {
  const riskColor = insight.attritionRisk >= 60
    ? { bg: 'bg-red-50', text: 'text-red-700', bar: 'bg-red-500', border: 'border-red-200', label: tr ? 'Yuksek Risk' : 'High Risk' }
    : insight.attritionRisk >= 35
    ? { bg: 'bg-amber-50', text: 'text-amber-700', bar: 'bg-amber-500', border: 'border-amber-200', label: tr ? 'Orta Risk' : 'Medium Risk' }
    : { bg: 'bg-emerald-50', text: 'text-emerald-700', bar: 'bg-emerald-500', border: 'border-emerald-200', label: tr ? 'Dusuk Risk' : 'Low Risk' };

  const growthColor = insight.careerGrowth >= 70
    ? { bg: 'bg-emerald-50', text: 'text-emerald-700', bar: 'bg-emerald-500', border: 'border-emerald-200', label: tr ? 'Yuksek' : 'High' }
    : insight.careerGrowth >= 40
    ? { bg: 'bg-amber-50', text: 'text-amber-700', bar: 'bg-amber-500', border: 'border-amber-200', label: tr ? 'Orta' : 'Medium' }
    : { bg: 'bg-slate-50', text: 'text-slate-600', bar: 'bg-slate-400', border: 'border-slate-200', label: tr ? 'Dusuk' : 'Low' };

  const sentimentTotal = insight.sentimentAnalysis.positive + insight.sentimentAnalysis.neutral + insight.sentimentAnalysis.negative || 1;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl flex items-center justify-center">
          <Brain className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900">
            {tr ? 'AI Ongoru Analizi' : 'AI Predictive Analysis'}
          </h3>
          <p className="text-xs text-slate-500">
            {tr ? 'Yapay zeka destekli calisana dair ongoruler' : 'AI-powered employee insights & predictions'}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1 px-2 py-1 bg-emerald-50 rounded-lg">
          <Sparkles className="w-3 h-3 text-emerald-600" />
          <span className="text-[10px] font-bold text-emerald-700">AI</span>
        </div>
      </div>

      <div className="p-6 space-y-5">
        <div>
          <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" />
            {tr ? 'Genel Degerlendirme' : 'General Evaluation'}
          </h4>
          <div className="bg-slate-50 rounded-xl border border-slate-100 p-4">
            <p className="text-sm text-slate-700 leading-relaxed">{insight.generalEvaluation}</p>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <SmilePlus className="w-3.5 h-3.5" />
            {tr ? 'Duygu Durum Analizi' : 'Sentiment Analysis'}
          </h4>
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 w-20">
                <SmilePlus className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-xs text-emerald-700 font-medium">{tr ? 'Pozitif' : 'Positive'}</span>
              </div>
              <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                  style={{ width: `${(insight.sentimentAnalysis.positive / sentimentTotal) * 100}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-700 w-8 text-right">%{insight.sentimentAnalysis.positive}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 w-20">
                <Minus className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs text-slate-600 font-medium">{tr ? 'Notr' : 'Neutral'}</span>
              </div>
              <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-400 rounded-full transition-all duration-700"
                  style={{ width: `${(insight.sentimentAnalysis.neutral / sentimentTotal) * 100}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-700 w-8 text-right">%{insight.sentimentAnalysis.neutral}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 w-20">
                <Frown className="w-3.5 h-3.5 text-red-500" />
                <span className="text-xs text-red-700 font-medium">{tr ? 'Negatif' : 'Negative'}</span>
              </div>
              <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-500 rounded-full transition-all duration-700"
                  style={{ width: `${(insight.sentimentAnalysis.negative / sentimentTotal) * 100}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-700 w-8 text-right">%{insight.sentimentAnalysis.negative}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className={`rounded-xl border ${riskColor.border} ${riskColor.bg} p-4`}>
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className={`w-4 h-4 ${riskColor.text}`} />
              <span className="text-xs font-bold text-slate-700">
                {tr ? 'Ayrilma Olasiligi' : 'Attrition Risk'}
              </span>
            </div>
            <div className="flex items-end gap-2 mb-2">
              <span className={`text-3xl font-bold ${riskColor.text}`}>%{insight.attritionRisk}</span>
              <span className={`text-xs font-semibold ${riskColor.text} mb-1`}>{riskColor.label}</span>
            </div>
            <div className="w-full h-2 bg-white/60 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${riskColor.bar} transition-all duration-700`}
                style={{ width: `${insight.attritionRisk}%` }}
              />
            </div>
          </div>

          <div className={`rounded-xl border ${growthColor.border} ${growthColor.bg} p-4`}>
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className={`w-4 h-4 ${growthColor.text}`} />
              <span className="text-xs font-bold text-slate-700">
                {tr ? 'Kariyer Yukselme' : 'Career Growth'}
              </span>
            </div>
            <div className="flex items-end gap-2 mb-2">
              <span className={`text-3xl font-bold ${growthColor.text}`}>%{insight.careerGrowth}</span>
              <span className={`text-xs font-semibold ${growthColor.text} mb-1`}>{growthColor.label}</span>
            </div>
            <div className="w-full h-2 bg-white/60 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${growthColor.bar} transition-all duration-700`}
                style={{ width: `${insight.careerGrowth}%` }}
              />
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5" />
            {tr ? 'Tavsiye Edilen Pozisyonlar' : 'Recommended Positions'}
          </h4>
          <div className="flex flex-wrap gap-2">
            {insight.positionSuggestions.map((pos, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-50 text-sky-700 rounded-lg text-xs font-semibold border border-sky-200"
              >
                <Shield className="w-3 h-3" />
                {pos}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
