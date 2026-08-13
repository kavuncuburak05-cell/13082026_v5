import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Brain, TrendingUp, MessageSquare, Users, Activity, Download,
  RefreshCw, Sparkles, FileText, Clock, Target, AlertCircle,
  CheckCircle, XCircle, Award, Zap, TrendingDown, Minus, Star,
  Shield, Timer, Bot, Loader2, BarChart3, User, ClipboardList,
  ChevronDown, ChevronUp, Eye, FileSearch, Settings, Save, Code,
  FileSpreadsheet
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { setupFont } from '../../utils/pdfExport';

interface ScoringCriterion {
  name: string;
  description: string;
  maxScore: number;
}

interface Agent {
  id: string;
  name: string;
  name_tr?: string | null;
  persona?: string | null;
  task_properties?: string | null;
  analysis_prompt?: string | null;
  scoring_criteria?: ScoringCriterion[] | null;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

interface Session {
  id: string;
  assignment_id: string;
  user_id: string;
  agent_id: string;
  status: string;
  duration_seconds: number;
  completed_at: string | null;
  transcript: { role: string; text: string }[] | null;
}

interface AnalysisResult {
  summary: string;
  totalSessions: number;
  avgDuration: number;
  topics: {
    name: string;
    count: number;
    sentiment: 'positive' | 'neutral' | 'negative';
    examples: string[];
  }[];
  commonQuestions: {
    question: string;
    frequency: number;
  }[];
  userSentiment: {
    positive: number;
    neutral: number;
    negative: number;
  };
  insights: string[];
  recommendations: string[];
  qualityScore?: number;
  responseQuality?: {
    clarity: number;
    professionalism: number;
    helpfulness: number;
    efficiency: number;
  };
  performanceMetrics?: {
    avgResponseTime: number;
    resolutionRate: number;
    userSatisfaction: number;
  };
  trendingIssues?: {
    issue: string;
    count: number;
    trend: 'up' | 'down' | 'stable';
  }[];
  criteriaEvaluation?: {
    overallCompliance: number;
    totalScore?: number;
    totalMaxScore?: number;
    criteria: {
      name: string;
      score: number;
      maxScore?: number;
      feedback: string;
      observations: string[];
      evaluation: string;
      transcriptEvidence?: (string | null)[];
    }[];
    strengths: string[];
    gaps: string[];
  };
}

export default function RolePlayAnalytics() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';

  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [selectedUser, setSelectedUser] = useState('all');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [useQualityCriteria, setUseQualityCriteria] = useState(true);
  const [criteriaExpanded, setCriteriaExpanded] = useState(false);
  const [promptEditorOpen, setPromptEditorOpen] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [promptSaved, setPromptSaved] = useState(false);

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const currentAgent = agents.find(a => a.id === selectedAgent);
  const hasTaskProperties = !!(currentAgent?.task_properties?.trim());
  const hasScoringCriteriaUI = Array.isArray(currentAgent?.scoring_criteria) && (currentAgent?.scoring_criteria?.length || 0) > 0;

  useEffect(() => {
    loadAgents();
  }, []);

  useEffect(() => {
    if (selectedAgent) loadSessions();
  }, [selectedAgent, selectedUser]);

  useEffect(() => {
    if (currentAgent) {
      setCustomPrompt(currentAgent.analysis_prompt || '');
      setPromptSaved(false);
    }
  }, [selectedAgent]);

  const loadAgents = async () => {
    if (!userProfile?.tenant_id) return;
    const { data } = await supabase
      .from('ai_agents')
      .select('id, name, name_tr, persona, task_properties, analysis_prompt, scoring_criteria')
      .eq('tenant_id', userProfile.tenant_id)
      .order('name');
    setAgents(data || []);

    if (isAdmin) {
      const { data: users } = await supabase
        .from('user_profiles')
        .select('id, email, full_name')
        .eq('tenant_id', userProfile.tenant_id)
        .order('full_name');
      setAllUsers(users || []);
    }
  };

  const loadSessions = async () => {
    if (!userProfile?.tenant_id || !selectedAgent) return;
    try {
      setLoading(true);
      setError('');
      let query = supabase
        .from('roleplay_sessions')
        .select('id, assignment_id, user_id, agent_id, status, duration_seconds, completed_at, transcript')
        .eq('tenant_id', userProfile.tenant_id)
        .eq('agent_id', selectedAgent)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false });

      if (selectedUser !== 'all') {
        query = query.eq('user_id', selectedUser);
      }

      const { data, error: err } = await query;
      if (err) throw err;
      setSessions(data || []);
    } catch (err) {
      setError(tr ? 'Oturumlar yüklenirken hata oluştu' : 'Error loading sessions');
    } finally {
      setLoading(false);
    }
  };

  const saveCustomPrompt = async () => {
    if (!selectedAgent) return;
    setSavingPrompt(true);
    try {
      await supabase
        .from('ai_agents')
        .update({ analysis_prompt: customPrompt })
        .eq('id', selectedAgent);
      const updated = agents.map(a => a.id === selectedAgent ? { ...a, analysis_prompt: customPrompt } : a);
      setAgents(updated);
      setPromptSaved(true);
      setTimeout(() => setPromptSaved(false), 3000);
    } catch {
      setError(tr ? 'Prompt kaydedilemedi' : 'Failed to save prompt');
    } finally {
      setSavingPrompt(false);
    }
  };

  const getDefaultPrompt = (lang: boolean, qualityCriteriaText: string, criteriaJsonBlock: string, criteriaInstruction: string) => {
    return `You are an expert training session analyst specialized in roleplay and simulation exercises. Analyze the conversation transcripts between users and AI agents, and provide a detailed JSON report in ${lang ? 'Turkish' : 'English'} with the following structure:
{
  "summary": "Brief overview analyzing the quality and patterns of training sessions${qualityCriteriaText ? ', including compliance with defined quality criteria' : ''}",
  "topics": [{"name": "topic name", "count": number, "sentiment": "positive/neutral/negative", "examples": ["example1"]}],
  "commonQuestions": [{"question": "question text", "frequency": number}],
  "userSentiment": {"positive": number, "neutral": number, "negative": number},
  "insights": ["insight1", "insight2"],
  "recommendations": ["recommendation1", "recommendation2"],
  "qualityScore": number (0-100, overall training quality),
  "responseQuality": {"clarity": number (0-100), "professionalism": number (0-100), "helpfulness": number (0-100), "efficiency": number (0-100)},
  "performanceMetrics": {"avgResponseTime": number (seconds), "resolutionRate": number (0-100), "userSatisfaction": number (0-100)},
  "trendingIssues": [{"issue": "issue description", "count": number, "trend": "up/down/stable"}]${criteriaJsonBlock}
}
Focus on training effectiveness, communication skills, and areas for improvement.${criteriaInstruction}`;
  };

  const analyzeSessions = async () => {
    if (sessions.length === 0) {
      setError(tr ? 'Analiz için oturum bulunamadı' : 'No sessions found for analysis');
      return;
    }

    const sessionsWithTranscript = sessions.filter(
      s => s.transcript && s.transcript.length > 0
    );

    if (sessionsWithTranscript.length === 0) {
      setError(tr ? 'Analiz için görüşme metni bulunamadı' : 'No transcripts found for analysis');
      return;
    }

    try {
      setAnalyzing(true);
      setError('');

      const transcripts = sessionsWithTranscript.map(s =>
        (s.transcript || []).map(t => `[${t.role}]: ${t.text}`).join('\n')
      ).join('\n\n---\n\n');

      const { data: tenant } = await supabase
        .from('tenants')
        .select('groq_api_key, openai_api_key, gemini_api_key')
        .eq('id', userProfile?.tenant_id)
        .maybeSingle();

      const apiKey = tenant?.groq_api_key || tenant?.openai_api_key || tenant?.gemini_api_key;

      if (!apiKey) {
        setError(tr
          ? 'AI analizi için API anahtarı bulunamadı. Lütfen API Yönetiminden API anahtarınızı ekleyin.'
          : 'No AI API key found. Please add your API key in API Management.');
        setAnalyzing(false);
        return;
      }

      const scoringCriteria = currentAgent?.scoring_criteria;
      const hasScoringCriteria = Array.isArray(scoringCriteria) && scoringCriteria.length > 0;
      const totalMaxScore = hasScoringCriteria
        ? scoringCriteria.reduce((sum: number, c: ScoringCriterion) => sum + (c.maxScore || 0), 0)
        : 0;
      const scoringText = hasScoringCriteria
        ? '\n\nStructured Scoring Criteria (Total: ' + totalMaxScore + ' points):\n' + scoringCriteria.map((c: ScoringCriterion, i: number) =>
            `${i + 1}. "${c.name}" (Max: ${c.maxScore} points)${c.description ? `\n   Description: ${c.description}` : ''}`
          ).join('\n')
        : '';
      const qualityCriteriaText = (useQualityCriteria && (hasTaskProperties || hasScoringCriteria))
        ? ((currentAgent?.task_properties?.trim() || '') + scoringText).trim()
        : '';

      const criteriaJsonExample = hasScoringCriteria && useQualityCriteria
        ? scoringCriteria.map((c: ScoringCriterion) =>
            `      {"name": "${c.name}", "maxScore": ${c.maxScore}, "score": "number (0-${c.maxScore})", "feedback": "brief one-line summary", "observations": ["observation1", "observation2"], "evaluation": "detailed paragraph", "transcriptEvidence": ["verbatim quote from transcript or null if not found", "verbatim quote or null"]}`
          ).join(',\n')
        : `      {"name": "criterion name", "maxScore": 100, "score": "number (0-maxScore)", "feedback": "brief one-line summary", "observations": ["observation1", "observation2"], "evaluation": "detailed paragraph", "transcriptEvidence": ["verbatim quote from transcript or null", "verbatim quote or null"]}`;

      const criteriaJsonBlock = qualityCriteriaText
        ? `,
  "criteriaEvaluation": {
    "overallCompliance": number (0-100, how well users met the quality criteria overall),
    "totalScore": number (sum of all criteria scores),
    "totalMaxScore": ${totalMaxScore || 100},
    "criteria": [
${criteriaJsonExample}
    ],
    "strengths": ["areas where users performed well relative to quality criteria"],
    "gaps": ["areas where users fell short of quality criteria expectations"]
  }`
        : '';

      const criteriaInstruction = qualityCriteriaText
        ? `\n\nIMPORTANT - QUALITY CRITERIA EVALUATION: The following quality criteria / task properties have been defined for this training scenario. You MUST evaluate all sessions against these criteria and include a "criteriaEvaluation" section in your response.

CRITICAL: You MUST evaluate EVERY single criterion listed below. Do NOT skip or combine any criteria. Each criterion must appear as a separate entry in the "criteria" array with its EXACT name.

For EACH criterion:
1. Give a score from 0 to that criterion's maxScore value (e.g., if maxScore is 20, score must be 0-20)
2. Provide "observations" - a list of 2-5 specific, concrete observations from the actual transcript conversations. Reference real dialogue examples and quote actual phrases used.
3. Provide "evaluation" - a detailed paragraph (3-5 sentences minimum) analyzing user performance for that criterion. Include what was done well, what was lacking, and cite specific examples from the transcripts.
4. Provide brief "feedback" as a one-line summary.
5. Include "maxScore" - the maximum points for this criterion.
6. CRITICAL - "transcriptEvidence" RULES:
   - For EACH observation, you MUST search the transcript text and find the EXACT sentence or phrase that triggered that observation.
   - The evidence MUST be a VERBATIM copy-paste from the transcript. Do NOT paraphrase, summarize, or rephrase.
   - If you CANNOT find an exact matching quote in the transcript for an observation, set that entry to null. NEVER fabricate or invent quotes.
   - Each transcriptEvidence entry maps 1:1 to its corresponding observation in the same index order.
   - Example: if observations has 3 items and only observation #1 and #3 have matching transcript quotes, then transcriptEvidence should be ["exact quote 1", null, "exact quote 3"].
   - The quotes must exist WORD FOR WORD in the provided transcript text. Do not modify them in any way.

Also provide "totalScore" (sum of all criteria scores) and "totalMaxScore" (${totalMaxScore || 100}).
Identify overall strengths and gaps. Be thorough and specific - do NOT give generic feedback. Every observation and evaluation must reference actual behavior seen in the transcripts.

The quality criteria are:\n\n${qualityCriteriaText}`
        : '';

      const defaultPrompt = getDefaultPrompt(tr, qualityCriteriaText, criteriaJsonBlock, criteriaInstruction);
      const systemPrompt = (customPrompt.trim())
        ? `${customPrompt.trim()}\n\n${criteriaInstruction}`
        : defaultPrompt;

      const userPrompt = `Analyze these training session conversations and extract key insights:\n\n${transcripts.slice(0, 15000)}`;

      let analysisText = '';

      if (tenant?.groq_api_key) {
        try {
          const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tenant.groq_api_key}` },
            body: JSON.stringify({
              model: 'llama-3.3-70b-versatile',
              messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
              temperature: 0.7, max_tokens: 4000
            })
          });
          if (!response.ok) throw new Error('Groq failed');
          const result = await response.json();
          analysisText = result.choices[0].message.content;
        } catch {
          if (tenant?.openai_api_key) {
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tenant.openai_api_key}` },
              body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
                temperature: 0.7, max_tokens: 4000
              })
            });
            if (!response.ok) throw new Error('OpenAI failed');
            const result = await response.json();
            analysisText = result.choices[0].message.content;
          } else if (tenant?.gemini_api_key) {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${tenant.gemini_api_key}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
                generationConfig: { temperature: 0.7, maxOutputTokens: 4096 }
              })
            });
            if (!response.ok) throw new Error('Gemini failed');
            const result = await response.json();
            analysisText = result.candidates[0].content.parts[0].text;
          } else {
            throw new Error('All AI APIs failed');
          }
        }
      } else if (tenant?.openai_api_key) {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tenant.openai_api_key}` },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
            temperature: 0.7, max_tokens: 2000
          })
        });
        if (!response.ok) throw new Error('OpenAI failed');
        const result = await response.json();
        analysisText = result.choices[0].message.content;
      } else if (tenant?.gemini_api_key) {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${tenant.gemini_api_key}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
          })
        });
        if (!response.ok) throw new Error('Gemini failed');
        const result = await response.json();
        analysisText = result.candidates[0].content.parts[0].text;
      }

      let parsedResult;
      try {
        const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found');
        }
      } catch {
        parsedResult = {
          summary: analysisText,
          topics: [],
          commonQuestions: [],
          userSentiment: { positive: 0, neutral: 0, negative: 0 },
          insights: [analysisText],
          recommendations: []
        };
      }

      if (parsedResult.criteriaEvaluation?.criteria) {
        const transcriptLower = transcripts.toLowerCase();
        parsedResult.criteriaEvaluation.criteria = parsedResult.criteriaEvaluation.criteria.map((c: any) => {
          if (!c.transcriptEvidence || !Array.isArray(c.transcriptEvidence)) return c;
          const validated = c.transcriptEvidence.map((ev: string | null) => {
            if (!ev || typeof ev !== 'string') return null;
            const evTrimmed = ev.trim().replace(/^["']|["']$/g, '');
            if (evTrimmed.length < 5) return null;
            const evLower = evTrimmed.toLowerCase();
            if (transcriptLower.includes(evLower)) return evTrimmed;
            const words = evLower.split(/\s+/).filter(w => w.length > 3);
            if (words.length >= 3) {
              const matchCount = words.filter(w => transcriptLower.includes(w)).length;
              if (matchCount / words.length >= 0.7) return evTrimmed;
            }
            return null;
          });
          return { ...c, transcriptEvidence: validated };
        });
      }

      const totalDuration = sessionsWithTranscript.reduce((sum, s) => sum + s.duration_seconds, 0);

      const finalResult = {
        ...parsedResult,
        totalSessions: sessionsWithTranscript.length,
        avgDuration: sessionsWithTranscript.length > 0 ? totalDuration / sessionsWithTranscript.length : 0
      };

      setAnalysisResult(finalResult);

      try {
        await supabase.from('roleplay_analysis_results').insert({
          tenant_id: userProfile.tenant_id,
          agent_id: selectedAgent,
          analyzed_by: user!.id,
          analyzed_user_id: selectedUser !== 'all' ? selectedUser : null,
          quality_score: finalResult.qualityScore || 0,
          response_quality: finalResult.responseQuality || {},
          performance_metrics: finalResult.performanceMetrics || {},
          criteria_evaluation: finalResult.criteriaEvaluation || {},
          user_sentiment: finalResult.userSentiment || {},
          summary: finalResult.summary || '',
          insights: finalResult.insights || [],
          recommendations: finalResult.recommendations || [],
          topics: finalResult.topics || [],
          trending_issues: finalResult.trendingIssues || [],
          total_sessions: finalResult.totalSessions,
          avg_duration: finalResult.avgDuration,
          full_result: finalResult,
        });
      } catch {
        // Silent save - don't block the UI if saving fails
      }
    } catch (err) {
      setError(tr ? 'Analiz sırasında hata oluştu' : 'Error during analysis');
    } finally {
      setAnalyzing(false);
    }
  };

  const getAgentDisplayName = () => {
    const a = agents.find(ag => ag.id === selectedAgent);
    return tr && a?.name_tr ? a.name_tr : a?.name || '';
  };

  const exportReportPDF = async () => {
    if (!analysisResult) return;
    const name = getAgentDisplayName();
    const doc = new jsPDF();
    await setupFont(doc);
    doc.setFontSize(18);
    doc.text('SaiPlay Analytics Report', 14, 20);
    doc.setFontSize(10);
    doc.text(`${tr ? 'Asistan' : 'Agent'}: ${name} | ${new Date().toLocaleString(tr ? 'tr-TR' : 'en-US')}`, 14, 28);

    let y = 36;
    doc.setFontSize(12);
    doc.text(tr ? '\u00d6zet' : 'Summary', 14, y);
    y += 6;
    doc.setFontSize(9);
    const summaryLines = doc.splitTextToSize(analysisResult.summary || '', 180);
    doc.text(summaryLines, 14, y);
    y += summaryLines.length * 4.5 + 6;

    if (analysisResult.qualityScore !== undefined) {
      doc.setFontSize(12);
      doc.text(`${tr ? 'Kalite Skoru' : 'Quality Score'}: ${analysisResult.qualityScore}/100`, 14, y);
      y += 8;
    }

    if (analysisResult.responseQuality) {
      const rq = analysisResult.responseQuality;
      autoTable(doc, {
        startY: y,
        head: [[tr ? 'Metrik' : 'Metric', tr ? 'Skor' : 'Score']],
        body: [
          [tr ? 'Netlik' : 'Clarity', `${rq.clarity}%`],
          [tr ? 'Profesyonellik' : 'Professionalism', `${rq.professionalism}%`],
          [tr ? 'Yard\u0131mc\u0131l\u0131k' : 'Helpfulness', `${rq.helpfulness}%`],
          [tr ? 'Verimlilik' : 'Efficiency', `${rq.efficiency}%`],
        ],
        styles: { fontSize: 8, font: 'Roboto' },
        headStyles: { fillColor: [14, 165, 233] },
      });
      y = (doc as any).lastAutoTable.finalY + 8;
    }

    if (analysisResult.criteriaEvaluation?.criteria?.length) {
      autoTable(doc, {
        startY: y,
        head: [[tr ? 'Kriter' : 'Criterion', tr ? 'Puan' : 'Score', 'Max', '%', tr ? 'Geri Bildirim' : 'Feedback']],
        body: analysisResult.criteriaEvaluation.criteria.map(c => [
          c.name,
          String(c.score),
          String(c.maxScore || 100),
          `${c.maxScore ? Math.round((c.score / c.maxScore) * 100) : c.score}%`,
          c.feedback || '',
        ]),
        styles: { fontSize: 7, font: 'Roboto' },
        headStyles: { fillColor: [16, 185, 129] },
        columnStyles: { 4: { cellWidth: 60 } },
      });
      y = (doc as any).lastAutoTable.finalY + 8;
    }

    if (analysisResult.insights?.length) {
      doc.setFontSize(11);
      if (y > 260) { doc.addPage(); y = 20; }
      doc.text(tr ? '\u0130\u00e7g\u00f6r\u00fcler' : 'Insights', 14, y);
      y += 5;
      doc.setFontSize(8);
      analysisResult.insights.forEach(ins => {
        if (y > 280) { doc.addPage(); y = 20; }
        const lines = doc.splitTextToSize(`- ${ins}`, 180);
        doc.text(lines, 14, y);
        y += lines.length * 3.5 + 2;
      });
    }

    doc.save(`saiplay-analytics-${Date.now()}.pdf`);
  };

  const exportReportExcel = () => {
    if (!analysisResult) return;
    const name = getAgentDisplayName();
    const wb = XLSX.utils.book_new();

    const overviewData = [
      { [tr ? 'Alan' : 'Field']: tr ? 'Asistan' : 'Agent', [tr ? 'Deger' : 'Value']: name },
      { [tr ? 'Alan' : 'Field']: tr ? 'Toplam Oturum' : 'Total Sessions', [tr ? 'Deger' : 'Value']: analysisResult.totalSessions },
      { [tr ? 'Alan' : 'Field']: tr ? 'Kalite Skoru' : 'Quality Score', [tr ? 'Deger' : 'Value']: analysisResult.qualityScore ?? '-' },
      { [tr ? 'Alan' : 'Field']: tr ? 'Netlik' : 'Clarity', [tr ? 'Deger' : 'Value']: analysisResult.responseQuality?.clarity ?? '-' },
      { [tr ? 'Alan' : 'Field']: tr ? 'Profesyonellik' : 'Professionalism', [tr ? 'Deger' : 'Value']: analysisResult.responseQuality?.professionalism ?? '-' },
      { [tr ? 'Alan' : 'Field']: tr ? 'Yardimcilik' : 'Helpfulness', [tr ? 'Deger' : 'Value']: analysisResult.responseQuality?.helpfulness ?? '-' },
      { [tr ? 'Alan' : 'Field']: tr ? 'Verimlilik' : 'Efficiency', [tr ? 'Deger' : 'Value']: analysisResult.responseQuality?.efficiency ?? '-' },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(overviewData), tr ? 'Genel' : 'Overview');

    if (analysisResult.criteriaEvaluation?.criteria?.length) {
      const criteriaData = analysisResult.criteriaEvaluation.criteria.map(c => ({
        [tr ? 'Kriter' : 'Criterion']: c.name,
        [tr ? 'Puan' : 'Score']: c.score,
        Max: c.maxScore || 100,
        '%': c.maxScore ? Math.round((c.score / c.maxScore) * 100) : c.score,
        [tr ? 'Geri Bildirim' : 'Feedback']: c.feedback || '',
        [tr ? 'Degerlendirme' : 'Evaluation']: c.evaluation || '',
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(criteriaData), tr ? 'Kriterler' : 'Criteria');
    }

    if (analysisResult.topics?.length) {
      const topicData = analysisResult.topics.map(t => ({
        [tr ? 'Konu' : 'Topic']: t.name,
        [tr ? 'Sayi' : 'Count']: t.count,
        [tr ? 'Duygu' : 'Sentiment']: t.sentiment,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(topicData), tr ? 'Konular' : 'Topics');
    }

    XLSX.writeFile(wb, `saiplay-analytics-${Date.now()}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {tr ? 'Oturum Analitiği' : 'Session Analytics'}
        </h1>
        <p className="text-slate-500 mt-1">
          {tr
            ? 'AI destekli eğitim oturumu analizi ile performans içgörüleri elde edin'
            : 'Get performance insights with AI-powered training session analysis'}
        </p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {tr ? 'Analiz Seçenekleri' : 'Analysis Options'}
            </h2>
            <p className="text-xs text-slate-400">
              {tr ? 'Asistan ve kullanıcı seçerek AI analizi başlatın' : 'Select an agent and user to start AI analysis'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-1">
            <label className="block text-xs font-medium text-slate-500 mb-1.5">{tr ? 'Asistan' : 'Agent'}</label>
            <select
              value={selectedAgent}
              onChange={e => { setSelectedAgent(e.target.value); setAnalysisResult(null); }}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
            >
              <option value="">{tr ? 'Asistan seçin...' : 'Select agent...'}</option>
              {agents.map(a => (
                <option key={a.id} value={a.id}>{tr && a.name_tr ? a.name_tr : a.name}</option>
              ))}
            </select>
          </div>

          {isAdmin && (
            <div className="md:col-span-1">
              <label className="block text-xs font-medium text-slate-500 mb-1.5">{tr ? 'Kullanıcı' : 'User'}</label>
              <select
                value={selectedUser}
                onChange={e => { setSelectedUser(e.target.value); setAnalysisResult(null); }}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              >
                <option value="all">{tr ? 'Tüm Kullanıcılar' : 'All Users'}</option>
                {allUsers.map(u => (
                  <option key={u.id} value={u.id}>{u.full_name || u.email}</option>
                ))}
              </select>
            </div>
          )}

          <div className={`${isAdmin ? 'md:col-span-2' : 'md:col-span-3'} flex items-end`}>
            <button
              onClick={analyzeSessions}
              disabled={!selectedAgent || loading || analyzing || sessions.length === 0}
              className="w-full flex items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-700 hover:to-cyan-600 text-white rounded-xl font-semibold transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            >
              {analyzing ? (
                <><RefreshCw className="w-4 h-4 animate-spin" />{tr ? 'Analiz Ediliyor...' : 'Analyzing...'}</>
              ) : (
                <><Sparkles className="w-4 h-4" />{tr ? 'AI ile Analiz Et' : 'Analyze with AI'}</>
              )}
            </button>
          </div>
        </div>

        {selectedAgent && !loading && (
          <div className="mt-4 p-3 bg-sky-50 border border-sky-200 rounded-xl">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-600 flex-shrink-0" />
              <span className="text-sm text-sky-900 font-medium">
                {sessions.length} {tr ? 'tamamlanan oturum bulundu' : 'completed sessions found'}
              </span>
              <span className="text-xs text-sky-600">
                ({sessions.filter(s => s.transcript && s.transcript.length > 0).length} {tr ? 'görüşme metni mevcut' : 'transcripts available'})
              </span>
            </div>
          </div>
        )}

        {selectedAgent && (hasTaskProperties || hasScoringCriteriaUI) && (
          <div className="mt-4 border border-emerald-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setCriteriaExpanded(!criteriaExpanded)}
              className="w-full flex items-center justify-between px-4 py-3 bg-emerald-50 hover:bg-emerald-100 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <ClipboardList className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-left">
                  <h4 className="text-sm font-semibold text-emerald-900">
                    {tr ? 'Kalite Kriterleri (Görev Özellikleri)' : 'Quality Criteria (Task Properties)'}
                  </h4>
                  <p className="text-[11px] text-emerald-600">
                    {tr
                      ? 'Bu asistan için tanımlanan görev özellikleri analiz sonuçlarını şekillendirir'
                      : 'Task properties defined for this agent shape the analysis results'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label
                  className="flex items-center gap-2 cursor-pointer"
                  onClick={e => e.stopPropagation()}
                >
                  <span className="text-xs font-medium text-emerald-700">
                    {tr ? 'Analize Dahil Et' : 'Include in Analysis'}
                  </span>
                  <div
                    className={`relative w-10 h-5 rounded-full transition-colors ${useQualityCriteria ? 'bg-emerald-500' : 'bg-slate-300'}`}
                    onClick={() => setUseQualityCriteria(!useQualityCriteria)}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${useQualityCriteria ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </div>
                </label>
                {criteriaExpanded ? (
                  <ChevronUp className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-emerald-600" />
                )}
              </div>
            </button>
            {criteriaExpanded && (
              <div className="px-4 py-4 bg-white border-t border-emerald-100 space-y-4">
                {hasTaskProperties && (
                  <div className="bg-emerald-50/50 rounded-lg p-4 border border-emerald-100">
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {currentAgent?.task_properties}
                    </p>
                  </div>
                )}
                {hasScoringCriteriaUI && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                      {tr ? 'Puan Kriterleri' : 'Scoring Criteria'}
                    </h5>
                    <div className="grid gap-2">
                      {(currentAgent?.scoring_criteria || []).map((c: any, i: number) => (
                        <div key={i} className="flex items-center gap-3 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                          <span className="text-xs font-bold text-sky-600 bg-sky-100 rounded px-1.5 py-0.5">{i + 1}</span>
                          <span className="text-sm font-medium text-slate-800 flex-1">{c.name}</span>
                          <span className="text-xs font-bold text-sky-700 bg-sky-100 rounded-full px-2 py-0.5">
                            {tr ? `Maks ${c.maxScore} puan` : `Max ${c.maxScore} pts`}
                          </span>
                        </div>
                      ))}
                      <div className="flex items-center gap-2 px-3 py-1.5">
                        <span className="text-xs font-bold text-slate-500">{tr ? 'Toplam:' : 'Total:'}</span>
                        <span className="text-sm font-bold text-slate-800">
                          {(currentAgent?.scoring_criteria || []).reduce((sum: number, c: any) => sum + (c.maxScore || 0), 0)} {tr ? 'puan' : 'points'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                {useQualityCriteria && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-emerald-600">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>
                      {tr
                        ? 'Bu kriterler AI analizine dahil edilecek ve sonuçlar buna gore sekillenecek'
                        : 'These criteria will be included in the AI analysis and results will be shaped accordingly'}
                    </span>
                  </div>
                )}
                {!useQualityCriteria && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>
                      {tr
                        ? 'Kalite kriterleri devre disi. Analiz genel degerlendirme yapacak.'
                        : 'Quality criteria disabled. Analysis will provide general evaluation.'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {isAdmin && selectedAgent && (
          <div className="mt-4 border border-slate-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setPromptEditorOpen(!promptEditorOpen)}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-slate-200 rounded-lg flex items-center justify-center">
                  <Code className="w-4 h-4 text-slate-600" />
                </div>
                <div className="text-left">
                  <h4 className="text-sm font-semibold text-slate-900">
                    {tr ? 'Analiz Prompt Yonetimi' : 'Analysis Prompt Management'}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {tr
                      ? 'AI analizine gonderilen sistem prompt\'unu goruntuleyin ve duzenleyin'
                      : 'View and edit the system prompt sent to AI analysis'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {customPrompt.trim() && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
                    {tr ? 'Ozel Prompt' : 'Custom'}
                  </span>
                )}
                {promptEditorOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>
            {promptEditorOpen && (
              <div className="px-4 py-4 bg-white border-t border-slate-100 space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-slate-700">
                      {tr ? 'Ozel Sistem Prompt\'u' : 'Custom System Prompt'}
                    </label>
                    {!customPrompt.trim() && (
                      <span className="text-[10px] text-slate-400">
                        {tr ? 'Bos birakirsaniz varsayilan prompt kullanilir' : 'Leave empty to use default prompt'}
                      </span>
                    )}
                  </div>
                  <textarea
                    value={customPrompt}
                    onChange={e => { setCustomPrompt(e.target.value); setPromptSaved(false); }}
                    className="w-full px-3 py-3 border border-slate-200 rounded-lg text-sm font-mono text-slate-700 bg-slate-50 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none leading-relaxed"
                    rows={12}
                    placeholder={tr
                      ? 'Ornek: Sen bir egitim oturumu analiz uzmanisın. Verilen gorusme metinlerini analiz et ve JSON formatinda rapor olustur...'
                      : 'Example: You are an expert training session analyst. Analyze the given conversation transcripts and create a JSON report...'}
                  />
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <p className="text-xs text-amber-800 leading-relaxed">
                    {tr
                      ? 'Onemli: Ozel prompt yazarken, AI\'nin JSON formatinda yanit vermesini saglayacak talimatlari eklemeyi unutmayin. Bos biraktiginizda sistem otomatik olarak standart analiz prompt\'unu kullanir.'
                      : 'Important: When writing a custom prompt, make sure to include instructions for the AI to respond in JSON format. When left empty, the system automatically uses the standard analysis prompt.'}
                  </p>
                </div>

                {!customPrompt.trim() && (
                  <div>
                    <button
                      onClick={() => setCustomPrompt(getDefaultPrompt(tr, '', '', ''))}
                      className="text-xs text-sky-600 hover:text-sky-700 font-medium underline"
                    >
                      {tr ? 'Varsayilan prompt\'u yükle ve duzenle' : 'Load default prompt for editing'}
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <button
                    onClick={saveCustomPrompt}
                    disabled={savingPrompt}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                  >
                    {savingPrompt ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" />{tr ? 'Kaydediliyor...' : 'Saving...'}</>
                    ) : (
                      <><Save className="w-3.5 h-3.5" />{tr ? 'Prompt\'u Kaydet' : 'Save Prompt'}</>
                    )}
                  </button>
                  {customPrompt.trim() && (
                    <button
                      onClick={() => { setCustomPrompt(''); setPromptSaved(false); }}
                      className="text-xs text-red-500 hover:text-red-600 font-medium"
                    >
                      {tr ? 'Varsayilana Don' : 'Reset to Default'}
                    </button>
                  )}
                  {promptSaved && (
                    <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                      <CheckCircle className="w-3.5 h-3.5" />
                      {tr ? 'Kaydedildi' : 'Saved'}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-red-900">{error}</p>
              {(error.includes('API') || error.includes('key')) && (
                <a href="/api-keys" className="text-xs text-sky-600 hover:text-sky-700 underline mt-1 inline-block font-medium">
                  {tr ? 'API Anahtarlarını Ekle' : 'Add API Keys'}
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {analyzing && (
        <div className="flex flex-col items-center justify-center py-16">
          <div className="relative">
            <div className="w-20 h-20 rounded-full border-4 border-sky-100 flex items-center justify-center">
              <Brain className="w-10 h-10 text-sky-500 animate-pulse" />
            </div>
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-sky-500 animate-spin" />
          </div>
          <p className="text-slate-600 font-medium mt-6">{tr ? 'AI analiz yapılıyor...' : 'AI is analyzing...'}</p>
          <p className="text-slate-400 text-sm mt-1">{tr ? 'Bu birkaç saniye sürebilir' : 'This may take a few seconds'}</p>
        </div>
      )}

      {!analysisResult && !analyzing && selectedAgent && sessions.length > 0 && (
        <InfoSection tr={tr} />
      )}

      {analysisResult && (
        <AnalysisResultsView
          result={analysisResult}
          tr={tr}
          sessions={sessions}
          onExportPDF={exportReportPDF}
          onExportExcel={exportReportExcel}
        />
      )}

      {!selectedAgent && !analysisResult && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-16 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Brain className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-700 mb-2">
            {tr ? 'AI Eğitim Oturumu Analizi' : 'AI Training Session Analysis'}
          </h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {tr
              ? 'Bir asistan seçin ve tüm oturumları analiz ederek eğitim performansı hakkında detaylı içgörüler elde edin.'
              : 'Select an agent and analyze all sessions to get detailed insights about training performance.'}
          </p>
        </div>
      )}
    </div>
  );
}

function InfoSection({ tr }: { tr: boolean }) {
  const features = [
    {
      icon: Target,
      color: 'bg-sky-100 text-sky-600',
      title: tr ? 'Eğitim Kalitesini Ölçün' : 'Measure Training Quality',
      desc: tr
        ? 'AI analizimiz, roleplay oturumlarını saniyeler içinde tarayarak eğitim kalitesini, kullanıcı performansını ve gelişim alanlarını ortaya çıkarır.'
        : 'Our AI analysis scans roleplay sessions in seconds to reveal training quality, user performance, and areas for improvement.'
    },
    {
      icon: TrendingUp,
      color: 'bg-emerald-100 text-emerald-600',
      title: tr ? 'Performansı Takip Edin' : 'Track Performance',
      desc: tr
        ? 'Oturumlardaki eğilim ve kalıpları keşfederek eğitim programınızı sürekli optimize edin. Veriye dayalı kararlarla gelişim hızını arttırın.'
        : 'Discover trends and patterns in sessions to continuously optimize your training program. Increase development speed with data-driven decisions.'
    },
    {
      icon: Users,
      color: 'bg-amber-100 text-amber-600',
      title: tr ? 'Kullanıcı Duygularını Anlayın' : 'Understand User Sentiment',
      desc: tr
        ? 'Sentiment analizi ile kullanıcıların eğitim sırasındaki duygularını ölçün. Olumlu ve olumsuz etkileşimleri kategorize ederek deneyimi iyileştirin.'
        : 'Measure user emotions during training with sentiment analysis. Categorize positive and negative interactions to improve the experience.'
    },
    {
      icon: Award,
      color: 'bg-rose-100 text-rose-600',
      title: tr ? 'İletişim Becerilerini Değerlendirin' : 'Evaluate Communication Skills',
      desc: tr
        ? 'Yanıt kalitesi, profesyonellik, yardımcılık ve verimlilik skorlarıyla iletişim becerilerini detaylı olarak değerlendirin.'
        : 'Evaluate communication skills in detail with response quality, professionalism, helpfulness, and efficiency scores.'
    },
  ];

  return (
    <div className="bg-gradient-to-br from-slate-50 via-sky-50/30 to-slate-50 rounded-2xl border border-slate-200 p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-gradient-to-br from-sky-600 to-cyan-500 rounded-xl flex items-center justify-center">
          <Brain className="w-5 h-5 text-white" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">
          {tr ? 'AI Destekli Eğitim Analizi' : 'AI-Powered Training Analysis'}
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {features.map((f, i) => (
          <div key={i} className="flex items-start gap-3">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${f.color}`}>
              <f.icon className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">{f.title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 p-4 bg-gradient-to-r from-sky-600 to-cyan-500 rounded-xl text-white">
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm font-medium">
            {tr
              ? '"AI ile Analiz Et" butonuna tıklayarak saniyeler içinde kapsamlı eğitim raporu alın.'
              : 'Click "Analyze with AI" to get a comprehensive training report in seconds.'}
          </p>
        </div>
      </div>
    </div>
  );
}

function AnalysisResultsView({
  result,
  tr,
  sessions,
  onExportPDF,
  onExportExcel
}: {
  result: AnalysisResult;
  tr: boolean;
  sessions: Session[];
  onExportPDF: () => void;
  onExportExcel: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label={tr ? 'Toplam Oturum' : 'Total Sessions'}
          value={String(result.totalSessions)}
          icon={<MessageSquare className="w-5 h-5 text-sky-600" />}
          bg="bg-sky-100"
        />
        <StatCard
          label={tr ? 'Ort. Süre' : 'Avg Duration'}
          value={`${Math.floor(result.avgDuration / 60)}:${String(Math.floor(result.avgDuration % 60)).padStart(2, '0')}`}
          icon={<Clock className="w-5 h-5 text-emerald-600" />}
          bg="bg-emerald-100"
        />
        <StatCard
          label={tr ? 'Konu Sayısı' : 'Topics Found'}
          value={String(result.topics.length)}
          icon={<Target className="w-5 h-5 text-amber-600" />}
          bg="bg-amber-100"
        />
        <StatCard
          label={tr ? 'Transcript Sayısı' : 'Transcripts'}
          value={String(sessions.filter(s => s.transcript && s.transcript.length > 0).length)}
          icon={<FileText className="w-5 h-5 text-rose-600" />}
          bg="bg-rose-100"
        />
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-sky-100 rounded-xl flex items-center justify-center">
              <Brain className="w-5 h-5 text-sky-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'AI Özeti' : 'AI Summary'}</h3>
              <p className="text-xs text-slate-400">
                {result.totalSessions} {tr ? 'oturumun ortak analizi' : 'sessions analyzed'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onExportPDF}
              className="flex items-center gap-1.5 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-medium transition-all text-xs shadow-sm"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              onClick={onExportExcel}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium transition-all text-xs shadow-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
          </div>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">{result.summary}</p>
      </div>

      {result.userSentiment && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <Activity className="w-5 h-5 text-sky-600" />
            <h3 className="text-lg font-bold text-slate-900">
              {tr ? 'Duygu Analizi' : 'Sentiment Analysis'}
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-xl p-5 border border-emerald-200">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle className="w-6 h-6 text-emerald-600" />
                <span className="text-xs font-medium text-emerald-700">{tr ? 'Pozitif' : 'Positive'}</span>
              </div>
              <p className="text-2xl font-bold text-emerald-900">{result.userSentiment.positive}%</p>
            </div>
            <div className="bg-gradient-to-br from-slate-50 to-gray-50 rounded-xl p-5 border border-slate-200">
              <div className="flex items-center gap-2 mb-1">
                <Activity className="w-6 h-6 text-slate-600" />
                <span className="text-xs font-medium text-slate-600">{tr ? 'Notr' : 'Neutral'}</span>
              </div>
              <p className="text-2xl font-bold text-slate-900">{result.userSentiment.neutral}%</p>
            </div>
            <div className="bg-gradient-to-br from-red-50 to-rose-50 rounded-xl p-5 border border-red-200">
              <div className="flex items-center gap-2 mb-1">
                <XCircle className="w-6 h-6 text-red-600" />
                <span className="text-xs font-medium text-red-700">{tr ? 'Negatif' : 'Negative'}</span>
              </div>
              <p className="text-2xl font-bold text-red-900">{result.userSentiment.negative}%</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {result.topics.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center gap-3 mb-5">
              <BarChart3 className="w-5 h-5 text-sky-600" />
              <h3 className="text-lg font-bold text-slate-900">
                {tr ? 'Konular' : 'Topics'}
              </h3>
            </div>
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {result.topics.slice(0, 10).map((topic, i) => (
                <div key={i} className="border-l-4 border-sky-400 pl-4 py-2">
                  <div className="flex items-center justify-between mb-0.5">
                    <h4 className="text-sm font-semibold text-slate-900">{topic.name}</h4>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      topic.sentiment === 'positive' ? 'bg-emerald-100 text-emerald-700' :
                      topic.sentiment === 'negative' ? 'bg-red-100 text-red-700' :
                      'bg-slate-100 text-slate-600'
                    }`}>
                      {topic.sentiment === 'positive' ? (tr ? 'Pozitif' : 'Positive') :
                       topic.sentiment === 'negative' ? (tr ? 'Negatif' : 'Negative') :
                       (tr ? 'Notr' : 'Neutral')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {topic.count} {tr ? 'kez bahsedildi' : 'mentions'}
                  </p>
                  {topic.examples?.[0] && (
                    <p className="text-[11px] text-slate-400 mt-1 italic">"{topic.examples[0]}"</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {result.commonQuestions.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center gap-3 mb-5">
              <MessageSquare className="w-5 h-5 text-amber-600" />
              <h3 className="text-lg font-bold text-slate-900">
                {tr ? 'Sık Sorulan Sorular' : 'Common Questions'}
              </h3>
            </div>
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {result.commonQuestions.slice(0, 10).map((q, i) => (
                <div key={i} className="border-l-4 border-amber-400 pl-4 py-2">
                  <p className="text-sm font-medium text-slate-900">{q.question}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {q.frequency} {tr ? 'kez' : 'times'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {result.insights && result.insights.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <Sparkles className="w-5 h-5 text-cyan-600" />
            <h3 className="text-lg font-bold text-slate-900">
              {tr ? 'Önemli İçgörüler' : 'Key Insights'}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {result.insights.map((insight, i) => (
              <div key={i} className="flex items-start gap-2.5 p-4 bg-cyan-50 border border-cyan-200 rounded-xl">
                <CheckCircle className="w-4 h-4 text-cyan-600 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-slate-700">{insight}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.recommendations && result.recommendations.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <Target className="w-5 h-5 text-rose-600" />
            <h3 className="text-lg font-bold text-slate-900">
              {tr ? 'Öneriler' : 'Recommendations'}
            </h3>
          </div>
          <div className="space-y-3">
            {result.recommendations.map((rec, i) => (
              <div key={i} className="flex items-start gap-2.5 p-4 bg-rose-50 border border-rose-200 rounded-xl">
                <Target className="w-4 h-4 text-rose-600 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-slate-700">{rec}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.qualityScore !== undefined && (
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl shadow-sm border border-amber-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <Award className="w-5 h-5 text-amber-600" />
            <h3 className="text-lg font-bold text-slate-900">
              {tr ? 'Genel Kalite Skoru' : 'Overall Quality Score'}
            </h3>
          </div>
          <div className="flex items-center justify-center mb-5">
            <div className="relative">
              <svg className="w-40 h-40 transform -rotate-90">
                <circle cx="80" cy="80" r="72" stroke="#f3f4f6" strokeWidth="10" fill="none" />
                <circle
                  cx="80" cy="80" r="72"
                  stroke={result.qualityScore >= 91 ? '#059669' : result.qualityScore >= 76 ? '#10b981' : result.qualityScore >= 51 ? '#f59e0b' : '#ef4444'}
                  strokeWidth="10" fill="none"
                  strokeDasharray={`${2 * Math.PI * 72}`}
                  strokeDashoffset={`${2 * Math.PI * 72 * (1 - result.qualityScore / 100)}`}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-4xl font-bold text-slate-900">{result.qualityScore}</div>
                  <div className="text-xs text-slate-500">{tr ? 'Puan' : 'Score'}</div>
                </div>
              </div>
            </div>
          </div>
          <p className="text-center text-sm text-slate-600 max-w-lg mx-auto">
            {tr
              ? 'Bu skor, oturumların genel kalitesini, iletişim becerilerini ve eğitim etkinliğini yansıtır.'
              : 'This score reflects overall session quality, communication skills, and training effectiveness.'}
          </p>
        </div>
      )}

      {result.criteriaEvaluation && (
        <div className="bg-gradient-to-br from-emerald-50 via-teal-50/30 to-emerald-50 rounded-2xl shadow-sm border border-emerald-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {tr ? 'Kalite Kriterleri Degerlendirmesi' : 'Quality Criteria Evaluation'}
              </h3>
              <p className="text-xs text-emerald-600">
                {tr ? 'Gorev ozelliklerine gore performans analizi' : 'Performance analysis based on task properties'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center gap-8 mb-6">
            <div className="relative">
              <svg className="w-32 h-32 transform -rotate-90">
                <circle cx="64" cy="64" r="56" stroke="#e5e7eb" strokeWidth="8" fill="none" />
                <circle
                  cx="64" cy="64" r="56"
                  stroke={result.criteriaEvaluation.overallCompliance >= 91 ? '#059669' : result.criteriaEvaluation.overallCompliance >= 76 ? '#10b981' : result.criteriaEvaluation.overallCompliance >= 51 ? '#f59e0b' : '#ef4444'}
                  strokeWidth="8" fill="none"
                  strokeDasharray={`${2 * Math.PI * 56}`}
                  strokeDashoffset={`${2 * Math.PI * 56 * (1 - result.criteriaEvaluation.overallCompliance / 100)}`}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-3xl font-bold text-slate-900">{result.criteriaEvaluation.overallCompliance}</div>
                  <div className="text-[10px] text-slate-500 font-medium">{tr ? 'Uyum %' : 'Compliance %'}</div>
                </div>
              </div>
            </div>
            {result.criteriaEvaluation.totalScore !== undefined && result.criteriaEvaluation.totalMaxScore && (
              <div className="text-center">
                <div className="text-4xl font-bold text-slate-900">
                  {result.criteriaEvaluation.totalScore}
                  <span className="text-lg text-slate-400 font-medium">/{result.criteriaEvaluation.totalMaxScore}</span>
                </div>
                <div className="text-xs text-slate-500 font-medium mt-1">{tr ? 'Toplam Puan' : 'Total Score'}</div>
                <div className="mt-2 w-32 bg-slate-100 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-700 ${
                      (result.criteriaEvaluation.totalScore / result.criteriaEvaluation.totalMaxScore) >= 0.8 ? 'bg-emerald-500' :
                      (result.criteriaEvaluation.totalScore / result.criteriaEvaluation.totalMaxScore) >= 0.6 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${Math.round((result.criteriaEvaluation.totalScore / result.criteriaEvaluation.totalMaxScore) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {result.criteriaEvaluation.criteria.length > 0 && (
            <div className="space-y-4 mb-6">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-600" />
                {tr ? 'Kriter Bazli Detayli Degerlendirme' : 'Detailed Criterion-Based Evaluation'}
              </h4>
              {result.criteriaEvaluation.criteria.map((c, i) => (
                <CriterionDetailCard key={i} criterion={c} index={i} tr={tr} />
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.criteriaEvaluation.strengths.length > 0 && (
              <div className="bg-white rounded-xl border border-emerald-100 p-4">
                <h4 className="text-sm font-bold text-emerald-800 mb-3 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  {tr ? 'Guclu Yonler' : 'Strengths'}
                </h4>
                <div className="space-y-2">
                  {result.criteriaEvaluation.strengths.map((s, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 flex-shrink-0" />
                      <p className="text-xs text-slate-600 leading-relaxed">{s}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {result.criteriaEvaluation.gaps.length > 0 && (
              <div className="bg-white rounded-xl border border-red-100 p-4">
                <h4 className="text-sm font-bold text-red-800 mb-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  {tr ? 'Gelisim Alanlari' : 'Areas for Improvement'}
                </h4>
                <div className="space-y-2">
                  {result.criteriaEvaluation.gaps.map((g, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 flex-shrink-0" />
                      <p className="text-xs text-slate-600 leading-relaxed">{g}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {result.responseQuality && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <Star className="w-5 h-5 text-sky-600" />
            <h3 className="text-lg font-bold text-slate-900">
              {tr ? 'Iletisim Kalite Analizi' : 'Communication Quality Analysis'}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <QualityBar label={tr ? 'Aciklik' : 'Clarity'} value={result.responseQuality.clarity} color="from-sky-500 to-sky-600" />
            <QualityBar label={tr ? 'Profesyonellik' : 'Professionalism'} value={result.responseQuality.professionalism} color="from-teal-500 to-teal-600" />
            <QualityBar label={tr ? 'Yardimcilik' : 'Helpfulness'} value={result.responseQuality.helpfulness} color="from-emerald-500 to-emerald-600" />
            <QualityBar label={tr ? 'Verimlilik' : 'Efficiency'} value={result.responseQuality.efficiency} color="from-amber-500 to-amber-600" />
          </div>
        </div>
      )}

      {result.performanceMetrics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-sky-50 to-cyan-50 rounded-2xl shadow-sm border border-sky-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <Timer className="w-7 h-7 text-sky-600" />
              <span className="text-2xl font-bold text-sky-900">{Math.floor(result.performanceMetrics.avgResponseTime)}s</span>
            </div>
            <h4 className="text-sm font-semibold text-sky-900">{tr ? 'Ort. Yanıt Süresi' : 'Avg Response Time'}</h4>
            <p className="text-[11px] text-sky-600 mt-0.5">{tr ? 'Ortalama cevap süresi' : 'Average time to respond'}</p>
          </div>
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-2xl shadow-sm border border-emerald-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <Shield className="w-7 h-7 text-emerald-600" />
              <span className="text-2xl font-bold text-emerald-900">{result.performanceMetrics.resolutionRate}%</span>
            </div>
            <h4 className="text-sm font-semibold text-emerald-900">{tr ? 'Çözüm Oranı' : 'Resolution Rate'}</h4>
            <p className="text-[11px] text-emerald-600 mt-0.5">{tr ? 'Başarıyla çözülen senaryolar' : 'Successfully resolved scenarios'}</p>
          </div>
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl shadow-sm border border-amber-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <Star className="w-7 h-7 text-amber-600" />
              <span className="text-2xl font-bold text-amber-900">{result.performanceMetrics.userSatisfaction}%</span>
            </div>
            <h4 className="text-sm font-semibold text-amber-900">{tr ? 'Kullanıcı Memnuniyeti' : 'User Satisfaction'}</h4>
            <p className="text-[11px] text-amber-600 mt-0.5">{tr ? 'Tahmini memnuniyet skoru' : 'Estimated satisfaction score'}</p>
          </div>
        </div>
      )}

      {result.trendingIssues && result.trendingIssues.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-5">
            <Zap className="w-5 h-5 text-red-600" />
            <h3 className="text-lg font-bold text-slate-900">
              {tr ? 'Trend Konular' : 'Trending Issues'}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {result.trendingIssues.map((issue, i) => (
              <div key={i} className="border border-slate-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-2">
                  <h4 className="text-sm font-semibold text-slate-900 flex-1">{issue.issue}</h4>
                  {issue.trend === 'up' && <TrendingUp className="w-4 h-4 text-red-500 flex-shrink-0" />}
                  {issue.trend === 'down' && <TrendingDown className="w-4 h-4 text-emerald-500 flex-shrink-0" />}
                  {issue.trend === 'stable' && <Minus className="w-4 h-4 text-slate-400 flex-shrink-0" />}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">{tr ? 'Bahsedilme:' : 'Mentions:'}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    issue.trend === 'up' ? 'bg-red-100 text-red-700' :
                    issue.trend === 'down' ? 'bg-emerald-100 text-emerald-700' :
                    'bg-slate-100 text-slate-600'
                  }`}>
                    {issue.count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon, bg }: { label: string; value: string; icon: React.ReactNode; bg: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
        </div>
        <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function CriterionDetailCard({ criterion, index, tr }: {
  criterion: {
    name: string;
    score: number;
    maxScore?: number;
    feedback: string;
    observations?: string[];
    evaluation?: string;
    transcriptEvidence?: (string | null)[];
  };
  index: number;
  tr: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  const max = criterion.maxScore || 100;
  const pct = max > 0 ? Math.round((criterion.score / max) * 100) : 0;
  const scoreColor = pct >= 91
    ? { bg: 'bg-emerald-100', text: 'text-emerald-700', bar: 'from-emerald-500 to-emerald-600', border: 'border-emerald-200' }
    : pct >= 76
      ? { bg: 'bg-green-100', text: 'text-green-700', bar: 'from-emerald-400 to-emerald-500', border: 'border-green-200' }
      : pct >= 51
        ? { bg: 'bg-amber-100', text: 'text-amber-700', bar: 'from-amber-400 to-amber-500', border: 'border-amber-200' }
        : { bg: 'bg-red-100', text: 'text-red-700', bar: 'from-red-400 to-red-500', border: 'border-red-200' };

  return (
    <div className={`bg-white rounded-xl border ${scoreColor.border} overflow-hidden transition-all`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-5 py-4 flex items-center gap-4 hover:bg-slate-50/50 transition-colors text-left"
      >
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-500 text-xs font-bold flex-shrink-0">
          {index + 1}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1.5">
            <h5 className="text-sm font-bold text-slate-900 truncate">{criterion.name}</h5>
            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full flex-shrink-0 ${scoreColor.bg} ${scoreColor.text}`}>
              {criterion.score}/{max}
            </span>
            {criterion.maxScore && (
              <span className="text-[10px] text-slate-400 flex-shrink-0">
                ({pct}%)
              </span>
            )}
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all duration-700 bg-gradient-to-r ${scoreColor.bar}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[9px] text-slate-400">{pct}%</span>
            <span className="text-[9px] text-slate-400">{tr ? `Maks: ${max}` : `Max: ${max}`}</span>
          </div>
        </div>
        <div className="flex-shrink-0">
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-4 border-t border-slate-100 pt-4">
          {criterion.feedback && (
            <p className="text-sm text-slate-600 italic border-l-3 border-slate-300 pl-3">{criterion.feedback}</p>
          )}

          {criterion.observations && criterion.observations.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 rounded-md bg-sky-100 flex items-center justify-center flex-shrink-0">
                  <Eye className="w-3.5 h-3.5 text-sky-600" />
                </div>
                <h6 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  {tr ? 'Gozlemler' : 'Observations'}
                </h6>
              </div>
              <div className="space-y-3 ml-8">
                {criterion.observations.map((obs, j) => {
                  const evidence = criterion.transcriptEvidence?.[j];
                  return (
                    <div key={j} className="group">
                      <div className="flex items-start gap-2.5">
                        <div className="w-5 h-5 rounded-full bg-sky-50 border border-sky-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-[9px] font-bold text-sky-600">{j + 1}</span>
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">{obs}</p>
                      </div>
                      {evidence && (
                        <div className="ml-7 mt-1.5 pl-3 border-l-2 border-amber-300 bg-amber-50/50 rounded-r-lg py-2 pr-3">
                          <p className="text-[10px] font-semibold text-amber-700 uppercase tracking-wider mb-0.5 flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" />
                            {tr ? 'Orneklem (Transcript)' : 'Transcript Evidence'}
                          </p>
                          <p className="text-xs text-amber-900 italic leading-relaxed">"{evidence}"</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {criterion.transcriptEvidence && criterion.transcriptEvidence.slice(criterion.observations?.length || 0).filter(Boolean).length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 rounded-md bg-amber-100 flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <h6 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  {tr ? 'Ek Orneklemler' : 'Additional Evidence'}
                </h6>
              </div>
              <div className="space-y-2 ml-8">
                {criterion.transcriptEvidence.slice(criterion.observations?.length || 0).filter(Boolean).map((ev, j) => (
                  <div key={j} className="pl-3 border-l-2 border-amber-300 bg-amber-50/50 rounded-r-lg py-2 pr-3">
                    <p className="text-xs text-amber-900 italic leading-relaxed">"{ev}"</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {criterion.evaluation && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 rounded-md bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <FileSearch className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <h6 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  {tr ? 'Degerlendirme' : 'Evaluation'}
                </h6>
              </div>
              <div className="ml-8 bg-gradient-to-br from-slate-50 to-white rounded-lg border border-slate-200 p-4">
                <p className="text-sm text-slate-700 leading-relaxed">{criterion.evaluation}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function QualityBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        <span className="text-sm font-bold text-slate-900">{value}%</span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-2.5">
        <div
          className={`bg-gradient-to-r ${color} h-2.5 rounded-full transition-all duration-700`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
