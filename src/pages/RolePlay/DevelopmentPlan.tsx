import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Target, Loader2, CheckCircle2, BookOpen,
  AlertCircle, X, User, Brain, Archive,
  ChevronDown, ChevronUp, Trash2, Bot,
  GraduationCap, Route, Lightbulb, Star,
  TrendingUp, ArrowRight, Video,
  Repeat, BarChart3, Flag, Sparkles,
  Award, Flame, CircleDot, Play, Music,
  FileText, ExternalLink, Clock
} from 'lucide-react';
import Pagination from '../../components/Pagination';

interface WeakArea {
  area: string;
  severity: string;
  details: string;
  scenarioName?: string;
  criterionName?: string;
  score?: number;
  maxScore?: number;
}

interface RecommendedScenario {
  title: string;
  category: string;
  difficulty: string;
  reason: string;
  agentId?: string;
  avgScore?: number;
  gapAreas?: string[];
}

interface RoadmapPhase {
  phase: number;
  title: string;
  description: string;
  scenarioName: string;
  agentId?: string;
  focusAreas: string[];
  targetScore: number;
  currentScore: number;
  actions: string[];
  trainingType: 'practice' | 'review' | 'video' | 'new_scenario';
  priority: 'critical' | 'high' | 'medium' | 'low';
}

interface DevelopmentPlanData {
  id: string;
  user_id: string;
  title: string;
  description: string;
  weak_areas: WeakArea[];
  recommended_scenarios: RecommendedScenario[];
  mentor_roadmap: RoadmapPhase[];
  mentor_summary: string;
  overall_score: number;
  total_sessions_analyzed: number;
  progress_percentage: number;
  status: string;
  created_at: string;
  updated_at: string;
}

interface QualityScoreData {
  qualityScore?: number;
  summary?: string;
  criteriaEvaluation?: {
    overallCompliance: number;
    totalScore?: number;
    totalMaxScore?: number;
    criteria: {
      name: string;
      score: number;
      maxScore?: number;
      feedback: string;
    }[];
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

interface Session {
  id: string;
  user_id: string;
  agent_id: string;
  score: number | null;
  duration_seconds: number;
  quality_score: QualityScoreData | null;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
  description: string | null;
}

interface TrainingVideo {
  id: string;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string;
  category: string;
  media_type: string;
  duration_seconds: number;
  is_active: boolean;
  agent_id: string | null;
  tags: string[];
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

export default function DevelopmentPlan() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const canCreate = hasPermission('roleplay.development.create');
  const canEdit = hasPermission('roleplay.development.edit');

  const [plans, setPlans] = useState<DevelopmentPlanData[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [trainingVideos, setTrainingVideos] = useState<TrainingVideo[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState('');
  const [generating, setGenerating] = useState(false);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [plansRes, sessionsRes, agentsRes, usersRes, videosRes] = await Promise.all([
        supabase.from('roleplay_development_plans').select('*').eq('tenant_id', userProfile.tenant_id).order('created_at', { ascending: false }),
        supabase.from('roleplay_sessions').select('id, user_id, agent_id, score, duration_seconds, quality_score').eq('tenant_id', userProfile.tenant_id).eq('status', 'completed'),
        supabase.from('ai_agents').select('id, name, name_tr, description').eq('tenant_id', userProfile.tenant_id),
        supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id),
        supabase.from('training_videos').select('id, title, description, video_url, thumbnail_url, category, media_type, duration_seconds, is_active, agent_id, tags').eq('tenant_id', userProfile.tenant_id).eq('is_active', true),
      ]);

      const allPlans = plansRes.data || [];
      const visiblePlans = isAdmin ? allPlans : allPlans.filter(p => p.user_id === user?.id);
      setPlans(visiblePlans);
      setSessions(sessionsRes.data || []);
      setAgents(agentsRes.data || []);
      setTrainingVideos(videosRes.data || []);
      setAllUsers(usersRes.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (userId: string) => {
    const u = allUsers.find(usr => usr.id === userId);
    return u?.full_name || u?.email || '-';
  };

  const getAgentName = (agentId: string) => {
    const a = agents.find(ag => ag.id === agentId);
    return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-');
  };

  const generatePlan = async () => {
    const targetUserId = isAdmin && selectedUser ? selectedUser : user?.id;
    if (!targetUserId || !userProfile?.tenant_id) return;

    try {
      setGenerating(true);
      const userSessions = sessions.filter(s => s.user_id === targetUserId);
      const analyzedSessions = userSessions.filter(s =>
        s.quality_score && typeof s.quality_score === 'object' && 'qualityScore' in s.quality_score
      );

      const weakAreas: WeakArea[] = [];
      const recommendations: RecommendedScenario[] = [];
      const roadmap: RoadmapPhase[] = [];
      let mentorSummary = '';
      let overallScore = 0;

      if (analyzedSessions.length === 0) {
        if (userSessions.length === 0) {
          mentorSummary = tr
            ? 'Henuz tamamlanmis bir oturum bulunmuyor. Gelisim yolculuguna baslamak icin asagidaki senaryolardan birini secip ilk oturumunu tamamla. Ardindan detayli bir yol haritasi hazirlanacak.'
            : 'No completed sessions yet. Start your development journey by picking one of the scenarios below and completing your first session. A detailed roadmap will then be prepared for you.';
          weakAreas.push({
            area: tr ? 'Baslangic Asamasi' : 'Getting Started',
            severity: 'medium',
            details: tr
              ? 'Gelisim plani olusturabilmek icin en az bir senaryo oturumu tamamlamalisiniz. Her tamamlanan oturum otomatik olarak analiz edilecektir.'
              : 'Complete at least one scenario session to generate a meaningful development plan. Every completed session is automatically analyzed.',
          });
        } else {
          mentorSummary = tr
            ? `${userSessions.length} tamamlanmis oturum bulunuyor. Oturum analizleri tamamlandiktan sonra detayli gelisim yol haritasi olusturulacaktir. Analiz sureci otomatik olarak devam etmektedir.`
            : `${userSessions.length} completed sessions found. A detailed development roadmap will be created once session analyses are complete. The analysis process continues automatically.`;
          weakAreas.push({
            area: tr ? 'Analiz Devam Ediyor' : 'Analysis in Progress',
            severity: 'medium',
            details: tr
              ? `${userSessions.length} oturum tamamlanmis, analizler otomatik olarak isleniyor.`
              : `${userSessions.length} sessions completed, analyses are being processed automatically.`,
          });
        }

        agents.forEach(agent => {
          recommendations.push({
            title: tr ? (agent.name_tr || agent.name) : agent.name,
            category: 'practice',
            difficulty: 'medium',
            reason: tr
              ? 'Bu senaryoyu deneyerek deneyim kazanin.'
              : 'Try this scenario to gain experience.',
            agentId: agent.id,
          });
        });
      } else {
        const agentPerf = new Map<string, {
          sessions: typeof analyzedSessions;
          avgQuality: number;
          weakCriteria: { name: string; score: number; maxScore: number; feedback: string; avgPct: number }[];
          allGaps: string[];
          allStrengths: string[];
          avgClarity: number;
          avgProfessionalism: number;
          avgHelpfulness: number;
          avgEfficiency: number;
        }>();

        analyzedSessions.forEach(s => {
          if (!agentPerf.has(s.agent_id)) {
            agentPerf.set(s.agent_id, {
              sessions: [], avgQuality: 0, weakCriteria: [], allGaps: [], allStrengths: [],
              avgClarity: 0, avgProfessionalism: 0, avgHelpfulness: 0, avgEfficiency: 0,
            });
          }
          agentPerf.get(s.agent_id)!.sessions.push(s);
        });

        const avg = (arr: number[]) => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

        agentPerf.forEach((perf, _agentId) => {
          const qualityScores = perf.sessions.map(s => (s.quality_score as QualityScoreData).qualityScore || 0);
          perf.avgQuality = avg(qualityScores);

          const clarityArr: number[] = [], profArr: number[] = [], helpArr: number[] = [], effArr: number[] = [];
          const criteriaAgg = new Map<string, { totalScore: number; totalMax: number; count: number; feedbacks: string[] }>();

          perf.sessions.forEach(s => {
            const qs = s.quality_score as QualityScoreData;
            if (qs.responseQuality) {
              clarityArr.push(qs.responseQuality.clarity);
              profArr.push(qs.responseQuality.professionalism);
              helpArr.push(qs.responseQuality.helpfulness);
              effArr.push(qs.responseQuality.efficiency);
            }
            qs.criteriaEvaluation?.criteria?.forEach(c => {
              if (!criteriaAgg.has(c.name)) criteriaAgg.set(c.name, { totalScore: 0, totalMax: 0, count: 0, feedbacks: [] });
              const agg = criteriaAgg.get(c.name)!;
              agg.totalScore += c.score;
              agg.totalMax += (c.maxScore || 100);
              agg.count += 1;
              if (c.feedback) agg.feedbacks.push(c.feedback);
            });
            if (qs.criteriaEvaluation?.gaps) perf.allGaps.push(...qs.criteriaEvaluation.gaps);
            if (qs.criteriaEvaluation?.strengths) perf.allStrengths.push(...qs.criteriaEvaluation.strengths);
          });

          perf.avgClarity = avg(clarityArr);
          perf.avgProfessionalism = avg(profArr);
          perf.avgHelpfulness = avg(helpArr);
          perf.avgEfficiency = avg(effArr);

          criteriaAgg.forEach((agg, name) => {
            const avgPct = agg.totalMax > 0 ? Math.round((agg.totalScore / agg.totalMax) * 100) : 0;
            if (avgPct < 75) {
              perf.weakCriteria.push({
                name,
                score: Math.round(agg.totalScore / agg.count),
                maxScore: Math.round(agg.totalMax / agg.count),
                feedback: agg.feedbacks[agg.feedbacks.length - 1] || '',
                avgPct,
              });
            }
          });
          perf.weakCriteria.sort((a, b) => a.avgPct - b.avgPct);
        });

        agentPerf.forEach((perf, agentId) => {
          const scenarioName = getAgentName(agentId);

          perf.weakCriteria.forEach(wc => {
            weakAreas.push({
              area: `${scenarioName} - ${wc.name}`,
              severity: wc.avgPct < 40 ? 'high' : wc.avgPct < 60 ? 'medium' : 'low',
              details: wc.feedback || (tr
                ? `Bu kriterde ortalama basari orani %${wc.avgPct}. Hedef: en az %75.`
                : `Average success rate: ${wc.avgPct}%. Target: at least 75%.`),
              scenarioName,
              criterionName: wc.name,
              score: wc.score,
              maxScore: wc.maxScore,
            });
          });

          [...new Set(perf.allGaps)].forEach(gap => {
            if (!weakAreas.some(wa => wa.details === gap && wa.scenarioName === scenarioName)) {
              weakAreas.push({
                area: `${scenarioName} - ${tr ? 'Gelisim Alani' : 'Gap'}`,
                severity: 'medium',
                details: gap,
                scenarioName,
              });
            }
          });

          const rqMetrics = [
            { value: perf.avgClarity, label: tr ? 'Aciklik' : 'Clarity' },
            { value: perf.avgProfessionalism, label: tr ? 'Profesyonellik' : 'Professionalism' },
            { value: perf.avgHelpfulness, label: tr ? 'Yardimcilik' : 'Helpfulness' },
            { value: perf.avgEfficiency, label: tr ? 'Verimlilik' : 'Efficiency' },
          ];
          rqMetrics.forEach(m => {
            if (m.value > 0 && m.value < 65) {
              weakAreas.push({
                area: `${scenarioName} - ${m.label}`,
                severity: m.value < 40 ? 'high' : 'medium',
                details: tr
                  ? `${m.label} skoru ortalama %${m.value}. Bu alanda iyilestirme oneriliyor.`
                  : `${m.label} score averages ${m.value}%. Improvement recommended.`,
                scenarioName,
              });
            }
          });

          const gapNames = perf.weakCriteria.map(wc => wc.name);
          if (perf.avgQuality < 75 || perf.weakCriteria.length > 0) {
            recommendations.push({
              title: scenarioName,
              category: 'improvement',
              difficulty: perf.avgQuality < 40 ? 'easy' : perf.avgQuality < 65 ? 'medium' : 'hard',
              reason: tr
                ? `Ortalama kalite puani: ${perf.avgQuality}/100.${gapNames.length > 0 ? ` Zayif kriterler: ${gapNames.join(', ')}.` : ''}`
                : `Average quality: ${perf.avgQuality}/100.${gapNames.length > 0 ? ` Weak criteria: ${gapNames.join(', ')}.` : ''}`,
              agentId,
              avgScore: perf.avgQuality,
              gapAreas: gapNames,
            });
          }
        });

        const practicedIds = new Set(analyzedSessions.map(s => s.agent_id));
        agents.forEach(agent => {
          if (!practicedIds.has(agent.id)) {
            recommendations.push({
              title: tr ? (agent.name_tr || agent.name) : agent.name,
              category: 'new',
              difficulty: 'medium',
              reason: tr
                ? 'Bu senaryo henuz denenmemis. Farkli senaryolar deneyerek becerilerinizi genisletin.'
                : 'This scenario has not been tried yet. Broaden your skills.',
              agentId: agent.id,
            });
          }
        });

        weakAreas.sort((a, b) => {
          const o: Record<string, number> = { high: 0, medium: 1, low: 2 };
          return (o[a.severity] ?? 1) - (o[b.severity] ?? 1);
        });
        recommendations.sort((a, b) => {
          const o: Record<string, number> = { improvement: 0, new: 1, practice: 2 };
          return (o[a.category] ?? 1) - (o[b.category] ?? 1);
        });

        let phaseNum = 1;
        const sortedAgentPerf = [...agentPerf.entries()].sort((a, b) => a[1].avgQuality - b[1].avgQuality);

        sortedAgentPerf.forEach(([agentId, perf]) => {
          const scenarioName = getAgentName(agentId);

          if (perf.weakCriteria.length > 0 || perf.avgQuality < 60) {
            const criticalCriteria = perf.weakCriteria.filter(c => c.avgPct < 50);
            const mediumCriteria = perf.weakCriteria.filter(c => c.avgPct >= 50);

            if (criticalCriteria.length > 0) {
              roadmap.push({
                phase: phaseNum++,
                title: tr ? `${scenarioName} - Temel Beceri Gelistirme` : `${scenarioName} - Core Skill Building`,
                description: tr
                  ? `Bu senaryoda kritik seviyede zayif kriterleriniz var. Oncelikle bu alanlardaki egitim iceriklerini inceleyin ve en az 2 pratik oturum tamamlayin.`
                  : `You have critically weak criteria in this scenario. Review training content for these areas first, then complete at least 2 practice sessions.`,
                scenarioName,
                agentId,
                focusAreas: criticalCriteria.map(c => c.name),
                targetScore: 70,
                currentScore: perf.avgQuality,
                actions: [
                  ...(tr ? [
                    `Egitim videolari bolumunden "${scenarioName}" ile ilgili icerikleri izleyin`,
                    ...criticalCriteria.map(c => `"${c.name}" kriterinde %${c.avgPct} basari oraniniz var. Hedef: %70. ${c.feedback || ''}`),
                    `En az 2 yeni pratik oturum tamamlayin`,
                  ] : [
                    `Watch training videos related to "${scenarioName}"`,
                    ...criticalCriteria.map(c => `"${c.name}" criterion: ${c.avgPct}% success. Target: 70%. ${c.feedback || ''}`),
                    `Complete at least 2 new practice sessions`,
                  ]),
                ],
                trainingType: 'practice',
                priority: 'critical',
              });
            }

            if (mediumCriteria.length > 0) {
              roadmap.push({
                phase: phaseNum++,
                title: tr ? `${scenarioName} - Performans Iyilestirme` : `${scenarioName} - Performance Improvement`,
                description: tr
                  ? `Bu alanlarda orta seviye gelisim potansiyeliniz var. Odakli pratik yaparak performansinizi yukseltin.`
                  : `You have moderate improvement potential in these areas. Focused practice will elevate your performance.`,
                scenarioName,
                agentId,
                focusAreas: mediumCriteria.map(c => c.name),
                targetScore: 80,
                currentScore: perf.avgQuality,
                actions: [
                  ...(tr ? [
                    ...mediumCriteria.map(c => `"${c.name}" kriterinde %${c.avgPct} basari. Hedef: %80. ${c.feedback || ''}`),
                    `Bu senaryoyu tekrar pratik yapin ve gelisiminizi takip edin`,
                  ] : [
                    ...mediumCriteria.map(c => `"${c.name}" criterion: ${c.avgPct}%. Target: 80%. ${c.feedback || ''}`),
                    `Practice this scenario again and track your improvement`,
                  ]),
                ],
                trainingType: 'practice',
                priority: 'high',
              });
            }
          }

          const weakRQ: string[] = [];
          if (perf.avgClarity > 0 && perf.avgClarity < 65) weakRQ.push(tr ? `Aciklik: %${perf.avgClarity}` : `Clarity: ${perf.avgClarity}%`);
          if (perf.avgProfessionalism > 0 && perf.avgProfessionalism < 65) weakRQ.push(tr ? `Profesyonellik: %${perf.avgProfessionalism}` : `Professionalism: ${perf.avgProfessionalism}%`);
          if (perf.avgHelpfulness > 0 && perf.avgHelpfulness < 65) weakRQ.push(tr ? `Yardimcilik: %${perf.avgHelpfulness}` : `Helpfulness: ${perf.avgHelpfulness}%`);
          if (perf.avgEfficiency > 0 && perf.avgEfficiency < 65) weakRQ.push(tr ? `Verimlilik: %${perf.avgEfficiency}` : `Efficiency: ${perf.avgEfficiency}%`);

          if (weakRQ.length > 0) {
            roadmap.push({
              phase: phaseNum++,
              title: tr ? `${scenarioName} - Iletisim Kalitesi` : `${scenarioName} - Communication Quality`,
              description: tr
                ? `Iletisim kalitesi metrikleriniz hedefin altinda. Bu beceriler tum senaryolarda gecerli oldugundan oncelikli olarak gelistirilmelidir.`
                : `Your communication quality metrics are below target. These skills apply across all scenarios and should be prioritized.`,
              scenarioName,
              agentId,
              focusAreas: weakRQ,
              targetScore: 75,
              currentScore: Math.round((perf.avgClarity + perf.avgProfessionalism + perf.avgHelpfulness + perf.avgEfficiency) / 4),
              actions: tr ? [
                `Egitim videolarindan iletisim teknikleri iceriklerini inceleyin`,
                `Bu senaryoda odakli bir pratik oturum tamamlayin`,
                `Ilerlemenizi sonuclar sayfasindan takip edin`,
              ] : [
                `Review communication technique training content`,
                `Complete a focused practice session in this scenario`,
                `Track your progress from the results page`,
              ],
              trainingType: 'video',
              priority: 'medium',
            });
          }
        });

        agents.forEach(agent => {
          if (!practicedIds.has(agent.id)) {
            roadmap.push({
              phase: phaseNum++,
              title: tr ? `${tr ? (agent.name_tr || agent.name) : agent.name} - Yeni Senaryo Deneyimi` : `${agent.name} - New Scenario Experience`,
              description: tr
                ? `Bu senaryoyu henuz denemediniz. Farkli senaryolar pratik yaparak genel yetkinliginizi artirabilirsiniz.`
                : `You have not tried this scenario yet. Practicing different scenarios broadens your overall competency.`,
              scenarioName: tr ? (agent.name_tr || agent.name) : agent.name,
              agentId: agent.id,
              focusAreas: [tr ? 'Yeni deneyim' : 'New experience'],
              targetScore: 60,
              currentScore: 0,
              actions: tr ? [
                `Bu senaryoyu baslatin ve bir oturum tamamlayin`,
                `Sonuclarinizi gelisim planinizda takip edin`,
              ] : [
                `Start this scenario and complete a session`,
                `Track your results in your development plan`,
              ],
              trainingType: 'new_scenario',
              priority: 'low',
            });
          }
        });

        if (weakAreas.length === 0) {
          overallScore = avg(analyzedSessions.map(s => (s.quality_score as QualityScoreData).qualityScore || 0));
          weakAreas.push({
            area: tr ? 'Basarili Performans' : 'Strong Performance',
            severity: 'low',
            details: tr
              ? `Tum senaryolarda ortalama kalite puaniniz ${overallScore}/100. Harika is cikariyorsunuz!`
              : `Your average quality score across all scenarios is ${overallScore}/100. Great work!`,
          });
        }

        overallScore = avg(analyzedSessions.map(s => (s.quality_score as QualityScoreData).qualityScore || 0));

        const scenarioSummaries = sortedAgentPerf.map(([agentId, perf]) => {
          const name = getAgentName(agentId);
          const weakNames = perf.weakCriteria.map(c => c.name).join(', ');
          const strongNames = [...new Set(perf.allStrengths)].slice(0, 3).join(', ');
          return tr
            ? `${name}: Ortalama ${perf.avgQuality}/100, ${perf.sessions.length} oturum.${weakNames ? ` Zayif alanlar: ${weakNames}.` : ''}${strongNames ? ` Guclu yonler: ${strongNames}.` : ''}`
            : `${name}: Average ${perf.avgQuality}/100, ${perf.sessions.length} sessions.${weakNames ? ` Weak areas: ${weakNames}.` : ''}${strongNames ? ` Strengths: ${strongNames}.` : ''}`;
        });

        const criticalCount = weakAreas.filter(w => w.severity === 'high').length;
        const mediumCount = weakAreas.filter(w => w.severity === 'medium').length;

        mentorSummary = tr
          ? `${analyzedSessions.length} oturum incelendi. Genel performans puani: ${overallScore}/100.\n\n${criticalCount > 0 ? `Oncelikli olarak ele alinmasi gereken ${criticalCount} kritik alan mevcut. ` : ''}${mediumCount > 0 ? `${mediumCount} orta seviye gelisim alani tespit edildi. ` : ''}${criticalCount === 0 && mediumCount === 0 ? 'Tum alanlarda hedefin uzerinde performans gosteriyorsunuz. ' : ''}\n\n${scenarioSummaries.join('\n')}\n\nAsagidaki yol haritasini takip ederek performansinizi sistematik olarak artirabilirsiniz.`
          : `${analyzedSessions.length} sessions reviewed. Overall performance score: ${overallScore}/100.\n\n${criticalCount > 0 ? `${criticalCount} critical areas need priority attention. ` : ''}${mediumCount > 0 ? `${mediumCount} moderate improvement areas identified. ` : ''}${criticalCount === 0 && mediumCount === 0 ? 'Performing above target in all areas. ' : ''}\n\n${scenarioSummaries.join('\n')}\n\nFollow the roadmap below to systematically improve your performance.`;
      }

      const analyzedCount = analyzedSessions.length;
      const totalCount = userSessions.length;
      overallScore = overallScore || (analyzedCount > 0
        ? Math.round(analyzedSessions.reduce((sum, s) => sum + ((s.quality_score as QualityScoreData).qualityScore || 0), 0) / analyzedCount)
        : 0);
      const progress = analyzedCount > 0
        ? Math.min(100, Math.round((overallScore / 100) * 60 + (Math.min(analyzedCount, 20) / 20) * 40))
        : 0;

      const { error } = await supabase.from('roleplay_development_plans').insert({
        tenant_id: userProfile.tenant_id,
        user_id: targetUserId,
        title: tr ? `${getUserName(targetUserId)} - Gelisim Plani` : `${getUserName(targetUserId)} - Development Plan`,
        description: tr
          ? `${totalCount} oturum (${analyzedCount} analiz edilmis) incelenerek olusturulmus senaryo bazli gelisim plani. Ortalama kalite: ${overallScore}/100.`
          : `Scenario-based development plan from ${totalCount} sessions (${analyzedCount} analyzed). Average quality: ${overallScore}/100.`,
        weak_areas: weakAreas.slice(0, 20),
        recommended_scenarios: recommendations.slice(0, 10),
        mentor_roadmap: roadmap,
        mentor_summary: mentorSummary,
        overall_score: overallScore,
        total_sessions_analyzed: analyzedCount,
        progress_percentage: progress,
        status: 'active',
      });

      if (error) throw error;
      setShowCreateModal(false);
      setSelectedUser('');
      fetchData();
    } catch {
      // silent
    } finally {
      setGenerating(false);
    }
  };

  const handleArchive = async (planId: string) => {
    await supabase.from('roleplay_development_plans').update({ status: 'archived' }).eq('id', planId);
    fetchData();
  };

  const handleComplete = async (planId: string) => {
    await supabase.from('roleplay_development_plans').update({ status: 'completed', progress_percentage: 100 }).eq('id', planId);
    fetchData();
  };

  const handleDelete = async (planId: string) => {
    if (!confirm(tr ? 'Bu gelisim planini kalici olarak silmek istediginize emin misiniz?' : 'Are you sure you want to permanently delete this development plan?')) return;
    await supabase.from('roleplay_development_plans').delete().eq('id', planId);
    setExpandedPlan(null);
    fetchData();
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  const activePlans = plans.filter(p => p.status === 'active');
  const completedPlans = plans.filter(p => p.status === 'completed');
  const archivedPlans = plans.filter(p => p.status === 'archived');

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center mb-5 shadow-lg shadow-teal-500/20">
          <Loader2 className="w-8 h-8 animate-spin text-white" />
        </div>
        <p className="text-slate-500 text-sm font-medium">{tr ? 'Veriler yukleniyor...' : 'Loading data...'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {tr ? 'Gelisim Planlari' : 'Development Plans'}
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            {tr ? 'Oturum sonuclarina dayali kisisel gelisim onerileri ve yol haritasi' : 'Personal development recommendations and roadmap based on session results'}
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 rounded-xl hover:from-teal-700 hover:to-emerald-700 transition-all shadow-md shadow-teal-600/20 hover:shadow-lg hover:shadow-teal-600/30"
          >
            <Sparkles className="w-4 h-4" />
            {tr ? 'Yeni Plan Olustur' : 'Generate New Plan'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: tr ? 'Aktif Plan' : 'Active', value: activePlans.length, icon: Flame, gradient: 'from-teal-500 to-emerald-500', bgLight: 'bg-teal-50', textColor: 'text-teal-700' },
          { label: tr ? 'Tamamlanan' : 'Completed', value: completedPlans.length, icon: Award, gradient: 'from-emerald-500 to-green-500', bgLight: 'bg-emerald-50', textColor: 'text-emerald-700' },
          { label: tr ? 'Arsiv' : 'Archived', value: archivedPlans.length, icon: Archive, gradient: 'from-slate-400 to-slate-500', bgLight: 'bg-slate-50', textColor: 'text-slate-600' },
          { label: tr ? 'Kullanici' : 'Users', value: new Set(plans.map(p => p.user_id)).size, icon: User, gradient: 'from-sky-500 to-blue-500', bgLight: 'bg-sky-50', textColor: 'text-sky-700' },
        ].map((stat, i) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-200/80 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 bg-gradient-to-br ${stat.gradient} rounded-xl flex items-center justify-center shadow-sm`}>
                <stat.icon className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{stat.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-0.5 leading-none">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {plans.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-16 text-center">
          <div className="w-20 h-20 bg-gradient-to-br from-teal-50 to-emerald-50 rounded-3xl flex items-center justify-center mx-auto mb-5 border border-teal-100">
            <GraduationCap className="w-10 h-10 text-teal-500" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 mb-2">
            {tr ? 'Henuz gelisim plani olusturulmamis' : 'No development plans yet'}
          </h3>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">
            {tr ? 'Tamamlanan oturumlariniz otomatik olarak analiz edilerek size ozel gelisim plani hazirlenir.' : 'Your completed sessions are automatically analyzed to create personalized development plans.'}
          </p>
          {canCreate && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 rounded-xl hover:from-teal-700 hover:to-emerald-700 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              {tr ? 'Ilk Planini Olustur' : 'Create Your First Plan'}
            </button>
          )}
        </div>
      ) : (
        <PlansList
          plans={plans}
          expandedPlan={expandedPlan}
          setExpandedPlan={setExpandedPlan}
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          itemsPerPage={itemsPerPage}
          setItemsPerPage={setItemsPerPage}
          tr={tr}
          canEdit={canEdit}
          isAdmin={isAdmin}
          formatDate={formatDate}
          trainingVideos={trainingVideos}
          onComplete={handleComplete}
          onArchive={handleArchive}
          onDelete={handleDelete}
        />
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-gradient-to-r from-teal-600 to-emerald-600 px-6 py-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                    <GraduationCap className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">{tr ? 'Gelisim Plani Olustur' : 'Generate Development Plan'}</h3>
                    <p className="text-teal-100 text-xs">{tr ? 'Oturum verilerine dayali kisisel analiz' : 'Personal analysis based on session data'}</p>
                  </div>
                </div>
                <button onClick={() => setShowCreateModal(false)} className="text-white/70 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-5">
              {isAdmin && (
                <div>
                  <label className="text-sm font-semibold text-slate-700 mb-2 block">{tr ? 'Kullanici' : 'User'}</label>
                  <select value={selectedUser} onChange={e => setSelectedUser(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm bg-slate-50 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 focus:bg-white outline-none transition-all">
                    <option value="">{tr ? 'Kendiniz icin olustur' : 'Generate for yourself'}</option>
                    {allUsers.map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
                  </select>
                </div>
              )}
              <div className="bg-teal-50/50 border border-teal-100 rounded-xl p-4">
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Brain className="w-4 h-4 text-teal-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-teal-800 mb-1">{tr ? 'Nasil Calisir?' : 'How It Works'}</p>
                    <p className="text-xs text-teal-700 leading-relaxed">
                      {tr
                        ? 'Tamamlanan oturumlarinizdaki kalite puanlari, kriter degerlendirmeleri ve performans metrikleri incelenerek size ozel bir gelisim yol haritasi olusturulur.'
                        : 'Your completed session quality scores, criteria evaluations, and performance metrics are examined to create a personalized development roadmap.'}
                    </p>
                  </div>
                </div>
              </div>
              <button onClick={generatePlan} disabled={generating}
                className="w-full flex items-center justify-center gap-2.5 py-3 bg-gradient-to-r from-teal-600 to-emerald-600 text-white rounded-xl text-sm font-semibold disabled:opacity-50 hover:from-teal-700 hover:to-emerald-700 transition-all shadow-md shadow-teal-600/20">
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {generating ? (tr ? 'Plan Hazirlaniyor...' : 'Generating Plan...') : (tr ? 'Plan Olustur' : 'Generate Plan')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PlansList({
  plans, expandedPlan, setExpandedPlan, currentPage, setCurrentPage,
  itemsPerPage, setItemsPerPage, tr, canEdit, isAdmin, formatDate,
  trainingVideos, onComplete, onArchive, onDelete,
}: {
  plans: DevelopmentPlanData[];
  expandedPlan: string | null;
  setExpandedPlan: (id: string | null) => void;
  currentPage: number;
  setCurrentPage: (p: number) => void;
  itemsPerPage: number;
  setItemsPerPage: (n: number) => void;
  tr: boolean;
  canEdit: boolean;
  isAdmin: boolean;
  formatDate: (d: string) => string;
  trainingVideos: TrainingVideo[];
  onComplete: (id: string) => void;
  onArchive: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const totalPages = Math.ceil(plans.length / itemsPerPage);
  const safePage = Math.min(currentPage, totalPages || 1);
  const paginatedPlans = plans.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  const scoreColor = (score: number) =>
    score >= 80 ? 'from-emerald-500 to-green-500' :
    score >= 60 ? 'from-amber-500 to-orange-500' :
    'from-red-500 to-rose-500';

  const scoreTextColor = (score: number) =>
    score >= 80 ? 'text-emerald-700' : score >= 60 ? 'text-amber-700' : 'text-red-700';

  const scoreBg = (score: number) =>
    score >= 80 ? 'bg-emerald-50 border-emerald-200' : score >= 60 ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200';

  return (
    <div className="space-y-3">
      {paginatedPlans.map(plan => {
        const isExpanded = expandedPlan === plan.id;
        return (
          <div key={plan.id} className={`bg-white rounded-2xl border transition-all ${isExpanded ? 'border-teal-200 shadow-lg shadow-teal-500/5' : 'border-slate-200/80 shadow-sm hover:shadow-md'}`}>
            <button
              onClick={() => setExpandedPlan(isExpanded ? null : plan.id)}
              className="w-full p-5 text-left flex items-center gap-4 transition-colors"
            >
              <div className="relative flex-shrink-0">
                {plan.overall_score > 0 ? (
                  <div className="w-14 h-14 relative">
                    <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                      <circle cx="28" cy="28" r="24" fill="none" stroke="#e2e8f0" strokeWidth="4" />
                      <circle
                        cx="28" cy="28" r="24" fill="none"
                        strokeWidth="4"
                        strokeLinecap="round"
                        className={`${plan.overall_score >= 80 ? 'stroke-emerald-500' : plan.overall_score >= 60 ? 'stroke-amber-500' : 'stroke-red-500'}`}
                        strokeDasharray={`${(plan.overall_score / 100) * 150.8} 150.8`}
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className={`text-sm font-bold ${scoreTextColor(plan.overall_score)}`}>{plan.overall_score}</span>
                    </div>
                  </div>
                ) : (
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                    plan.status === 'active' ? 'bg-gradient-to-br from-teal-500 to-emerald-500'
                      : plan.status === 'completed' ? 'bg-gradient-to-br from-emerald-500 to-green-500'
                      : 'bg-slate-300'
                  }`}>
                    <GraduationCap className="w-6 h-6 text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900">{plan.title}</h3>
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                    plan.status === 'active' ? 'bg-teal-100 text-teal-700'
                      : plan.status === 'completed' ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {plan.status === 'active' ? (tr ? 'Aktif' : 'Active')
                      : plan.status === 'completed' ? (tr ? 'Tamamlandi' : 'Completed')
                      : (tr ? 'Arsiv' : 'Archived')}
                  </span>
                </div>
                <p className="text-xs text-slate-500 line-clamp-1 mb-2">{plan.description}</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-slate-100 rounded-full h-1.5 max-w-[180px]">
                    <div
                      className={`h-1.5 rounded-full bg-gradient-to-r transition-all ${scoreColor(plan.overall_score || plan.progress_percentage)}`}
                      style={{ width: `${plan.progress_percentage}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600">{plan.progress_percentage}%</span>
                  {plan.total_sessions_analyzed > 0 && (
                    <span className="text-[10px] text-slate-400">
                      {plan.total_sessions_analyzed} {tr ? 'oturum' : 'sessions'}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 flex-shrink-0">
                <span className="text-xs text-slate-400 hidden sm:block">{formatDate(plan.created_at)}</span>
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${isExpanded ? 'bg-teal-50' : 'bg-slate-50'}`}>
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-teal-600" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </div>
              </div>
            </button>

            {isExpanded && (
              <ExpandedPlanContent
                plan={plan}
                tr={tr}
                canEdit={canEdit}
                isAdmin={isAdmin}
                scoreBg={scoreBg}
                trainingVideos={trainingVideos}
                onComplete={() => onComplete(plan.id)}
                onArchive={() => onArchive(plan.id)}
                onDelete={() => onDelete(plan.id)}
              />
            )}
          </div>
        );
      })}

      {plans.length > itemsPerPage && (
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={plans.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
          labelTotal={tr ? 'plan' : 'plans'}
          labelPerPage={tr ? 'Sayfa basina:' : 'Per page:'}
          labelOf={tr ? '/' : 'of'}
        />
      )}
    </div>
  );
}

function matchTrainingVideos(
  videos: TrainingVideo[],
  plan: DevelopmentPlanData,
): TrainingVideo[] {
  if (!videos.length) return [];

  const agentIds = new Set<string>();
  plan.mentor_roadmap?.forEach(phase => {
    if (phase.agentId) agentIds.add(phase.agentId);
  });
  plan.recommended_scenarios?.forEach(rec => {
    if (rec.agentId) agentIds.add(rec.agentId);
  });

  const weakKeywords: string[] = [];
  plan.weak_areas?.forEach(wa => {
    if (wa.criterionName) weakKeywords.push(wa.criterionName.toLowerCase());
    if (wa.area) weakKeywords.push(wa.area.toLowerCase());
  });
  plan.mentor_roadmap?.forEach(phase => {
    phase.focusAreas?.forEach(fa => weakKeywords.push(fa.toLowerCase()));
  });

  const scored = videos.map(v => {
    let score = 0;
    if (v.agent_id && agentIds.has(v.agent_id)) score += 10;
    const vTags = (v.tags || []).map(t => t.toLowerCase());
    const vTitle = v.title.toLowerCase();
    const vDesc = v.description.toLowerCase();
    weakKeywords.forEach(kw => {
      if (vTags.some(tag => tag.includes(kw) || kw.includes(tag))) score += 5;
      if (vTitle.includes(kw)) score += 3;
      if (vDesc.includes(kw)) score += 1;
    });
    return { video: v, score };
  });

  return scored
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(s => s.video);
}

function getVideosForPhase(
  videos: TrainingVideo[],
  phase: RoadmapPhase,
): TrainingVideo[] {
  if (!videos.length) return [];

  const phaseKeywords = phase.focusAreas.map(fa => fa.toLowerCase());
  phaseKeywords.push(phase.scenarioName.toLowerCase());

  return videos.filter(v => {
    if (v.agent_id && phase.agentId && v.agent_id === phase.agentId) return true;
    const vTags = (v.tags || []).map(t => t.toLowerCase());
    const vTitle = v.title.toLowerCase();
    return phaseKeywords.some(kw =>
      vTags.some(tag => tag.includes(kw) || kw.includes(tag)) || vTitle.includes(kw)
    );
  });
}

function ExpandedPlanContent({
  plan, tr, canEdit, isAdmin, scoreBg, trainingVideos, onComplete, onArchive, onDelete,
}: {
  plan: DevelopmentPlanData;
  tr: boolean;
  canEdit: boolean;
  isAdmin: boolean;
  scoreBg: (s: number) => string;
  trainingVideos: TrainingVideo[];
  onComplete: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const matchedVideos = matchTrainingVideos(trainingVideos, plan);
  const hasTrainingContent = matchedVideos.length > 0;
  const [activeTab, setActiveTab] = useState<'roadmap' | 'areas' | 'scenarios' | 'training'>('roadmap');

  const hasRoadmap = plan.mentor_roadmap && plan.mentor_roadmap.length > 0;
  const hasMentorSummary = plan.mentor_summary && plan.mentor_summary.length > 0;

  return (
    <div className="border-t border-slate-100">
      {hasMentorSummary && (
        <div className="px-6 pt-6">
          <div className="bg-gradient-to-br from-slate-50 to-slate-100/50 rounded-2xl border border-slate-200 p-6">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center flex-shrink-0 shadow-sm">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="text-sm font-bold text-slate-800">{tr ? 'Mentor Degerlendirmesi' : 'Mentor Assessment'}</h4>
                  {plan.total_sessions_analyzed > 0 && (
                    <span className="text-[10px] font-medium text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                      {plan.total_sessions_analyzed} {tr ? 'oturum' : 'sessions'}
                    </span>
                  )}
                </div>
                <div className="text-[13px] text-slate-600 leading-[1.7] whitespace-pre-line">{plan.mentor_summary}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {hasRoadmap && (
        <div className="px-6 pt-5">
          <div className="flex items-center gap-1 bg-slate-100/80 rounded-xl p-1">
            {[
              { key: 'roadmap' as const, label: tr ? 'Yol Haritasi' : 'Roadmap', icon: Route },
              { key: 'areas' as const, label: tr ? 'Gelisim Alanlari' : 'Improvement Areas', icon: Target },
              { key: 'scenarios' as const, label: tr ? 'Oneriler' : 'Recommendations', icon: Lightbulb },
              ...(hasTrainingContent ? [{ key: 'training' as const, label: tr ? 'Egitim Icerikleri' : 'Training Content', icon: BookOpen }] : []),
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === tab.key
                    ? 'bg-white shadow-sm text-slate-900 border border-slate-200/80'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
                {tab.key === 'training' && (
                  <span className="ml-1 text-[9px] bg-teal-100 text-teal-700 px-1.5 py-0.5 rounded-full font-bold">{matchedVideos.length}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="px-6 pb-6 pt-5">
        {(activeTab === 'roadmap' && hasRoadmap) && (
          <RoadmapView phases={plan.mentor_roadmap} tr={tr} trainingVideos={trainingVideos} />
        )}

        {(activeTab === 'areas' || !hasRoadmap) && (
          <WeakAreasSection weakAreas={plan.weak_areas} tr={tr} />
        )}

        {(activeTab === 'scenarios' || !hasRoadmap) && plan.recommended_scenarios && plan.recommended_scenarios.length > 0 && (
          <RecommendedSection recommendations={plan.recommended_scenarios} tr={tr} />
        )}

        {activeTab === 'training' && hasTrainingContent && (
          <TrainingRecommendations videos={matchedVideos} tr={tr} />
        )}

        <div className="flex items-center gap-2 pt-4 mt-4 border-t border-slate-100">
          {plan.status === 'active' && canEdit && (
            <>
              <button onClick={onComplete}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-semibold hover:bg-emerald-100 transition-colors border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />{tr ? 'Tamamla' : 'Complete'}
              </button>
              <button onClick={onArchive}
                className="flex items-center gap-2 px-4 py-2 bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-100 transition-colors border border-slate-200">
                <Archive className="w-3.5 h-3.5" />{tr ? 'Arsivle' : 'Archive'}
              </button>
            </>
          )}
          {isAdmin && (
            <button onClick={onDelete}
              className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-xl text-xs font-semibold hover:bg-red-100 transition-colors border border-red-200 ml-auto">
              <Trash2 className="w-3.5 h-3.5" />{tr ? 'Sil' : 'Delete'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function RoadmapView({ phases, tr, trainingVideos }: { phases: RoadmapPhase[]; tr: boolean; trainingVideos: TrainingVideo[] }) {
  const priorityConfig: Record<string, { gradient: string; bg: string; text: string; border: string; label: string; iconBg: string }> = {
    critical: { gradient: 'from-red-500 to-rose-600', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', label: tr ? 'Kritik' : 'Critical', iconBg: 'bg-red-500' },
    high: { gradient: 'from-amber-500 to-orange-500', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', label: tr ? 'Yuksek' : 'High', iconBg: 'bg-amber-500' },
    medium: { gradient: 'from-sky-500 to-blue-500', bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200', label: tr ? 'Orta' : 'Medium', iconBg: 'bg-sky-500' },
    low: { gradient: 'from-slate-400 to-slate-500', bg: 'bg-slate-50', text: 'text-slate-600', border: 'border-slate-200', label: tr ? 'Dusuk' : 'Low', iconBg: 'bg-slate-400' },
  };

  const trainingTypeConfig: Record<string, { icon: typeof Target; label: string; color: string }> = {
    practice: { icon: Repeat, label: tr ? 'Pratik' : 'Practice', color: 'text-teal-600 bg-teal-50 border-teal-200' },
    review: { icon: BookOpen, label: tr ? 'Inceleme' : 'Review', color: 'text-blue-600 bg-blue-50 border-blue-200' },
    video: { icon: Video, label: tr ? 'Video' : 'Video', color: 'text-violet-600 bg-violet-50 border-violet-200' },
    new_scenario: { icon: Star, label: tr ? 'Yeni' : 'New', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Route className="w-4 h-4 text-teal-600" />
          {tr ? 'Gelisim Yol Haritasi' : 'Development Roadmap'}
        </h4>
        <span className="text-[11px] text-slate-500 font-medium">
          {phases.length} {tr ? 'asama' : 'phases'}
        </span>
      </div>

      <div className="relative">
        <div className="absolute left-6 top-8 bottom-8 w-px bg-gradient-to-b from-teal-300 via-slate-200 to-slate-100" />

        <div className="space-y-3">
          {phases.map((phase, i) => {
            const pConfig = priorityConfig[phase.priority] || priorityConfig.medium;
            const tConfig = trainingTypeConfig[phase.trainingType] || trainingTypeConfig.practice;
            const TIcon = tConfig.icon;
            const progressPct = phase.targetScore > 0 ? Math.min(100, Math.round((phase.currentScore / phase.targetScore) * 100)) : 0;
            const phaseVideos = getVideosForPhase(trainingVideos, phase);

            return (
              <div key={i} className="relative pl-14">
                <div className={`absolute left-[14px] top-5 w-[25px] h-[25px] rounded-lg flex items-center justify-center text-[10px] font-bold z-10 text-white shadow-sm ${pConfig.iconBg}`}>
                  {phase.phase}
                </div>

                <div className={`rounded-xl border p-5 ${pConfig.bg} ${pConfig.border} transition-all hover:shadow-sm`}>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex-1 min-w-0">
                      <h5 className="text-[13px] font-bold text-slate-800 mb-1">{phase.title}</h5>
                      <p className="text-xs text-slate-600 leading-relaxed">{phase.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className={`text-[9px] font-bold px-2 py-1 rounded-lg border ${pConfig.bg} ${pConfig.text} ${pConfig.border}`}>
                        {pConfig.label}
                      </span>
                      <span className={`text-[9px] font-bold px-2 py-1 rounded-lg border flex items-center gap-1 ${tConfig.color}`}>
                        <TIcon className="w-3 h-3" />
                        {tConfig.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 mb-3.5 bg-white/60 rounded-lg px-3 py-2.5 border border-white/80">
                    <div className="flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-[11px] text-slate-500">
                        {tr ? 'Mevcut' : 'Current'}: <strong className="text-slate-700">{phase.currentScore}</strong>
                      </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
                    <div className="flex items-center gap-1.5">
                      <Flag className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-[11px] text-slate-500">
                        {tr ? 'Hedef' : 'Target'}: <strong className="text-emerald-600">{phase.targetScore}</strong>
                      </span>
                    </div>
                    <div className="flex-1 bg-slate-200/50 rounded-full h-2 ml-auto max-w-[120px]">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          progressPct >= 100 ? 'bg-emerald-500' : progressPct >= 60 ? 'bg-amber-500' : 'bg-red-400'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-500">{progressPct}%</span>
                  </div>

                  {phase.focusAreas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3.5">
                      {phase.focusAreas.map((area, j) => (
                        <span key={j} className="text-[10px] px-2.5 py-1 bg-white rounded-lg border border-slate-200 text-slate-700 font-medium shadow-sm">
                          {area}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    {phase.actions.map((action, j) => (
                      <div key={j} className="flex items-start gap-2.5">
                        <div className="w-5 h-5 rounded-md bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">
                          <CircleDot className="w-3 h-3 text-slate-400" />
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">{action}</p>
                      </div>
                    ))}
                  </div>

                  {phaseVideos.length > 0 && (
                    <div className="mt-4 pt-3.5 border-t border-white/60">
                      <div className="flex items-center gap-2 mb-2.5">
                        <BookOpen className="w-3.5 h-3.5 text-teal-600" />
                        <span className="text-[11px] font-bold text-slate-700">
                          {tr ? 'Onerilen Egitim Icerikleri' : 'Recommended Training Content'}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {phaseVideos.slice(0, 3).map(v => (
                          <a
                            key={v.id}
                            href={v.video_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 px-3 py-2 bg-white rounded-lg border border-slate-200 hover:border-teal-300 hover:shadow-sm transition-all group"
                          >
                            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-100 to-emerald-100 flex items-center justify-center flex-shrink-0">
                              {v.media_type === 'audio' ? <Music className="w-3.5 h-3.5 text-teal-600" /> :
                               v.media_type === 'document' ? <FileText className="w-3.5 h-3.5 text-teal-600" /> :
                               <Play className="w-3.5 h-3.5 text-teal-600 ml-0.5" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-semibold text-slate-700 truncate group-hover:text-teal-700 transition-colors">
                                {v.title}
                              </p>
                              {v.duration_seconds > 0 && (
                                <span className="text-[9px] text-slate-400">
                                  {Math.floor(v.duration_seconds / 60)}:{String(v.duration_seconds % 60).padStart(2, '0')}
                                </span>
                              )}
                            </div>
                            <ExternalLink className="w-3 h-3 text-slate-300 group-hover:text-teal-500 transition-colors flex-shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function WeakAreasSection({ weakAreas, tr }: {
  weakAreas: WeakArea[];
  tr: boolean;
}) {
  const scenarioGroups = new Map<string, WeakArea[]>();
  (weakAreas || []).forEach(area => {
    const key = area.scenarioName || (tr ? 'Genel' : 'General');
    if (!scenarioGroups.has(key)) scenarioGroups.set(key, []);
    scenarioGroups.get(key)!.push(area);
  });

  const severityConfig: Record<string, { icon: typeof AlertCircle; bg: string; text: string; border: string; dot: string }> = {
    high: { icon: AlertCircle, bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', dot: 'bg-red-500' },
    medium: { icon: TrendingUp, bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', dot: 'bg-amber-500' },
    low: { icon: CheckCircle2, bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  };

  return (
    <div className="space-y-4">
      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
        <Target className="w-4 h-4 text-amber-500" />
        {tr ? 'Senaryo Bazli Gelisim Alanlari' : 'Scenario-Based Improvement Areas'}
      </h4>

      {[...scenarioGroups.entries()].map(([scenarioName, areas]) => (
        <div key={scenarioName} className="space-y-2">
          <div className="flex items-center gap-2 pb-1">
            <Bot className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">{scenarioName}</span>
            <div className="flex-1 h-px bg-slate-100" />
          </div>
          {areas.map((area, i) => {
            const config = severityConfig[area.severity] || severityConfig.medium;
            const SevIcon = config.icon;
            return (
              <div key={i} className={`rounded-xl border p-4 ${config.bg} ${config.border} transition-all hover:shadow-sm`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2 h-2 rounded-full ${config.dot}`} />
                    <span className="text-[13px] font-semibold text-slate-800">{area.criterionName || area.area}</span>
                    {area.score !== undefined && area.maxScore !== undefined && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${config.text} bg-white border ${config.border}`}>
                        {area.score}/{area.maxScore}
                      </span>
                    )}
                  </div>
                  <span className={`flex items-center gap-1 text-[10px] font-bold uppercase ${config.text}`}>
                    <SevIcon className="w-3 h-3" />
                    {area.severity === 'high' ? (tr ? 'Yuksek' : 'High')
                      : area.severity === 'medium' ? (tr ? 'Orta' : 'Medium')
                      : (tr ? 'Iyi' : 'Good')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed pl-[18px]">{area.details}</p>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function RecommendedSection({ recommendations, tr }: {
  recommendations: RecommendedScenario[];
  tr: boolean;
}) {
  const categoryConfig: Record<string, { label: string; icon: typeof Target; gradient: string; bg: string; text: string }> = {
    improvement: { label: tr ? 'Gelisim' : 'Improve', icon: TrendingUp, gradient: 'from-amber-500 to-orange-500', bg: 'bg-amber-50', text: 'text-amber-700' },
    new: { label: tr ? 'Kesfet' : 'Explore', icon: Star, gradient: 'from-sky-500 to-blue-500', bg: 'bg-sky-50', text: 'text-sky-700' },
    practice: { label: tr ? 'Pratik' : 'Practice', icon: Repeat, gradient: 'from-emerald-500 to-teal-500', bg: 'bg-emerald-50', text: 'text-emerald-700' },
  };

  return (
    <div className="space-y-4">
      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
        <Lightbulb className="w-4 h-4 text-teal-600" />
        {tr ? 'Onerilen Senaryolar' : 'Recommended Scenarios'}
      </h4>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {recommendations.map((rec, i) => {
          const cat = categoryConfig[rec.category] || categoryConfig.practice;
          const CatIcon = cat.icon;
          return (
            <div key={i} className="bg-white rounded-xl p-4 border border-slate-200 hover:shadow-md transition-all group">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${cat.gradient} flex items-center justify-center shadow-sm`}>
                    <CatIcon className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h5 className="text-[13px] font-bold text-slate-800">{rec.title}</h5>
                    <span className={`text-[9px] font-bold uppercase tracking-wide ${cat.text}`}>{cat.label}</span>
                  </div>
                </div>
                {rec.avgScore !== undefined && (
                  <span className={`text-sm font-bold ${
                    rec.avgScore >= 75 ? 'text-emerald-600' : rec.avgScore >= 50 ? 'text-amber-600' : 'text-red-600'
                  }`}>
                    {rec.avgScore}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-500 leading-relaxed mb-3">{rec.reason}</p>

              {rec.avgScore !== undefined && (
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex-1 bg-slate-100 rounded-full h-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-all ${rec.avgScore >= 75 ? 'bg-emerald-500' : rec.avgScore >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                      style={{ width: `${rec.avgScore}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">{rec.avgScore}/100</span>
                </div>
              )}

              {rec.gapAreas && rec.gapAreas.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {rec.gapAreas.map((g, j) => (
                    <span key={j} className="text-[9px] px-2 py-0.5 bg-red-50 text-red-600 rounded-md border border-red-100 font-medium">{g}</span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TrainingRecommendations({ videos, tr }: { videos: TrainingVideo[]; tr: boolean }) {
  const mediaTypeConfig: Record<string, { icon: typeof Video; gradient: string; label: string }> = {
    video: { icon: Video, gradient: 'from-teal-500 to-emerald-500', label: 'Video' },
    audio: { icon: Music, gradient: 'from-amber-500 to-orange-500', label: tr ? 'Ses' : 'Audio' },
    document: { icon: FileText, gradient: 'from-sky-500 to-blue-500', label: tr ? 'Dokuman' : 'Document' },
  };

  const formatDuration = (sec: number) => {
    if (!sec) return '';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-teal-600" />
          {tr ? 'Onerilen Egitim Icerikleri' : 'Recommended Training Content'}
        </h4>
        <span className="text-[11px] text-slate-500 font-medium">
          {videos.length} {tr ? 'icerik' : 'items'}
        </span>
      </div>

      <p className="text-xs text-slate-500 leading-relaxed">
        {tr
          ? 'Zayif alanlariniz ve senaryo sonuclariniz temelinde size ozel onerilen egitim icerikleri.'
          : 'Training content recommended specifically for you based on your weak areas and scenario results.'}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {videos.map(v => {
          const config = mediaTypeConfig[v.media_type] || mediaTypeConfig.video;
          const MIcon = config.icon;
          return (
            <a
              key={v.id}
              href={v.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-lg hover:border-teal-300 transition-all group"
            >
              <div className="relative h-32 bg-slate-900">
                {v.thumbnail_url ? (
                  <img src={v.thumbnail_url} alt={v.title} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                    <MIcon className="w-10 h-10 text-slate-600" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/10 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 scale-75 group-hover:scale-100 transition-all">
                    {v.media_type === 'document' ? <ExternalLink className="w-4 h-4 text-slate-800" /> : <Play className="w-4 h-4 text-slate-800 ml-0.5" />}
                  </div>
                </div>
                <div className="absolute top-2 left-2 flex items-center gap-1.5">
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded bg-gradient-to-r ${config.gradient} text-white`}>
                    {config.label}
                  </span>
                </div>
                {v.duration_seconds > 0 && (
                  <div className="absolute bottom-2 right-2 flex items-center gap-1 px-2 py-0.5 bg-black/70 rounded text-[10px] text-white font-medium">
                    <Clock className="w-2.5 h-2.5" />
                    {formatDuration(v.duration_seconds)}
                  </div>
                )}
              </div>

              <div className="p-3.5">
                <h5 className="text-[13px] font-bold text-slate-800 line-clamp-2 mb-1 group-hover:text-teal-700 transition-colors">
                  {v.title}
                </h5>
                {v.description && (
                  <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed mb-2">{v.description}</p>
                )}
                {v.tags && v.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {v.tags.slice(0, 3).map((tag, i) => (
                      <span key={i} className="text-[9px] px-1.5 py-0.5 bg-teal-50 text-teal-600 rounded border border-teal-200 font-medium">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
