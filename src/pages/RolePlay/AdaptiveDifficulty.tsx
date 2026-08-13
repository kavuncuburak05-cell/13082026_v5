import { useState, useEffect, useMemo, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Loader2, TrendingUp, TrendingDown, Minus, Target, BarChart3, Brain,
  Shield, Sliders, ArrowRight, Bot, Zap, Award, Activity, Settings,
  Save, RefreshCw
} from 'lucide-react';

interface CriterionEntry { name: string; score: number; maxScore?: number; }

interface AnalysisRow {
  id: string;
  quality_score: number;
  criteria_evaluation: {
    overallCompliance?: number;
    criteria?: CriterionEntry[];
  } | null;
  agent_id: string;
  created_at: string;
}

interface SessionRow {
  id: string;
  user_id: string;
  status: string;
  quality_score: { qualityScore?: number } | null;
}

interface AgentRow {
  id: string;
  name: string;
  name_tr: string | null;
  persona: string | null;
  task_properties: string | null;
  tenant_id: string;
}

type SkillKey = 'empathy' | 'objection_handling' | 'closing' | 'rapport' | 'product_knowledge' | 'communication';
type Difficulty = 'Easy' | 'Medium' | 'Hard';

interface SkillData {
  score: number;
  difficulty: Difficulty;
  trend: 'up' | 'down' | 'neutral';
  history: number[];
}

interface CalibrationConfig {
  min_sessions_before_advance: number;
  easy_to_medium: number;
  medium_to_hard: number;
}

const SKILL_KEYS: SkillKey[] = [
  'empathy', 'objection_handling', 'closing', 'rapport', 'product_knowledge', 'communication',
];

const SKILL_LABELS: Record<SkillKey, { en: string; tr: string }> = {
  empathy: { en: 'Empathy', tr: 'Empati' },
  objection_handling: { en: 'Objection Handling', tr: 'İtiraz Yönetimi' },
  closing: { en: 'Closing', tr: 'Kapanış' },
  rapport: { en: 'Rapport Building', tr: 'İlişki Kurma' },
  product_knowledge: { en: 'Product Knowledge', tr: 'Ürün Bilgisi' },
  communication: { en: 'Communication', tr: 'İletişim' },
};

const DEFAULT_CALIBRATION: CalibrationConfig = {
  min_sessions_before_advance: 3, easy_to_medium: 60, medium_to_hard: 80,
};

const SKILL_PATTERNS: Record<SkillKey, RegExp> = {
  empathy: /empat|anlayış|duygusal/i,
  objection_handling: /objection|itiraz|karşılama/i,
  closing: /clos|kapanış|sonuç|satış tamamlama/i,
  rapport: /rapport|ilişki|samimiyet|güven/i,
  product_knowledge: /product|ürün|bilgi|knowledge/i,
  communication: /communicat|iletişim|dil|açıklık|clarity|professional/i,
};

const AGENT_PATTERNS: Record<SkillKey, RegExp> = {
  empathy: /empat|müşteri|anlayış/,
  objection_handling: /objection|itiraz|karşılama|fiyat/,
  closing: /clos|kapanış|satış|deal/,
  rapport: /rapport|ilişki|güven|samimiyet/,
  product_knowledge: /product|ürün|bilgi|teknik/,
  communication: /communicat|iletişim|sunum|açıklama/,
};

function mapCriterionToSkill(name: string): SkillKey | null {
  const lower = name.toLowerCase();
  for (const key of SKILL_KEYS) {
    if (SKILL_PATTERNS[key].test(lower)) return key;
  }
  return null;
}

function scoreColor(s: number) { return s > 70 ? 'bg-emerald-500' : s >= 40 ? 'bg-amber-500' : 'bg-red-500'; }
function scoreTextColor(s: number) { return s > 70 ? 'text-emerald-600' : s >= 40 ? 'text-amber-600' : 'text-red-600'; }
function scoreBadgeColor(s: number) { return s > 70 ? 'bg-emerald-100 text-emerald-700' : s >= 40 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'; }

function difficultyBadge(d: Difficulty) {
  return d === 'Easy' ? 'bg-emerald-100 text-emerald-700' : d === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700';
}

function TrendIcon({ trend }: { trend: 'up' | 'down' | 'neutral' }) {
  if (trend === 'up') return <TrendingUp className="w-4 h-4 text-emerald-500" />;
  if (trend === 'down') return <TrendingDown className="w-4 h-4 text-red-500" />;
  return <Minus className="w-4 h-4 text-gray-400" />;
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
      <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center flex-shrink-0">{icon}</div>
      <div>
        <p className="text-xs text-gray-400 font-medium">{label}</p>
        <p className="text-lg font-bold text-gray-800">{value}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export default function AdaptiveDifficulty() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [loading, setLoading] = useState(true);
  const [analyses, setAnalyses] = useState<AnalysisRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [calibration, setCalibration] = useState<CalibrationConfig>(DEFAULT_CALIBRATION);
  const [showCalibration, setShowCalibration] = useState(false);
  const [savingCalibration, setSavingCalibration] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user || !userProfile?.tenant_id) return;
    setLoading(true);
    try {
      const [analysisRes, sessionRes, agentRes] = await Promise.all([
        supabase.from('roleplay_analysis_results')
          .select('id, quality_score, criteria_evaluation, agent_id, created_at')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('analyzed_user_id', user.id)
          .order('created_at', { ascending: false }).limit(100),
        supabase.from('roleplay_sessions')
          .select('id, user_id, status, quality_score')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('user_id', user.id).eq('status', 'completed'),
        supabase.from('ai_agents')
          .select('id, name, name_tr, persona, task_properties, tenant_id')
          .eq('tenant_id', userProfile.tenant_id),
      ]);
      setAnalyses((analysisRes.data as AnalysisRow[] | null) ?? []);
      setSessions((sessionRes.data as SessionRow[] | null) ?? []);
      setAgents((agentRes.data as AgentRow[] | null) ?? []);
    } catch (err) {
      console.error('AdaptiveDifficulty fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [user, userProfile?.tenant_id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Compute skill data from analysis criteria
  const skillData = useMemo<Record<SkillKey, SkillData>>(() => {
    const buckets: Record<SkillKey, number[]> = {} as any;
    SKILL_KEYS.forEach((k) => { buckets[k] = []; });

    for (const a of analyses) {
      const criteria = a.criteria_evaluation?.criteria;
      if (criteria?.length) {
        for (const c of criteria) {
          const skill = mapCriterionToSkill(c.name);
          if (skill) buckets[skill].push(Math.round((c.score / (c.maxScore || 100)) * 100));
        }
      }
      if (a.quality_score != null) buckets.communication.push(a.quality_score);
    }

    const { easy_to_medium, medium_to_hard, min_sessions_before_advance } = calibration;
    const result: Record<SkillKey, SkillData> = {} as any;

    SKILL_KEYS.forEach((k) => {
      const scores = buckets[k];
      const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      const last5 = scores.slice(0, 5);

      let trend: 'up' | 'down' | 'neutral' = 'neutral';
      if (last5.length >= 2) {
        const mid = Math.ceil(last5.length / 2);
        const recentAvg = last5.slice(0, mid).reduce((a, b) => a + b, 0) / mid;
        const olderAvg = last5.slice(mid).reduce((a, b) => a + b, 0) / (last5.length - mid);
        if (recentAvg - olderAvg > 3) trend = 'up';
        else if (olderAvg - recentAvg > 3) trend = 'down';
      }

      let difficulty: Difficulty = 'Easy';
      if (scores.length >= min_sessions_before_advance) {
        if (avg >= medium_to_hard) difficulty = 'Hard';
        else if (avg >= easy_to_medium) difficulty = 'Medium';
      }
      result[k] = { score: avg, difficulty, trend, history: last5 };
    });
    return result;
  }, [analyses, calibration]);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalSessions = sessions.length;
    const sessionScores = sessions.map((s) => s.quality_score?.qualityScore).filter((v): v is number => v != null);
    const avgScore = sessionScores.length ? Math.round(sessionScores.reduce((a, b) => a + b, 0) / sessionScores.length) : 0;
    let strongest: SkillKey = SKILL_KEYS[0];
    let weakest: SkillKey = SKILL_KEYS[0];
    SKILL_KEYS.forEach((k) => {
      if (skillData[k].score > skillData[strongest].score) strongest = k;
      if (skillData[k].score < skillData[weakest].score) weakest = k;
    });
    return { totalSessions, avgScore, strongest, weakest };
  }, [sessions, skillData]);

  // Recommended agents based on weakest skills
  const recommendedAgents = useMemo(() => {
    const weakSkills = SKILL_KEYS.filter((k) => skillData[k].score < 60)
      .sort((a, b) => skillData[a].score - skillData[b].score);

    if (weakSkills.length === 0 && agents.length > 0) {
      return agents.slice(0, 3).map((ag) => ({
        agent: ag,
        reason: tr ? 'Ustalık geliştirmek için önerilir' : 'Recommended for mastery development',
        targetSkill: null as SkillKey | null,
      }));
    }

    const seen = new Set<string>();
    const recs: { agent: AgentRow; reason: string; targetSkill: SkillKey | null }[] = [];

    for (const skill of weakSkills) {
      for (const ag of agents) {
        if (seen.has(ag.id)) continue;
        const combined = ((ag.task_properties || '') + ' ' + (ag.persona || '')).toLowerCase();
        if (AGENT_PATTERNS[skill].test(combined)) {
          seen.add(ag.id);
          const label = tr ? SKILL_LABELS[skill].tr : SKILL_LABELS[skill].en;
          recs.push({
            agent: ag,
            reason: tr ? `${label} becerisini geliştirmek için uygun` : `Suitable for improving ${label}`,
            targetSkill: skill,
          });
        }
      }
    }

    if (recs.length === 0 && agents.length > 0) {
      const label = weakSkills.length > 0 ? (tr ? SKILL_LABELS[weakSkills[0]].tr : SKILL_LABELS[weakSkills[0]].en) : '';
      return agents.slice(0, 3).map((ag) => ({
        agent: ag,
        reason: weakSkills.length > 0
          ? (tr ? `${label} pratiği için` : `For ${label} practice`)
          : (tr ? 'Genel gelişim için' : 'For overall development'),
        targetSkill: weakSkills[0] ?? null,
      }));
    }
    return recs.slice(0, 5);
  }, [agents, skillData, tr]);

  const handleSaveCalibration = async () => {
    setSavingCalibration(true);
    await new Promise((r) => setTimeout(r, 400));
    setSavingCalibration(false);
    setShowCalibration(false);
  };

  const skillLabel = (k: SkillKey) => tr ? SKILL_LABELS[k].tr : SKILL_LABELS[k].en;
  const diffLabel = (d: Difficulty) => d === 'Easy' ? (tr ? 'Kolay' : 'Easy') : d === 'Medium' ? (tr ? 'Orta' : 'Medium') : (tr ? 'Zor' : 'Hard');

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
        <span className="ml-3 text-gray-500">{tr ? 'Yükleniyor...' : 'Loading...'}</span>
      </div>
    );
  }

  const hasData = analyses.length > 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-500 to-cyan-500 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Sliders className="w-7 h-7" />
              {tr ? 'Adaptif Zorluk Sistemi' : 'Adaptive Difficulty System'}
            </h1>
            <p className="mt-1 text-teal-100 text-sm max-w-xl">
              {tr
                ? 'Performansınıza göre zorluk seviyesi önerileri ve beceri gelişim takibi.'
                : 'Difficulty level recommendations and skill progression tracking based on your performance.'}
            </p>
          </div>
          <button onClick={fetchData} className="flex items-center gap-2 bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-sm font-medium transition-colors">
            <RefreshCw className="w-4 h-4" />
            {tr ? 'Yenile' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<BarChart3 className="w-5 h-5 text-teal-500" />} label={tr ? 'Toplam Oturum' : 'Total Sessions'} value={String(stats.totalSessions)} />
        <StatCard icon={<Target className="w-5 h-5 text-cyan-500" />} label={tr ? 'Ortalama Puan' : 'Average Score'} value={stats.avgScore > 0 ? `${stats.avgScore}/100` : '--'} />
        <StatCard icon={<Award className="w-5 h-5 text-emerald-500" />} label={tr ? 'En Güçlü Beceri' : 'Strongest Skill'} value={hasData ? skillLabel(stats.strongest) : '--'} />
        <StatCard icon={<Zap className="w-5 h-5 text-amber-500" />} label={tr ? 'En Zayıf Beceri' : 'Weakest Skill'} value={hasData ? skillLabel(stats.weakest) : '--'} />
      </div>

      {!hasData ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
          <Brain className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-600 mb-2">
            {tr ? 'Henüz Veri Yok' : 'No Data Yet'}
          </h3>
          <p className="text-gray-400 text-sm max-w-md mx-auto">
            {tr
              ? 'Beceri analizi için en az bir roleplay oturumu tamamlayın ve analiz sonucu oluşturun.'
              : 'Complete at least one roleplay session and generate an analysis to see your skill breakdown.'}
          </p>
        </div>
      ) : (
        <>
          {/* Skill Profile + Difficulty Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-teal-500" />
                {tr ? 'Beceri Profili' : 'Skill Profile'}
              </h2>
              <div className="space-y-4">
                {SKILL_KEYS.map((key) => {
                  const sd = skillData[key];
                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-700">{skillLabel(key)}</span>
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-bold ${scoreTextColor(sd.score)}`}>{sd.score}</span>
                          <TrendIcon trend={sd.trend} />
                        </div>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-3">
                        <div className={`h-3 rounded-full transition-all duration-500 ${scoreColor(sd.score)}`} style={{ width: `${Math.min(sd.score, 100)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Shield className="w-5 h-5 text-cyan-500" />
                {tr ? 'Zorluk Önerileri' : 'Difficulty Recommendations'}
              </h2>
              <div className="space-y-3">
                {SKILL_KEYS.map((key) => (
                  <div key={key} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <span className="text-sm font-medium text-gray-700">{skillLabel(key)}</span>
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full ${difficultyBadge(skillData[key].difficulty)}`}>
                      {diffLabel(skillData[key].difficulty)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-gray-400">
                {tr
                  ? `Minimum ${calibration.min_sessions_before_advance} oturum sonrası zorluk artışı uygulanır.`
                  : `Difficulty advances after a minimum of ${calibration.min_sessions_before_advance} sessions.`}
              </p>
            </div>
          </div>

          {/* Progress Tracker */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-teal-500" />
              {tr ? 'Son 5 Oturum Gelişimi' : 'Last 5 Sessions Progress'}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 pr-4 text-gray-500 font-medium">{tr ? 'Beceri' : 'Skill'}</th>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <th key={i} className="text-center py-2 px-2 text-gray-400 font-medium">#{i}</th>
                    ))}
                    <th className="text-center py-2 pl-4 text-gray-500 font-medium">{tr ? 'Trend' : 'Trend'}</th>
                  </tr>
                </thead>
                <tbody>
                  {SKILL_KEYS.map((key) => {
                    const sd = skillData[key];
                    return (
                      <tr key={key} className="border-b border-gray-50">
                        <td className="py-2.5 pr-4 font-medium text-gray-700">{skillLabel(key)}</td>
                        {[0, 1, 2, 3, 4].map((i) => (
                          <td key={i} className="text-center py-2.5 px-2">
                            {sd.history[i] != null ? (
                              <span className={`inline-block min-w-[2rem] text-xs font-semibold px-2 py-0.5 rounded-full ${scoreBadgeColor(sd.history[i])}`}>
                                {sd.history[i]}
                              </span>
                            ) : (
                              <span className="text-gray-300">--</span>
                            )}
                          </td>
                        ))}
                        <td className="text-center py-2.5 pl-4"><TrendIcon trend={sd.trend} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recommended Next Sessions */}
          {recommendedAgents.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Bot className="w-5 h-5 text-cyan-500" />
                {tr ? 'Önerilen Senaryolar' : 'Recommended Next Sessions'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {recommendedAgents.map(({ agent, reason, targetSkill }) => (
                  <div key={agent.id} className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-100 to-cyan-100 flex items-center justify-center flex-shrink-0">
                        <Brain className="w-5 h-5 text-teal-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-gray-800 text-sm truncate">
                          {tr && agent.name_tr ? agent.name_tr : agent.name}
                        </h4>
                        <p className="text-xs text-gray-500 mt-0.5">{reason}</p>
                        {targetSkill && (
                          <span className={`inline-block mt-2 text-xs font-medium px-2 py-0.5 rounded-full ${skillData[targetSkill].score < 40 ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
                            {skillLabel(targetSkill)} <ArrowRight className="w-3 h-3 inline" /> {skillData[targetSkill].score}/100
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Auto-Calibration Panel (admin only) */}
      {isAdmin && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <button onClick={() => setShowCalibration(!showCalibration)} className="w-full flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <Settings className="w-5 h-5 text-teal-500" />
              {tr ? 'Kalibrasyon Ayarları' : 'Auto-Calibration Settings'}
            </h2>
            <span className="text-sm text-gray-400">
              {showCalibration ? (tr ? 'Gizle' : 'Hide') : (tr ? 'Göster' : 'Show')}
            </span>
          </button>

          {showCalibration && (
            <div className="mt-6 space-y-5">
              <p className="text-sm text-gray-500">
                {tr
                  ? 'Zorluk seviyesi geçiş eşiklerini ve minimum oturum sayısını yapılandırın.'
                  : 'Configure score thresholds for difficulty transitions and minimum session requirements.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <CalibrationInput
                  label={tr ? 'Min. Oturum Sayısı' : 'Min Sessions Before Advance'}
                  value={calibration.min_sessions_before_advance}
                  min={1} max={50}
                  onChange={(v) => setCalibration((c) => ({ ...c, min_sessions_before_advance: v }))}
                />
                <CalibrationInput
                  label={tr ? 'Kolay \u2192 Orta E\u015Fi\u011Fi' : 'Easy \u2192 Medium Threshold'}
                  value={calibration.easy_to_medium}
                  min={0} max={100}
                  onChange={(v) => setCalibration((c) => ({ ...c, easy_to_medium: v }))}
                />
                <CalibrationInput
                  label={tr ? 'Orta \u2192 Zor E\u015Fi\u011Fi' : 'Medium \u2192 Hard Threshold'}
                  value={calibration.medium_to_hard}
                  min={0} max={100}
                  onChange={(v) => setCalibration((c) => ({ ...c, medium_to_hard: v }))}
                />
              </div>
              <div className="flex justify-end">
                <button
                  onClick={handleSaveCalibration}
                  disabled={savingCalibration}
                  className="flex items-center gap-2 bg-teal-500 hover:bg-teal-600 text-white px-5 py-2 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {savingCalibration ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {tr ? 'Kaydet' : 'Save'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CalibrationInput({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-600 mb-1">{label}</label>
      <input
        type="number" min={min} max={max} value={value}
        onChange={(e) => onChange(Math.min(max, Math.max(min, parseInt(e.target.value) || min)))}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
      />
    </div>
  );
}
