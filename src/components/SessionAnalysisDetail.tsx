import { useState } from 'react';
import {
  Award, Target, Eye, FileSearch, MessageSquare, CheckCircle,
  AlertCircle, ChevronDown, ChevronUp, Sparkles, Star,
  TrendingUp, Shield, Lightbulb, Zap, ArrowRight, RefreshCw, Loader2
} from 'lucide-react';

interface CriterionData {
  name: string;
  score: number;
  maxScore?: number;
  feedback: string;
  observations?: string[];
  evaluation?: string;
  transcriptEvidence?: (string | null)[];
  recommendations?: string[];
}

interface QualityScoreData {
  qualityScore?: number;
  summary?: string;
  criteriaEvaluation?: {
    overallCompliance: number;
    totalScore?: number;
    totalMaxScore?: number;
    criteria: CriterionData[];
    strengths?: string[];
    gaps?: string[];
  };
  responseQuality?: {
    clarity: number;
    professionalism: number;
    helpfulness: number;
    efficiency: number;
  };
}

interface SessionAnalysisDetailProps {
  qualityScore: QualityScoreData;
  tr: boolean;
  onReanalyze?: () => void;
  isAnalyzing?: boolean;
  showDetail?: boolean;
}

export default function SessionAnalysisDetail({
  qualityScore: qs,
  tr,
  onReanalyze,
  isAnalyzing,
  showDetail = true,
}: SessionAnalysisDetailProps) {
  const ce = qs.criteriaEvaluation;
  const rq = qs.responseQuality;

  let qScore = qs.qualityScore ?? 0;
  if (ce?.criteria && ce.criteria.length > 0) {
    const computedTotal = ce.criteria.reduce((s, c) => s + (c.score || 0), 0);
    const computedMax = ce.criteria.reduce((s, c) => s + (c.maxScore || 0), 0);
    if (computedMax > 0) {
      qScore = Math.round((computedTotal / computedMax) * 100);
      ce.totalScore = computedTotal;
      ce.totalMaxScore = computedMax;
    }
  }

  const hasCriteria = ce && ce.criteria && ce.criteria.length > 0;
  const hasResponseQuality = rq && (rq.clarity || rq.professionalism || rq.helpfulness || rq.efficiency);
  const isMissingBreakdown = !hasCriteria && !hasResponseQuality;

  return (
    <div className="space-y-5">
      {isMissingBreakdown && onReanalyze && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-800">
                {tr ? 'Alt kirilim verileri eksik' : 'Breakdown data is missing'}
              </p>
              <p className="text-xs text-amber-600">
                {tr ? 'Skor mevcut ancak detayli kriter analizi gelmemis. Tekrar analiz ile tamamlayabilirsiniz.' : 'Score available but detailed criteria analysis is missing. Re-analyze to complete.'}
              </p>
            </div>
          </div>
          <button
            onClick={onReanalyze}
            disabled={isAnalyzing}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-lg text-xs font-bold hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 transition-all shadow-sm whitespace-nowrap"
          >
            {isAnalyzing ? (
              <><Loader2 className="w-4 h-4 animate-spin" />{tr ? 'Analiz Ediliyor...' : 'Analyzing...'}</>
            ) : (
              <><RefreshCw className="w-4 h-4" />{tr ? 'Tekrar Analiz Et' : 'Re-Analyze'}</>
            )}
          </button>
        </div>
      )}

      <OverviewSection qScore={qScore} summary={qs.summary} ce={ce} rq={showDetail ? rq : undefined} tr={tr} />

      {onReanalyze && (
        <div className="flex justify-end">
          <button
            onClick={onReanalyze}
            disabled={isAnalyzing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 disabled:opacity-50 transition-all"
          >
            {isAnalyzing ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" />{tr ? 'Analiz Ediliyor...' : 'Analyzing...'}</>
            ) : (
              <><RefreshCw className="w-3.5 h-3.5" />{tr ? 'AI ile Tekrar Analiz Et' : 'Re-Analyze with AI'}</>
            )}
          </button>
        </div>
      )}

      {showDetail && rq && <ResponseQualitySection rq={rq} tr={tr} />}
      {hasCriteria && (
        <CriteriaSection criteria={ce!.criteria} tr={tr} />
      )}
      {ce && ((ce.strengths && ce.strengths.length > 0) || (ce.gaps && ce.gaps.length > 0)) && (
        <StrengthsGapsSection strengths={ce.strengths || []} gaps={ce.gaps || []} tr={tr} />
      )}
    </div>
  );
}

function OverviewSection({ qScore, summary, ce, rq, tr }: {
  qScore: number;
  summary?: string;
  ce?: QualityScoreData['criteriaEvaluation'];
  rq?: QualityScoreData['responseQuality'];
  tr: boolean;
}) {
  const scoreColor = qScore >= 91 ? '#059669' : qScore >= 76 ? '#10b981' : qScore >= 51 ? '#f59e0b' : '#ef4444';
  const scoreLabel = qScore >= 91
    ? (tr ? 'Cok Guclu - Dogru Liderlik Yaklasimi' : 'Very Strong - Correct Leadership Approach')
    : qScore >= 76
      ? (tr ? 'Etkili Yonetim' : 'Effective Management')
      : qScore >= 51
        ? (tr ? 'Orta - Derinlik Eksik' : 'Average - Lacks Depth')
        : (tr ? 'Gelisim Gerekli - Guven Empati Zayif' : 'Needs Improvement - Weak Trust & Empathy');
  const scoreBg = qScore >= 91
    ? 'from-emerald-50 to-teal-50 border-emerald-200'
    : qScore >= 76
      ? 'from-green-50 to-emerald-50 border-green-200'
      : qScore >= 51
        ? 'from-amber-50 to-orange-50 border-amber-200'
        : 'from-red-50 to-rose-50 border-red-200';

  return (
    <div className={`bg-gradient-to-br ${scoreBg} rounded-xl border p-5`}>
      <div className="flex items-center gap-2 mb-4">
        <Award className="w-4 h-4" style={{ color: scoreColor }} />
        <h4 className="text-sm font-bold text-slate-800">
          {tr ? 'AI Kalite Analizi' : 'AI Quality Analysis'}
        </h4>
      </div>

      <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
        <div className="flex items-center gap-5 flex-shrink-0">
          <div className="relative w-20 h-20">
            <svg className="w-20 h-20 transform -rotate-90">
              <circle cx="40" cy="40" r="34" stroke="#e2e8f0" strokeWidth="6" fill="none" />
              <circle
                cx="40" cy="40" r="34"
                stroke={scoreColor}
                strokeWidth="6" fill="none"
                strokeDasharray={`${2 * Math.PI * 34}`}
                strokeDashoffset={`${2 * Math.PI * 34 * (1 - qScore / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xl font-bold text-slate-800">{qScore}</span>
            </div>
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900">{qScore}/100</div>
            <div className="text-xs font-semibold px-2 py-0.5 rounded-full inline-block mt-0.5"
              style={{ backgroundColor: `${scoreColor}20`, color: scoreColor }}>
              {scoreLabel}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-3">
          {ce?.totalScore !== undefined && ce.totalMaxScore && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-slate-600">
                  {tr ? 'Kriter Puani' : 'Criteria Score'}
                </span>
                <span className="text-xs font-bold text-slate-800">
                  {ce.totalScore}/{ce.totalMaxScore}
                </span>
              </div>
              <div className="w-full bg-white/60 rounded-full h-2">
                <div
                  className="h-2 rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.round((ce.totalScore / ce.totalMaxScore) * 100)}%`,
                    backgroundColor: scoreColor
                  }}
                />
              </div>
            </div>
          )}

          {rq && (
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: tr ? 'Aciklik' : 'Clarity', value: rq.clarity, icon: Lightbulb },
                { label: tr ? 'Profesyonellik' : 'Professional', value: rq.professionalism, icon: Shield },
                { label: tr ? 'Yardimcilik' : 'Helpful', value: rq.helpfulness, icon: Star },
                { label: tr ? 'Verimlilik' : 'Efficiency', value: rq.efficiency, icon: Zap },
              ].map((m, idx) => (
                <div key={idx} className="bg-white/70 rounded-lg p-2 text-center border border-white/50">
                  <m.icon className="w-3.5 h-3.5 mx-auto mb-0.5" style={{
                    color: m.value >= 80 ? '#10b981' : m.value >= 60 ? '#f59e0b' : '#ef4444'
                  }} />
                  <div className="text-sm font-bold text-slate-800">{m.value}%</div>
                  <div className="text-[9px] text-slate-500 leading-tight">{m.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {summary && (
        <div className="mt-4 bg-white/60 rounded-lg p-3 border border-white/50">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
              {tr ? 'AI Ozeti' : 'AI Summary'}
            </span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{summary}</p>
        </div>
      )}
    </div>
  );
}

function ResponseQualitySection({ rq, tr }: {
  rq: NonNullable<QualityScoreData['responseQuality']>;
  tr: boolean;
}) {
  const bars = [
    { label: tr ? 'Aciklik' : 'Clarity', value: rq.clarity, color: 'from-sky-400 to-sky-500' },
    { label: tr ? 'Profesyonellik' : 'Professionalism', value: rq.professionalism, color: 'from-teal-400 to-teal-500' },
    { label: tr ? 'Yardimcilik' : 'Helpfulness', value: rq.helpfulness, color: 'from-emerald-400 to-emerald-500' },
    { label: tr ? 'Verimlilik' : 'Efficiency', value: rq.efficiency, color: 'from-amber-400 to-amber-500' },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-4 h-4 text-sky-600" />
        <h4 className="text-sm font-bold text-slate-800">
          {tr ? 'Iletisim Kalite Analizi' : 'Communication Quality'}
        </h4>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
        {bars.map((bar, i) => (
          <div key={i}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-slate-600">{bar.label}</span>
              <span className={`text-xs font-bold ${
                bar.value >= 80 ? 'text-emerald-600' : bar.value >= 60 ? 'text-amber-600' : 'text-red-600'
              }`}>{bar.value}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2">
              <div
                className={`bg-gradient-to-r ${bar.color} h-2 rounded-full transition-all duration-700`}
                style={{ width: `${bar.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CriteriaSection({ criteria, tr }: {
  criteria: CriterionData[];
  tr: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
        <Target className="w-4 h-4 text-emerald-600" />
        <h4 className="text-sm font-bold text-slate-800">
          {tr ? 'Kriter Bazli Degerlendirme' : 'Criteria Evaluation'}
        </h4>
      </div>
      <div className="divide-y divide-slate-100">
        {criteria.map((c, i) => (
          <CriterionCard key={i} criterion={c} index={i} tr={tr} />
        ))}
      </div>
    </div>
  );
}

function CriterionCard({ criterion, index, tr }: {
  criterion: CriterionData;
  index: number;
  tr: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const max = criterion.maxScore || 100;
  const pct = max > 0 ? Math.round((criterion.score / max) * 100) : 0;
  const color = pct >= 80 ? '#10b981' : pct >= 60 ? '#f59e0b' : '#ef4444';
  const colorBg = pct >= 80 ? 'bg-emerald-100 text-emerald-700' : pct >= 60 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700';
  const barColor = pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-red-500';

  const hasDetails = !!criterion.feedback ||
    (criterion.observations && criterion.observations.length > 0) ||
    criterion.evaluation ||
    (criterion.transcriptEvidence && criterion.transcriptEvidence.filter(Boolean).length > 0) ||
    (criterion.recommendations && criterion.recommendations.length > 0);

  return (
    <div>
      <button
        onClick={() => hasDetails && setExpanded(!expanded)}
        className={`w-full px-5 py-3.5 flex items-center gap-3 text-left transition-colors ${hasDetails ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'}`}
      >
        <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold"
          style={{ backgroundColor: `${color}15`, color }}>
          {index + 1}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-base font-semibold text-slate-800 truncate">{criterion.name}</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${colorBg}`}>
              {criterion.score}/{max}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-slate-100 rounded-full h-1.5">
              <div className={`h-1.5 rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-base text-slate-400 font-medium w-10 text-right">{pct}%</span>
          </div>
          {criterion.feedback && (
            <p className={`text-base text-slate-500 mt-1 ${expanded ? '' : 'line-clamp-1'}`}>{criterion.feedback}</p>
          )}
        </div>
        {hasDetails && (
          <div className="flex-shrink-0">
            {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </div>
        )}
      </button>

      {expanded && hasDetails && (
        <div className="px-5 pb-4 space-y-3 animate-in slide-in-from-top-1 duration-150">
          {criterion.observations && criterion.observations.length > 0 && (
            <div className="ml-10">
              <div className="flex items-center gap-1.5 mb-2">
                <Eye className="w-3.5 h-3.5 text-sky-600" />
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  {tr ? 'Gozlemler' : 'Observations'}
                </span>
              </div>
              <div className="space-y-2">
                {criterion.observations.map((obs, j) => {
                  const evidence = criterion.transcriptEvidence?.[j];
                  return (
                    <div key={j}>
                      <div className="flex items-start gap-2">
                        <div className="w-4 h-4 rounded-full bg-sky-50 border border-sky-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-[8px] font-bold text-sky-600">{j + 1}</span>
                        </div>
                        <p className="text-base text-slate-700 leading-relaxed">{obs}</p>
                      </div>
                      {evidence && (
                        <div className="ml-6 mt-1 pl-2.5 border-l-2 border-amber-300 bg-amber-50/50 rounded-r py-1.5 pr-2">
                          <div className="flex items-center gap-1 mb-0.5">
                            <MessageSquare className="w-2.5 h-2.5 text-amber-600" />
                            <span className="text-xs font-semibold text-amber-700 uppercase">
                              {tr ? 'Orneklem' : 'Evidence'}
                            </span>
                          </div>
                          <p className="text-base text-amber-900 italic leading-relaxed">"{evidence}"</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {criterion.evaluation && (
            <div className="ml-10">
              <div className="flex items-center gap-1.5 mb-2">
                <FileSearch className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  {tr ? 'Degerlendirme' : 'Evaluation'}
                </span>
              </div>
              <div className="bg-slate-50 rounded-lg border border-slate-100 p-3">
                <p className="text-base text-slate-700 leading-relaxed">{criterion.evaluation}</p>
              </div>
            </div>
          )}

          {criterion.recommendations && criterion.recommendations.length > 0 && (
            <div className="ml-10">
              <div className="flex items-center gap-1.5 mb-2">
                <Lightbulb className="w-3.5 h-3.5 text-teal-600" />
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  {tr ? 'Oneri ve Aksiyonlar' : 'Recommendations & Actions'}
                </span>
              </div>
              <div className="bg-gradient-to-br from-teal-50 to-cyan-50 rounded-lg border border-teal-200 p-3 space-y-2">
                {criterion.recommendations.map((rec, k) => (
                  <div key={k} className="flex items-start gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-teal-600 flex-shrink-0 mt-0.5" />
                    <p className="text-base text-slate-700 leading-relaxed">{rec}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StrengthsGapsSection({ strengths, gaps, tr }: {
  strengths: string[];
  gaps: string[];
  tr: boolean;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {strengths.length > 0 && (
        <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-xl border border-emerald-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <h4 className="text-base font-bold text-emerald-800">
              {tr ? 'Guclu Yonler' : 'Strengths'}
            </h4>
          </div>
          <div className="space-y-2">
            {strengths.map((s, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                <p className="text-base text-slate-700 leading-relaxed">{s}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {gaps.length > 0 && (
        <div className="bg-gradient-to-br from-red-50 to-rose-50 rounded-xl border border-red-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <h4 className="text-base font-bold text-red-800">
              {tr ? 'Gelisim Alanlari' : 'Areas for Improvement'}
            </h4>
          </div>
          <div className="space-y-2">
            {gaps.map((g, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-2 flex-shrink-0" />
                <p className="text-base text-slate-700 leading-relaxed">{g}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
