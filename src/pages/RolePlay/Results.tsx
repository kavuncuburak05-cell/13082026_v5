import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import RolePlayAudioPlayer from '../../components/RolePlayAudioPlayer';
import {
  Bot, Users, Clock, AlertTriangle, Search, X, Loader2,
  Filter, ChevronDown, ChevronUp, Timer, Download,
  CheckCircle2, Calendar, MessageSquare, Play, User,
  FileText, BarChart3, Mic, ArrowUpDown, Trash2, Award,
  Target, Star, Sparkles, FileSpreadsheet, AlertOctagon,
  Send, MessageCircle, CheckCircle, XCircle, Clock3, RefreshCw
} from 'lucide-react';
import * as XLSX from 'xlsx';
import Pagination from '../../components/Pagination';
import SessionAnalysisDetail from '../../components/SessionAnalysisDetail';
import { runSessionAnalysis } from '../../utils/sessionAnalysis';
import { exportSessionPDF, exportListPDF } from '../../utils/pdfExport';
import { fetchMaskingRules, applyMaskingRules } from '../../utils/dataMasking';

interface TranscriptEntry {
  role: string;
  text: string;
  timestamp?: string;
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
      observations?: string[];
      evaluation?: string;
      transcriptEvidence?: (string | null)[];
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
  assignment_id: string;
  user_id: string;
  agent_id: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number;
  score: number | null;
  notes: string;
  transcript: TranscriptEntry[] | null;
  created_at: string;
  quality_score: QualityScoreData | null;
  ai_feedback: any | null;
  audio_url: string | null;
  vapi_call_id: string | null;
}

interface Assignment {
  id: string;
  agent_id: string;
  assigned_to: string;
  assigned_by: string;
  title: string;
  description: string;
  due_date: string | null;
  duration_minutes: number | null;
  status: string;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
  platform: string;
  model: string;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

interface Objection {
  id: string;
  session_id: string;
  user_id: string;
  assigned_by: string;
  objection_reason: string;
  objection_detail: string;
  status: 'pending' | 'reviewed' | 'accepted' | 'rejected';
  reviewer_id: string | null;
  reviewer_note: string;
  reviewed_at: string | null;
  created_at: string;
}

export default function RolePlayResults() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const isSuperAdmin = userProfile?.role === 'superadmin';
  const canExport = hasPermission('roleplay.results.export');

  const [sessions, setSessions] = useState<Session[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [agentFilter, setAgentFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'date' | 'duration'>('date');
  const [expandedSession, setExpandedSession] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [analyzingSessionId, setAnalyzingSessionId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [syncingRecordings, setSyncingRecordings] = useState(false);
  const [objections, setObjections] = useState<Objection[]>([]);
  const [objectionModal, setObjectionModal] = useState<string | null>(null);
  const [objectionReason, setObjectionReason] = useState('');
  const [objectionDetail, setObjectionDetail] = useState('');
  const [submittingObjection, setSubmittingObjection] = useState(false);
  const [reviewModal, setReviewModal] = useState<Objection | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewStatus, setReviewStatus] = useState<'accepted' | 'rejected'>('accepted');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [showAnalysisResults, setShowAnalysisResults] = useState(true);
  const [showCriteriaDetail, setShowCriteriaDetail] = useState(true);
  const [maskingRules, setMaskingRules] = useState<Awaited<ReturnType<typeof fetchMaskingRules>>>([]);

  useEffect(() => {
    if (userProfile?.tenant_id) {
      fetchData();
      supabase.from('tenants').select('show_analysis_results, show_criteria_detail').eq('id', userProfile.tenant_id).single()
        .then(({ data }) => {
          if (data) {
            setShowAnalysisResults(data.show_analysis_results !== false);
            setShowCriteriaDetail(data.show_criteria_detail !== false);
          }
        });
      fetchMaskingRules(userProfile.tenant_id).then(setMaskingRules);
    }
  }, [userProfile?.tenant_id]);

  const fetchData = async (silent = false) => {
    if (!userProfile?.tenant_id) return;
    try {
      if (!silent) setLoading(true);
      const [sessionsRes, assignmentsRes, agentsRes, usersRes, objectionsRes] = await Promise.all([
        supabase
          .from('roleplay_sessions')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('status', 'completed')
          .order('completed_at', { ascending: false }),
        supabase
          .from('roleplay_assignments')
          .select('id, agent_id, assigned_to, assigned_by, title, description, due_date, duration_minutes, status')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('ai_agents')
          .select('id, name, name_tr, platform, model')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('user_profiles')
          .select('id, email, full_name')
          .eq('tenant_id', userProfile.tenant_id),
        supabase
          .from('roleplay_session_objections')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .order('created_at', { ascending: false }),
      ]);

      if (sessionsRes.error) throw sessionsRes.error;
      if (assignmentsRes.error) throw assignmentsRes.error;
      if (agentsRes.error) throw agentsRes.error;
      if (usersRes.error) throw usersRes.error;

      const allSessions = sessionsRes.data || [];
      const visibleSessions = isAdmin ? allSessions : allSessions.filter(s => s.user_id === user?.id);

      setSessions(visibleSessions);
      setAssignments(assignmentsRes.data || []);
      setAgents(agentsRes.data || []);
      setAllUsers(usersRes.data || []);
      setObjections(objectionsRes.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading data');
    } finally {
      setLoading(false);
    }
  };

  const getAgentName = (agentId: string) => {
    const a = agents.find(ag => ag.id === agentId);
    return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-');
  };

  const getAgent = (agentId: string) => agents.find(a => a.id === agentId);

  const getUserName = (userId: string) => {
    const u = allUsers.find(usr => usr.id === userId);
    return u?.full_name || u?.email || '-';
  };

  const getAssignment = (assignmentId: string) =>
    assignments.find(a => a.id === assignmentId);

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleString(tr ? 'tr-TR' : 'en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });

  const exportTranscript = (session: Session) => {
    const assignment = getAssignment(session.assignment_id);
    const agentName = getAgentName(session.agent_id);
    const userName = getUserName(session.user_id);

    let text = `SaiPlay Session Report\n`;
    text += `${'='.repeat(50)}\n\n`;
    text += `${tr ? 'Görev' : 'Task'}: ${assignment?.title || '-'}\n`;
    text += `${tr ? 'Asistan' : 'Agent'}: ${agentName}\n`;
    text += `${tr ? 'Kullanıcı' : 'User'}: ${userName}\n`;
    text += `${tr ? 'Tarih' : 'Date'}: ${session.completed_at ? formatDate(session.completed_at) : '-'}\n`;
    text += `${tr ? 'Süre' : 'Duration'}: ${formatDuration(session.duration_seconds)}\n\n`;
    text += `${'='.repeat(50)}\n`;
    text += `${tr ? 'GÖRÜŞME METNİ' : 'TRANSCRIPT'}\n`;
    text += `${'='.repeat(50)}\n\n`;

    if (session.transcript && session.transcript.length > 0) {
      session.transcript.forEach(entry => {
        const role = entry.role === 'user'
          ? (tr ? 'Kullanıcı' : 'User')
          : (tr ? 'Asistan' : 'Assistant');
        text += `[${role}]: ${entry.text}\n\n`;
      });
    } else {
      text += tr ? 'Transcript bulunamadı.\n' : 'No transcript available.\n';
    }

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saiplay-session-${session.id.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm(tr ? 'Bu oturumu kal\u0131c\u0131 olarak silmek istedi\u011finize emin misiniz?' : 'Are you sure you want to permanently delete this session?')) return;
    await supabase.from('roleplay_feedback_notes').delete().eq('session_id', sessionId);
    await supabase.from('roleplay_sessions').delete().eq('id', sessionId);
    setExpandedSession(null);
    fetchData();
  };

  const handleAnalyzeSession = async (session: Session) => {
    if (!userProfile?.tenant_id || !session.transcript || session.transcript.length === 0) return;
    setAnalyzingSessionId(session.id);
    try {
      await runSessionAnalysis({
        sessionId: session.id,
        tenantId: userProfile.tenant_id,
        agentId: session.agent_id,
        userId: session.user_id,
        transcript: session.transcript,
        language,
      });
      await fetchData(true);
    } catch (err: any) {
      const msg = err?.message || '';
      setError(tr ? `Analiz sirasinda bir hata olustu${msg ? ': ' + msg : ''}` : `An error occurred during analysis${msg ? ': ' + msg : ''}`);
    } finally {
      setAnalyzingSessionId(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredSessions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredSessions.map(s => s.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(tr
      ? `${selectedIds.size} oturumu kal\u0131c\u0131 olarak silmek istedi\u011finize emin misiniz?`
      : `Are you sure you want to permanently delete ${selectedIds.size} sessions?`
    )) return;
    setDeleting(true);
    try {
      for (const id of selectedIds) {
        await supabase.from('roleplay_feedback_notes').delete().eq('session_id', id);
        await supabase.from('roleplay_sessions').delete().eq('id', id);
      }
      setSelectedIds(new Set());
      setExpandedSession(null);
      await fetchData();
    } catch {
      setError(tr ? 'Silme i\u015fleminde hata olu\u015ftu' : 'Error deleting sessions');
    } finally {
      setDeleting(false);
    }
  };

  const handleSyncRecordings = async () => {
    if (syncingRecordings) return;
    setSyncingRecordings(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sync-roleplay-recordings`;
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Sync failed');

      await fetchData(true);
      if (result.updated > 0) {
        setError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncingRecordings(false);
    }
  };

  const getSessionObjections = (sessionId: string) =>
    objections.filter(o => o.session_id === sessionId);

  const handleSubmitObjection = async (sessionId: string) => {
    if (!userProfile?.tenant_id || !user?.id || !objectionReason.trim()) return;
    const session = sessions.find(s => s.id === sessionId);
    if (!session) return;
    const assignment = getAssignment(session.assignment_id);
    if (!assignment) return;

    setSubmittingObjection(true);
    try {
      const { error } = await supabase.from('roleplay_session_objections').insert({
        tenant_id: userProfile.tenant_id,
        session_id: sessionId,
        user_id: user.id,
        assigned_by: assignment.assigned_by,
        objection_reason: objectionReason.trim(),
        objection_detail: objectionDetail.trim(),
        status: 'pending',
      });
      if (error) throw error;
      setObjectionModal(null);
      setObjectionReason('');
      setObjectionDetail('');
      await fetchData(true);
    } catch (err) {
      console.error('Error submitting objection:', err);
    } finally {
      setSubmittingObjection(false);
    }
  };

  const handleReviewObjection = async () => {
    if (!reviewModal) return;
    setSubmittingReview(true);
    try {
      const { error } = await supabase
        .from('roleplay_session_objections')
        .update({
          status: reviewStatus,
          reviewer_id: user?.id,
          reviewer_note: reviewNote.trim(),
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', reviewModal.id);
      if (error) throw error;
      setReviewModal(null);
      setReviewNote('');
      await fetchData(true);
    } catch (err) {
      console.error('Error reviewing objection:', err);
    } finally {
      setSubmittingReview(false);
    }
  };

  const buildExportRows = () => {
    return filteredSessions.map(s => {
      const assignment = getAssignment(s.assignment_id);
      const qs = s.quality_score;
      return {
        [tr ? 'G\u00f6rev' : 'Task']: assignment?.title || '-',
        [tr ? 'Asistan' : 'Agent']: getAgentName(s.agent_id),
        [tr ? 'Kullan\u0131c\u0131' : 'User']: getUserName(s.user_id),
        [tr ? 'Tarih' : 'Date']: s.completed_at ? new Date(s.completed_at).toLocaleString(tr ? 'tr-TR' : 'en-US') : '-',
        [tr ? 'S\u00fcre (sn)' : 'Duration (s)']: s.duration_seconds,
        [tr ? 'Mesaj' : 'Messages']: s.transcript?.length || 0,
        [tr ? 'Kalite Skoru' : 'Quality Score']: qs?.qualityScore ?? '-',
        [tr ? 'Netlik' : 'Clarity']: qs?.responseQuality?.clarity ?? '-',
        [tr ? 'Profesyonellik' : 'Professionalism']: qs?.responseQuality?.professionalism ?? '-',
        [tr ? 'Yard\u0131mc\u0131l\u0131k' : 'Helpfulness']: qs?.responseQuality?.helpfulness ?? '-',
        [tr ? 'Verimlilik' : 'Efficiency']: qs?.responseQuality?.efficiency ?? '-',
      };
    });
  };

  const handleExportSessionPDF = async (session: Session) => {
    const assignment = getAssignment(session.assignment_id);
    const sessionObjections = getSessionObjections(session.id);

    await exportSessionPDF({
      id: session.id,
      assignment_title: assignment?.title || '-',
      agent_name: getAgentName(session.agent_id),
      user_name: getUserName(session.user_id),
      completed_at: session.completed_at ? formatDate(session.completed_at) : '-',
      duration: formatDuration(session.duration_seconds),
      message_count: session.transcript?.length || 0,
      quality_score: session.quality_score,
      showCriteriaDetail: showCriteriaDetail,
      objections: sessionObjections.map(o => ({
        user_name: getUserName(o.user_id),
        reason: o.objection_reason,
        status: o.status === 'pending' ? (tr ? 'Bekliyor' : 'Pending') :
          o.status === 'accepted' ? (tr ? 'Kabul Edildi' : 'Accepted') :
          o.status === 'rejected' ? (tr ? 'Reddedildi' : 'Rejected') : o.status,
        note: o.reviewer_note || '-',
      })),
    }, tr);
  };

  const exportSessionExcel = (session: Session) => {
    const assignment = getAssignment(session.assignment_id);
    const qs = session.quality_score;
    const agentName = getAgentName(session.agent_id);
    const userName = getUserName(session.user_id);
    const sessionObjections = getSessionObjections(session.id);
    const wb = XLSX.utils.book_new();

    const infoData = [
      { [tr ? 'Bilgi' : 'Info']: tr ? 'G\u00f6rev' : 'Task', [tr ? 'De\u011fer' : 'Value']: assignment?.title || '-' },
      { [tr ? 'Bilgi' : 'Info']: tr ? 'Asistan' : 'Agent', [tr ? 'De\u011fer' : 'Value']: agentName },
      { [tr ? 'Bilgi' : 'Info']: tr ? 'Kullan\u0131c\u0131' : 'User', [tr ? 'De\u011fer' : 'Value']: userName },
      { [tr ? 'Bilgi' : 'Info']: tr ? 'Tarih' : 'Date', [tr ? 'De\u011fer' : 'Value']: session.completed_at ? formatDate(session.completed_at) : '-' },
      { [tr ? 'Bilgi' : 'Info']: tr ? 'S\u00fcre' : 'Duration', [tr ? 'De\u011fer' : 'Value']: formatDuration(session.duration_seconds) },
      { [tr ? 'Bilgi' : 'Info']: tr ? 'Mesaj Say\u0131s\u0131' : 'Messages', [tr ? 'De\u011fer' : 'Value']: String(session.transcript?.length || 0) },
      { [tr ? 'Bilgi' : 'Info']: tr ? 'Kalite Skoru' : 'Quality Score', [tr ? 'De\u011fer' : 'Value']: String(qs?.qualityScore ?? '-') },
    ];
    if (qs?.responseQuality) {
      infoData.push(
        { [tr ? 'Bilgi' : 'Info']: tr ? 'A\u00e7\u0131kl\u0131k' : 'Clarity', [tr ? 'De\u011fer' : 'Value']: `${qs.responseQuality.clarity}%` },
        { [tr ? 'Bilgi' : 'Info']: tr ? 'Profesyonellik' : 'Professionalism', [tr ? 'De\u011fer' : 'Value']: `${qs.responseQuality.professionalism}%` },
        { [tr ? 'Bilgi' : 'Info']: tr ? 'Yard\u0131mc\u0131l\u0131k' : 'Helpfulness', [tr ? 'De\u011fer' : 'Value']: `${qs.responseQuality.helpfulness}%` },
        { [tr ? 'Bilgi' : 'Info']: tr ? 'Verimlilik' : 'Efficiency', [tr ? 'De\u011fer' : 'Value']: `${qs.responseQuality.efficiency}%` },
      );
    }
    if (qs?.summary) {
      infoData.push({ [tr ? 'Bilgi' : 'Info']: tr ? 'AI \u00d6zeti' : 'AI Summary', [tr ? 'De\u011fer' : 'Value']: qs.summary });
    }
    const wsInfo = XLSX.utils.json_to_sheet(infoData);
    XLSX.utils.book_append_sheet(wb, wsInfo, tr ? 'Genel Bilgi' : 'Overview');

    if (qs?.criteriaEvaluation?.criteria && qs.criteriaEvaluation.criteria.length > 0) {
      const criteriaData = qs.criteriaEvaluation.criteria.map((c, idx) => ({
        '#': idx + 1,
        [tr ? 'Kriter' : 'Criterion']: c.name,
        [tr ? 'Puan' : 'Score']: c.score,
        [tr ? 'Maks Puan' : 'Max Score']: c.maxScore || 100,
        '%': c.maxScore ? Math.round((c.score / c.maxScore) * 100) : c.score,
        [tr ? 'Geri Bildirim' : 'Feedback']: c.feedback || '',
        [tr ? 'De\u011ferlendirme' : 'Evaluation']: c.evaluation || '',
        [tr ? 'G\u00f6zlemler' : 'Observations']: (c.observations || []).join(' | '),
        [tr ? 'Kan\u0131t' : 'Evidence']: (c.transcriptEvidence || []).filter(Boolean).join(' | '),
        [tr ? '\u00d6neri ve Aksiyonlar' : 'Recommendations']: ((c as any).recommendations || []).join(' | '),
      }));
      const wsCriteria = XLSX.utils.json_to_sheet(criteriaData);
      XLSX.utils.book_append_sheet(wb, wsCriteria, tr ? 'Kriterler' : 'Criteria');

      if (qs.criteriaEvaluation.strengths && qs.criteriaEvaluation.strengths.length > 0) {
        const strengthsData = qs.criteriaEvaluation.strengths.map((s, i) => ({
          '#': i + 1,
          [tr ? 'G\u00fc\u00e7l\u00fc Y\u00f6n' : 'Strength']: s,
        }));
        const wsStr = XLSX.utils.json_to_sheet(strengthsData);
        XLSX.utils.book_append_sheet(wb, wsStr, tr ? 'G\u00fc\u00e7l\u00fc Y\u00f6nler' : 'Strengths');
      }

      if (qs.criteriaEvaluation.gaps && qs.criteriaEvaluation.gaps.length > 0) {
        const gapsData = qs.criteriaEvaluation.gaps.map((g, i) => ({
          '#': i + 1,
          [tr ? 'Geli\u015fim Alan\u0131' : 'Area for Improvement']: g,
        }));
        const wsGaps = XLSX.utils.json_to_sheet(gapsData);
        XLSX.utils.book_append_sheet(wb, wsGaps, tr ? 'Geli\u015fim Alanlar\u0131' : 'Improvements');
      }
    }

    if (session.transcript && session.transcript.length > 0) {
      const transcriptData = session.transcript.map((t, i) => ({
        '#': i + 1,
        [tr ? 'Rol' : 'Role']: t.role === 'user' ? (tr ? 'Kullan\u0131c\u0131' : 'User') : (tr ? 'Asistan' : 'Assistant'),
        [tr ? 'Metin' : 'Text']: t.text,
      }));
      const wsTr = XLSX.utils.json_to_sheet(transcriptData);
      XLSX.utils.book_append_sheet(wb, wsTr, tr ? 'G\u00f6r\u00fc\u015fme' : 'Transcript');
    }

    if (sessionObjections.length > 0) {
      const objData = sessionObjections.map((o, i) => ({
        '#': i + 1,
        [tr ? 'Kullan\u0131c\u0131' : 'User']: getUserName(o.user_id),
        [tr ? 'Neden' : 'Reason']: o.objection_reason,
        [tr ? 'Detay' : 'Detail']: o.objection_detail,
        [tr ? 'Durum' : 'Status']: o.status,
        [tr ? 'Yan\u0131t' : 'Response']: o.reviewer_note || '-',
        [tr ? 'Tarih' : 'Date']: new Date(o.created_at).toLocaleString(tr ? 'tr-TR' : 'en-US'),
      }));
      const wsObj = XLSX.utils.json_to_sheet(objData);
      XLSX.utils.book_append_sheet(wb, wsObj, tr ? '\u0130tirazlar' : 'Objections');
    }

    XLSX.writeFile(wb, `saiplay-quality-report-${session.id.slice(0, 8)}.xlsx`);
  };

  const exportPDF = async () => {
    const rows = filteredSessions.map(s => {
      const assignment = getAssignment(s.assignment_id);
      const qs = s.quality_score;
      return {
        task: assignment?.title || '-',
        agent: getAgentName(s.agent_id),
        user: getUserName(s.user_id),
        date: s.completed_at ? new Date(s.completed_at).toLocaleString(tr ? 'tr-TR' : 'en-US') : '-',
        duration: s.duration_seconds,
        messages: s.transcript?.length || 0,
        score: qs?.qualityScore ?? null,
        criteriaEvaluation: qs?.criteriaEvaluation ?? null,
      };
    });
    if (rows.length === 0) return;
    await exportListPDF(rows, tr);
  };

  const exportExcel = () => {
    const rows = buildExportRows();
    if (rows.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, tr ? 'Sonu\u00e7lar' : 'Results');

    const criteriaRows: any[] = [];
    const allCriteriaNames = new Set<string>();
    filteredSessions.forEach(s => {
      const qs = s.quality_score;
      if (!qs?.criteriaEvaluation?.criteria?.length) return;
      qs.criteriaEvaluation.criteria.forEach((c: any) => allCriteriaNames.add(c.name));
    });
    const criteriaNamesList = [...allCriteriaNames];

    filteredSessions.forEach(s => {
      const qs = s.quality_score;
      if (!qs?.criteriaEvaluation?.criteria?.length) return;
      const assignment = getAssignment(s.assignment_id);
      const userName = getUserName(s.user_id);
      const transcriptText = s.transcript && s.transcript.length > 0
        ? s.transcript.map(t => `[${t.role}]: ${t.text}`).join('\n')
        : '';

      const row: any = {
        [tr ? 'Kullan\u0131c\u0131' : 'User']: userName,
        [tr ? 'G\u00f6rev' : 'Task']: assignment?.title || '-',
        [tr ? 'Tarih' : 'Date']: s.completed_at ? new Date(s.completed_at).toLocaleString(tr ? 'tr-TR' : 'en-US') : '-',
        [tr ? 'Genel Puan' : 'Overall Score']: qs.criteriaEvaluation.overallCompliance ?? '',
      };

      criteriaNamesList.forEach(name => {
        const c = qs.criteriaEvaluation!.criteria.find((cr: any) => cr.name === name);
        if (c) {
          const pct = c.maxScore ? Math.round((c.score / c.maxScore) * 100) : c.score;
          row[`${name} (${tr ? 'Puan' : 'Score'})`] = `${c.score}/${c.maxScore || 100} (${pct}%)`;
          row[`${name} (${tr ? 'Geri Bildirim' : 'Feedback'})`] = c.feedback || '';
        } else {
          row[`${name} (${tr ? 'Puan' : 'Score'})`] = '-';
          row[`${name} (${tr ? 'Geri Bildirim' : 'Feedback'})`] = '';
        }
      });

      row[tr ? '\u00c7a\u011fr\u0131 Metni' : 'Call Transcript'] = transcriptText;
      criteriaRows.push(row);
    });

    if (criteriaRows.length > 0) {
      const wsCriteria = XLSX.utils.json_to_sheet(criteriaRows);
      XLSX.utils.book_append_sheet(wb, wsCriteria, tr ? 'Kriter Detaylar\u0131' : 'Criteria Details');
    }

    XLSX.writeFile(wb, `saiplay-results-${Date.now()}.xlsx`);
  };

  const filteredSessions = sessions
    .filter(s => {
      const assignment = getAssignment(s.assignment_id);
      if (agentFilter !== 'all' && s.agent_id !== agentFilter) return false;
      if (userFilter !== 'all' && s.user_id !== userFilter) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const agentName = getAgentName(s.agent_id).toLowerCase();
        const userName = getUserName(s.user_id).toLowerCase();
        const title = (assignment?.title || '').toLowerCase();
        if (!agentName.includes(term) && !userName.includes(term) && !title.includes(term)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'duration') return b.duration_seconds - a.duration_seconds;
      return new Date(b.completed_at || b.created_at).getTime() - new Date(a.completed_at || a.created_at).getTime();
    });

  const totalPages = Math.ceil(filteredSessions.length / itemsPerPage);
  const safePage = Math.min(currentPage, totalPages || 1);
  const paginatedSessions = filteredSessions.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  useEffect(() => { setCurrentPage(1); }, [searchTerm, agentFilter, userFilter, sortBy]);

  const stats = {
    total: sessions.length,
    totalDuration: sessions.reduce((sum, s) => sum + s.duration_seconds, 0),
    avgDuration: sessions.length > 0
      ? Math.round(sessions.reduce((sum, s) => sum + s.duration_seconds, 0) / sessions.length)
      : 0,
    uniqueAgents: new Set(sessions.map(s => s.agent_id)).size,
    uniqueUsers: new Set(sessions.map(s => s.user_id)).size,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Oturum Sonu\u00e7lar\u0131' : 'Session Results'}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr
              ? 'Tamamlanan t\u00fcm SaiPlay oturumlar\u0131n\u0131n g\u00f6r\u00fc\u015fme kay\u0131tlar\u0131 ve detaylar\u0131'
              : 'Call recordings and details from all completed SaiPlay sessions'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              onClick={handleSyncRecordings}
              disabled={syncingRecordings}
              className="flex items-center gap-1.5 px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-60 shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingRecordings ? 'animate-spin' : ''}`} />
              {syncingRecordings
                ? (tr ? 'Senkronize Ediliyor...' : 'Syncing...')
                : (tr ? 'Kay\u0131tlar\u0131 Senkronize Et' : 'Sync Recordings')}
            </button>
          )}
          <button
            onClick={exportPDF}
            disabled={filteredSessions.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-40 shadow-sm"
          >
            <FileText className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            onClick={exportExcel}
            disabled={filteredSessions.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-40 shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span className="text-red-700 text-sm">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                {tr ? 'Toplam Oturum' : 'Total Sessions'}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</p>
            </div>
            <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
              <Play className="w-5 h-5 text-sky-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                {tr ? 'Toplam Süre' : 'Total Duration'}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatDuration(stats.totalDuration)}</p>
            </div>
            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
              <Clock className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                {tr ? 'Ort. Süre' : 'Avg Duration'}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatDuration(stats.avgDuration)}</p>
            </div>
            <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
              <Timer className="w-5 h-5 text-amber-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                {tr ? 'Asistan Sayısı' : 'Agents Used'}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{stats.uniqueAgents}</p>
            </div>
            <div className="w-10 h-10 bg-rose-100 rounded-xl flex items-center justify-center">
              <Bot className="w-5 h-5 text-rose-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            {isSuperAdmin && (
              <input
                type="checkbox"
                checked={filteredSessions.length > 0 && selectedIds.size === filteredSessions.length}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 flex-shrink-0 cursor-pointer"
                title={tr ? 'T\u00fcm\u00fcn\u00fc Se\u00e7' : 'Select All'}
              />
            )}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={tr ? 'Görev, asistan veya kullanıcı ara...' : 'Search task, agent or user...'}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={agentFilter}
                onChange={e => setAgentFilter(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              >
                <option value="all">{tr ? 'Tüm Asistanlar' : 'All Agents'}</option>
                {agents.map(a => (
                  <option key={a.id} value={a.id}>{tr ? (a.name_tr || a.name) : a.name}</option>
                ))}
              </select>

              {isAdmin && (
                <select
                  value={userFilter}
                  onChange={e => setUserFilter(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                >
                  <option value="all">{tr ? 'Tüm Kullanıcılar' : 'All Users'}</option>
                  {allUsers.map(u => (
                    <option key={u.id} value={u.id}>{u.full_name || u.email}</option>
                  ))}
                </select>
              )}

              <button
                onClick={() => setSortBy(sortBy === 'date' ? 'duration' : 'date')}
                className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                {sortBy === 'date' ? (tr ? 'Tarihe Göre' : 'By Date') : (tr ? 'Süreye Göre' : 'By Duration')}
              </button>
            </div>
          </div>
        </div>

        {isSuperAdmin && selectedIds.size > 0 && (
          <div className="px-5 py-3 bg-red-50 border-b border-red-200 flex items-center justify-between">
            <span className="text-sm font-medium text-red-800">
              {selectedIds.size} {tr ? 'oturum se\u00e7ildi' : 'sessions selected'}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedIds(new Set())}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white rounded-lg transition-colors"
              >
                {tr ? 'Se\u00e7imi Kald\u0131r' : 'Clear Selection'}
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={deleting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                {tr ? 'Se\u00e7ilenleri Sil' : 'Delete Selected'}
              </button>
            </div>
          </div>
        )}

        {filteredSessions.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <MessageSquare className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-700 mb-1">
              {tr ? 'Henüz tamamlanan oturum yok' : 'No completed sessions yet'}
            </h3>
            <p className="text-sm text-slate-400">
              {tr ? 'Tamamlanan SaiPlay oturumları burada görünecek' : 'Completed SaiPlay sessions will appear here'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paginatedSessions.map(session => {
              const assignment = getAssignment(session.assignment_id);
              const agent = getAgent(session.agent_id);
              const isExpanded = expandedSession === session.id;
              const transcriptCount = session.transcript?.length || 0;
              const rawQs = session.quality_score;
              const qs = rawQs && typeof rawQs === 'object' && 'qualityScore' in rawQs ? rawQs : null;
              const qScore = qs?.qualityScore;
              const ceTotal = qs?.criteriaEvaluation?.totalScore;
              const ceMax = qs?.criteriaEvaluation?.totalMaxScore;
              const hasAnalysis = qScore !== undefined && qScore !== null;
              const isAnalyzing = analyzingSessionId === session.id;
              const pendingObjections = getSessionObjections(session.id).filter(o => o.status === 'pending').length;

              return (
                <div key={session.id} className="group">
                  <div className="w-full px-5 py-4 flex items-center gap-4 hover:bg-slate-50 transition-all text-left">
                    {isSuperAdmin && (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(session.id)}
                        onChange={() => toggleSelect(session.id)}
                        className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 flex-shrink-0 cursor-pointer"
                      />
                    )}
                    <button
                      onClick={() => setExpandedSession(isExpanded ? null : session.id)}
                      className="flex-1 flex items-center gap-4 text-left min-w-0"
                    >
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${
                      agent?.platform === 'vapi'
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-500'
                        : 'bg-gradient-to-br from-sky-500 to-cyan-500'
                    }`}>
                      <Mic className="w-5 h-5 text-white" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {assignment?.title || (tr ? 'Oturum' : 'Session')}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
                          {tr ? 'Tamamlandı' : 'Completed'}
                        </span>
                        {showAnalysisResults && hasAnalysis ? (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            qScore >= 91 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            qScore >= 76 ? 'bg-green-50 text-green-700 border-green-200' :
                            qScore >= 51 ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            'bg-red-50 text-red-700 border-red-200'
                          }`}>
                            <Star className="w-3 h-3" />
                            {qScore}/100
                          </span>
                        ) : showAnalysisResults && isAnalyzing ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-sky-50 text-sky-600 border border-sky-200">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            {tr ? 'Analiz ediliyor...' : 'Analyzing...'}
                          </span>
                        ) : null}
                        {pendingObjections > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <AlertOctagon className="w-3 h-3" />
                            {pendingObjections} {tr ? 'itiraz' : 'objection'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Bot className="w-3 h-3" />
                          {getAgentName(session.agent_id)}
                        </span>
                        {isAdmin && (
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {getUserName(session.user_id)}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {session.completed_at ? formatDate(session.completed_at) : '-'}
                        </span>
                        {showAnalysisResults && ceTotal !== undefined && ceMax && (
                          <span className="flex items-center gap-1 font-medium text-sky-600">
                            <Target className="w-3 h-3" />
                            {ceTotal}/{ceMax}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 flex-shrink-0">
                      {showAnalysisResults && hasAnalysis ? (
                        <div className="hidden md:flex items-center gap-2">
                          <div className="relative w-10 h-10">
                            <svg className="w-10 h-10 transform -rotate-90">
                              <circle cx="20" cy="20" r="16" stroke="#e2e8f0" strokeWidth="3" fill="none" />
                              <circle
                                cx="20" cy="20" r="16"
                                stroke={qScore >= 91 ? '#059669' : qScore >= 76 ? '#10b981' : qScore >= 51 ? '#f59e0b' : '#ef4444'}
                                strokeWidth="3" fill="none"
                                strokeDasharray={`${2 * Math.PI * 16}`}
                                strokeDashoffset={`${2 * Math.PI * 16 * (1 - qScore / 100)}`}
                                strokeLinecap="round"
                              />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-[9px] font-bold text-slate-700">{qScore}</span>
                            </div>
                          </div>
                        </div>
                      ) : null}
                      <div className="text-right hidden sm:block">
                        <div className="text-sm font-bold text-slate-900 font-mono">
                          {formatDuration(session.duration_seconds)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {transcriptCount} {tr ? 'mesaj' : 'messages'}
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="px-5 pb-5 animate-in slide-in-from-top-2 duration-200">
                      <div className="bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <FileText className="w-4 h-4 text-slate-600" />
                            <h4 className="text-sm font-bold text-slate-800">
                              {tr ? 'Görüşme Detayları' : 'Session Details'}
                            </h4>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleExportSessionPDF(session); }}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-sm"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              PDF
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); exportSessionExcel(session); }}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-sm"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              Excel
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); exportTranscript(session); }}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                              TXT
                            </button>
                            {isSuperAdmin && (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleDeleteSession(session.id); }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-200 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {tr ? 'Sil' : 'Delete'}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 border-b border-slate-200">
                          <div className="bg-white rounded-xl p-3 border border-slate-100">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">{tr ? 'Asistan' : 'Agent'}</p>
                            <p className="text-sm font-semibold text-slate-800 mt-0.5">{getAgentName(session.agent_id)}</p>
                            <p className="text-[10px] text-slate-400">{agent?.platform || '-'} / {agent?.model || '-'}</p>
                          </div>
                          <div className="bg-white rounded-xl p-3 border border-slate-100">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">{tr ? 'Kullanıcı' : 'User'}</p>
                            <p className="text-sm font-semibold text-slate-800 mt-0.5">{getUserName(session.user_id)}</p>
                          </div>
                          <div className="bg-white rounded-xl p-3 border border-slate-100">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">{tr ? 'Süre' : 'Duration'}</p>
                            <p className="text-sm font-semibold text-slate-800 mt-0.5 font-mono">{formatDuration(session.duration_seconds)}</p>
                          </div>
                          <div className="bg-white rounded-xl p-3 border border-slate-100">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">{tr ? 'Mesaj' : 'Messages'}</p>
                            <p className="text-sm font-semibold text-slate-800 mt-0.5">{transcriptCount}</p>
                          </div>
                        </div>

                        {(session.audio_url || session.vapi_call_id) && (
                          <div className="p-4 border-b border-slate-200">
                            <div className="flex items-center gap-2 mb-3">
                              <div className="w-8 h-8 bg-sky-100 rounded-lg flex items-center justify-center">
                                <Mic className="w-4 h-4 text-sky-600" />
                              </div>
                              <div>
                                <p className="text-sm font-bold text-slate-800">{tr ? 'Ses Kaydı' : 'Audio Recording'}</p>
                                <p className="text-[10px] text-slate-400">{tr ? 'Görüşme ses kaydını dinleyin' : 'Listen to the session recording'}</p>
                              </div>
                            </div>
                            <RolePlayAudioPlayer sessionId={session.id} language={language} compact />
                          </div>
                        )}

                        {showAnalysisResults && !hasAnalysis && (
                          <div className="p-4 border-b border-slate-200">
                            <div className="flex items-center justify-between">
                              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium flex items-center gap-1.5">
                                <Award className="w-3.5 h-3.5" />
                                {tr ? 'AI Kalite Analizi' : 'AI Quality Analysis'}
                              </p>
                              <button
                                onClick={(e) => { e.stopPropagation(); handleAnalyzeSession(session); }}
                                disabled={isAnalyzing || !session.transcript || session.transcript.length === 0}
                                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                                  isAnalyzing
                                    ? 'bg-sky-100 text-sky-600 cursor-wait'
                                    : 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white hover:from-sky-600 hover:to-cyan-600 shadow-sm hover:shadow-md'
                                }`}
                              >
                                {isAnalyzing ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    {tr ? 'Analiz Ediliyor...' : 'Analyzing...'}
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="w-3.5 h-3.5" />
                                    {tr ? 'AI Analiz Et' : 'AI Analyze'}
                                  </>
                                )}
                              </button>
                            </div>
                            {!isAnalyzing && (
                              <p className="text-xs text-slate-400 mt-2">
                                {tr
                                  ? 'Bu oturum hen\u00fcz analiz edilmedi. AI ile kalite analizi ba\u015flatmak i\u00e7in butona t\u0131klay\u0131n.'
                                  : 'This session has not been analyzed yet. Click the button to start AI quality analysis.'}
                              </p>
                            )}
                            {isAnalyzing && (
                              <div className="mt-3 flex items-center gap-3">
                                <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                  <div className="h-1.5 bg-gradient-to-r from-sky-400 to-cyan-400 rounded-full animate-pulse" style={{ width: '60%' }} />
                                </div>
                                <span className="text-[10px] text-slate-400">
                                  {tr ? 'Transcript analiz ediliyor...' : 'Analyzing transcript...'}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {showAnalysisResults && hasAnalysis && qs && (
                          <div className="p-4 border-b border-slate-200">
                            <SessionAnalysisDetail
                              qualityScore={qs}
                              tr={tr}
                              onReanalyze={() => handleAnalyzeSession(session)}
                              isAnalyzing={isAnalyzing}
                              showDetail={showCriteriaDetail}
                            />
                          </div>
                        )}

                        {assignment?.description && (
                          <div className="p-4 border-b border-slate-200">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1">{tr ? 'Görev Açıklaması' : 'Task Description'}</p>
                            <p className="text-sm text-slate-700 leading-relaxed">{assignment.description}</p>
                          </div>
                        )}

                        <div className="p-4">
                          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-3">{tr ? 'G\u00f6r\u00fc\u015fme Metni' : 'Transcript'}</p>
                          {session.transcript && session.transcript.length > 0 ? (
                            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                              {session.transcript.map((entry, i) => (
                                <div key={i} className={`flex gap-3 ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                  {entry.role !== 'user' && (
                                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                                      <Bot className="w-3.5 h-3.5 text-white" />
                                    </div>
                                  )}
                                  <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                                    entry.role === 'user'
                                      ? 'bg-sky-600 text-white rounded-br-md'
                                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md'
                                  }`}>
                                    <p className="text-sm leading-relaxed">{applyMaskingRules(entry.text, maskingRules)}</p>
                                  </div>
                                  {entry.role === 'user' && (
                                    <div className="w-7 h-7 rounded-lg bg-slate-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                                      <User className="w-3.5 h-3.5 text-white" />
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-8 text-slate-400 text-sm">
                              {tr ? 'Bu oturum i\u00e7in g\u00f6r\u00fc\u015fme metni bulunamad\u0131' : 'No transcript available for this session'}
                            </div>
                          )}
                        </div>

                        {(() => {
                          const sessionObjs = getSessionObjections(session.id);
                          const canObject = session.user_id === user?.id && hasAnalysis && showAnalysisResults;
                          const alreadyObjected = sessionObjs.some(o => o.user_id === user?.id);
                          const canReview = isAdmin || (assignment && assignment.assigned_by === user?.id);

                          return (
                            <div className="p-4 border-t border-slate-200">
                              <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-2">
                                  <AlertOctagon className="w-4 h-4 text-amber-600" />
                                  <h4 className="text-sm font-bold text-slate-800">
                                    {tr ? '\u0130tiraz Y\u00f6netimi' : 'Objection Management'}
                                  </h4>
                                  {sessionObjs.length > 0 && (
                                    <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                                      {sessionObjs.length}
                                    </span>
                                  )}
                                </div>
                                {canObject && !alreadyObjected && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setObjectionReason('');
                                      setObjectionDetail('');
                                      setObjectionModal(session.id);
                                    }}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold transition-colors shadow-sm"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    {tr ? '\u0130tiraz Et' : 'Submit Objection'}
                                  </button>
                                )}
                                {alreadyObjected && (
                                  <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    {tr ? '\u0130tiraz g\u00f6nderildi' : 'Objection submitted'}
                                  </span>
                                )}
                              </div>

                              {sessionObjs.length === 0 ? (
                                <div className="text-center py-6">
                                  <MessageCircle className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                                  <p className="text-xs text-slate-400">
                                    {tr ? 'Bu oturum i\u00e7in itiraz bulunmuyor' : 'No objections for this session'}
                                  </p>
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  {sessionObjs.map(obj => {
                                    const statusConfig = {
                                      pending: { label: tr ? 'Bekliyor' : 'Pending', bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', icon: Clock3 },
                                      reviewed: { label: tr ? '\u0130ncelendi' : 'Reviewed', bg: 'bg-sky-50 border-sky-200', text: 'text-sky-700', icon: CheckCircle },
                                      accepted: { label: tr ? 'Kabul Edildi' : 'Accepted', bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', icon: CheckCircle },
                                      rejected: { label: tr ? 'Reddedildi' : 'Rejected', bg: 'bg-red-50 border-red-200', text: 'text-red-700', icon: XCircle },
                                    }[obj.status];
                                    const StatusIcon = statusConfig.icon;

                                    return (
                                      <div key={obj.id} className={`rounded-xl border p-4 ${statusConfig.bg}`}>
                                        <div className="flex items-start justify-between gap-3 mb-2">
                                          <div className="flex items-center gap-2">
                                            <div className="w-7 h-7 rounded-lg bg-white/80 flex items-center justify-center">
                                              <User className="w-3.5 h-3.5 text-slate-600" />
                                            </div>
                                            <div>
                                              <p className="text-xs font-bold text-slate-800">{getUserName(obj.user_id)}</p>
                                              <p className="text-[10px] text-slate-400">{formatDate(obj.created_at)}</p>
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${statusConfig.text} ${statusConfig.bg}`}>
                                              <StatusIcon className="w-3 h-3" />
                                              {statusConfig.label}
                                            </span>
                                            {canReview && obj.status === 'pending' && (
                                              <button
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setReviewNote('');
                                                  setReviewStatus('accepted');
                                                  setReviewModal(obj);
                                                }}
                                                className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[10px] font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                                              >
                                                {tr ? 'Yan\u0131tla' : 'Respond'}
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                        <div className="ml-9 space-y-1.5">
                                          <p className="text-xs font-semibold text-slate-700">{obj.objection_reason}</p>
                                          {obj.objection_detail && (
                                            <p className="text-xs text-slate-600 leading-relaxed">{obj.objection_detail}</p>
                                          )}
                                          {obj.reviewer_note && (
                                            <div className="mt-2 bg-white/70 rounded-lg border border-white/50 p-2.5">
                                              <div className="flex items-center gap-1.5 mb-1">
                                                <MessageSquare className="w-3 h-3 text-sky-600" />
                                                <span className="text-[10px] font-bold text-slate-500 uppercase">
                                                  {tr ? 'Yan\u0131t' : 'Response'}
                                                  {obj.reviewer_id && ` - ${getUserName(obj.reviewer_id)}`}
                                                </span>
                                              </div>
                                              <p className="text-xs text-slate-700 leading-relaxed">{obj.reviewer_note}</p>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {filteredSessions.length > 0 && (
          <div className="px-5 border-t border-slate-100">
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredSessions.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
              labelTotal={tr ? 'sonu\u00e7' : 'results'}
              labelPerPage={tr ? 'Sayfa ba\u015f\u0131na:' : 'Per page:'}
              labelOf={tr ? '/' : 'of'}
            />
          </div>
        )}
      </div>

      {objectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 bg-amber-100 rounded-xl flex items-center justify-center">
                  <AlertOctagon className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{tr ? 'Sonuca \u0130tiraz Et' : 'Submit Objection'}</h3>
                  <p className="text-[10px] text-slate-400">{tr ? 'Geri bildiriminiz g\u00f6revi atayan ki\u015fiye iletilecektir' : 'Your feedback will be sent to the task assignor'}</p>
                </div>
              </div>
              <button onClick={() => setObjectionModal(null)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {tr ? '\u0130tiraz Nedeni *' : 'Objection Reason *'}
                </label>
                <input
                  type="text"
                  value={objectionReason}
                  onChange={e => setObjectionReason(e.target.value)}
                  placeholder={tr ? '\u00d6rne\u011fin: Kriter de\u011ferlendirmesi hatal\u0131' : 'E.g., Criteria evaluation is incorrect'}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {tr ? 'Detayl\u0131 A\u00e7\u0131klama' : 'Detailed Explanation'}
                </label>
                <textarea
                  value={objectionDetail}
                  onChange={e => setObjectionDetail(e.target.value)}
                  placeholder={tr ? '\u0130tiraz\u0131n\u0131zla ilgili detaylar\u0131 buraya yaz\u0131n...' : 'Provide details about your objection...'}
                  rows={4}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none resize-none"
                />
              </div>
            </div>
            <div className="p-5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                onClick={() => setObjectionModal(null)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                {tr ? '\u0130ptal' : 'Cancel'}
              </button>
              <button
                onClick={() => handleSubmitObjection(objectionModal)}
                disabled={!objectionReason.trim() || submittingObjection}
                className="flex items-center gap-1.5 px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold transition-colors disabled:opacity-50 shadow-sm"
              >
                {submittingObjection ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {tr ? 'G\u00f6nder' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 bg-sky-100 rounded-xl flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-sky-600" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{tr ? '\u0130tiraz\u0131 Yan\u0131tla' : 'Respond to Objection'}</h3>
                  <p className="text-[10px] text-slate-400">{getUserName(reviewModal.user_id)} - {reviewModal.objection_reason}</p>
                </div>
              </div>
              <button onClick={() => setReviewModal(null)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-xs font-semibold text-amber-800 mb-1">{reviewModal.objection_reason}</p>
                {reviewModal.objection_detail && (
                  <p className="text-xs text-amber-700">{reviewModal.objection_detail}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  {tr ? 'Karar' : 'Decision'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setReviewStatus('accepted')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border-2 ${
                      reviewStatus === 'accepted'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <CheckCircle className="w-4 h-4" />
                    {tr ? 'Kabul Et' : 'Accept'}
                  </button>
                  <button
                    onClick={() => setReviewStatus('rejected')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border-2 ${
                      reviewStatus === 'rejected'
                        ? 'border-red-500 bg-red-50 text-red-700'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <XCircle className="w-4 h-4" />
                    {tr ? 'Reddet' : 'Reject'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {tr ? 'Yan\u0131t Notu' : 'Response Note'}
                </label>
                <textarea
                  value={reviewNote}
                  onChange={e => setReviewNote(e.target.value)}
                  placeholder={tr ? '\u0130tirazla ilgili yan\u0131t\u0131n\u0131z\u0131 yaz\u0131n...' : 'Write your response to the objection...'}
                  rows={3}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none resize-none"
                />
              </div>
            </div>

            <div className="p-5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                onClick={() => setReviewModal(null)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                {tr ? '\u0130ptal' : 'Cancel'}
              </button>
              <button
                onClick={handleReviewObjection}
                disabled={submittingReview}
                className={`flex items-center gap-1.5 px-5 py-2 text-white rounded-xl text-sm font-bold transition-colors disabled:opacity-50 shadow-sm ${
                  reviewStatus === 'accepted'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {submittingReview ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {tr ? 'Yan\u0131tla' : 'Submit Response'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
