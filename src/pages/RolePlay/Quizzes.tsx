import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import * as XLSX from 'xlsx';
import {
  ClipboardList, Plus, Search, Trash2, CreditCard as Edit3, Users, Bot, Loader2,
  CheckCircle, XCircle, Clock, Sparkles, Filter, ToggleLeft, ToggleRight, ChevronRight,
  HelpCircle, BarChart3, Download, X, Trophy, Eye, FileSpreadsheet, FileText, FileJson,
  ArrowLeft
} from 'lucide-react';

interface Quiz {
  id: string;
  title: string;
  description: string;
  agent_id: string | null;
  is_ai_generated: boolean;
  is_active: boolean;
  passing_score: number;
  time_limit_minutes: number | null;
  question_count: number;
  created_at: string;
  created_by: string;
}

interface Agent {
  id: string;
  name: string;
  name_tr?: string | null;
}

interface QuizAttemptReport {
  id: string;
  user_id: string;
  score: number;
  max_score: number;
  percentage: number;
  passed: boolean;
  started_at: string;
  completed_at: string;
  time_spent_seconds: number | null;
  answers: { questionId: string; answer: string; isCorrect: boolean; points: number }[];
  user_profile: { full_name: string | null; email: string | null } | null;
}

interface QuizQuestion {
  id: string;
  question_text: string;
  question_type: string;
  options: { text: string; isCorrect: boolean }[];
  correct_answer: string;
  explanation: string;
  points: number;
  sort_order: number;
}

export default function Quizzes() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const { user, userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.replace(/\/quizzes$/, '');

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterAgent, setFilterAgent] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAgentId, setFormAgentId] = useState('');
  const [formPassingScore, setFormPassingScore] = useState(70);
  const [formTimeLimit, setFormTimeLimit] = useState('');
  const [saving, setSaving] = useState(false);

  const [reportQuiz, setReportQuiz] = useState<Quiz | null>(null);
  const [reportAttempts, setReportAttempts] = useState<QuizAttemptReport[]>([]);
  const [reportQuestions, setReportQuestions] = useState<QuizQuestion[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportExporting, setReportExporting] = useState(false);
  const [reportViewAttempt, setReportViewAttempt] = useState<QuizAttemptReport | null>(null);
  const [bulkExporting, setBulkExporting] = useState(false);

  useEffect(() => {
    if (userProfile?.tenant_id) loadData();
  }, [userProfile?.tenant_id]);

  const loadData = async () => {
    setLoading(true);
    const [quizRes, agentRes] = await Promise.all([
      supabase
        .from('quizzes')
        .select('*')
        .eq('tenant_id', userProfile!.tenant_id)
        .order('created_at', { ascending: false }),
      supabase
        .from('ai_agents')
        .select('id, name, name_tr')
        .eq('tenant_id', userProfile!.tenant_id)
        .eq('status', 'active')
        .order('name'),
    ]);
    setQuizzes(quizRes.data || []);
    setAgents(agentRes.data || []);
    setLoading(false);
  };

  const filtered = quizzes.filter(q => {
    if (search && !q.title.toLowerCase().includes(search.toLowerCase()) && !q.description.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterAgent !== 'all' && q.agent_id !== filterAgent) return false;
    return true;
  });

  const openCreate = () => {
    setEditingQuiz(null);
    setFormTitle('');
    setFormDescription('');
    setFormAgentId('');
    setFormPassingScore(70);
    setFormTimeLimit('');
    setShowCreateModal(true);
  };

  const openEdit = (q: Quiz) => {
    setEditingQuiz(q);
    setFormTitle(q.title);
    setFormDescription(q.description);
    setFormAgentId(q.agent_id || '');
    setFormPassingScore(q.passing_score);
    setFormTimeLimit(q.time_limit_minutes?.toString() || '');
    setShowCreateModal(true);
  };

  const saveQuiz = async () => {
    if (!formTitle.trim() || !user || !userProfile) return;
    setSaving(true);

    const payload = {
      title: formTitle.trim(),
      description: formDescription.trim(),
      agent_id: formAgentId || null,
      passing_score: formPassingScore,
      time_limit_minutes: formTimeLimit ? parseInt(formTimeLimit) : null,
      updated_at: new Date().toISOString(),
    };

    if (editingQuiz) {
      await supabase.from('quizzes').update(payload).eq('id', editingQuiz.id);
    } else {
      await supabase.from('quizzes').insert({
        ...payload,
        tenant_id: userProfile.tenant_id,
        created_by: user.id,
      });
    }

    setSaving(false);
    setShowCreateModal(false);
    loadData();
  };

  const toggleActive = async (q: Quiz) => {
    await supabase.from('quizzes').update({ is_active: !q.is_active }).eq('id', q.id);
    setQuizzes(prev => prev.map(x => x.id === q.id ? { ...x, is_active: !x.is_active } : x));
  };

  const deleteQuiz = async (id: string) => {
    if (!confirm(tr ? 'Bu quiz silinecek, emin misiniz?' : 'Delete this quiz?')) return;
    await supabase.from('quizzes').delete().eq('id', id);
    loadData();
  };

  const openReport = async (quiz: Quiz) => {
    setReportQuiz(quiz);
    setReportLoading(true);
    setReportViewAttempt(null);

    const [attRes, qRes] = await Promise.all([
      supabase
        .from('quiz_attempts')
        .select('id, user_id, score, max_score, percentage, passed, started_at, completed_at, time_spent_seconds, answers')
        .eq('quiz_id', quiz.id)
        .order('completed_at', { ascending: false }),
      supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', quiz.id)
        .order('sort_order'),
    ]);

    const attempts = attRes.data || [];
    const userIds = [...new Set(attempts.map((a: any) => a.user_id))];
    let profileMap: Record<string, { full_name: string | null; email: string | null }> = {};

    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from('user_profiles')
        .select('id, full_name, email')
        .in('id', userIds);
      (profiles || []).forEach((p: any) => {
        profileMap[p.id] = { full_name: p.full_name, email: p.email };
      });
    }

    setReportAttempts(attempts.map((a: any) => ({
      ...a,
      user_profile: profileMap[a.user_id] || null,
    })));
    setReportQuestions(qRes.data || []);
    setReportLoading(false);
  };

  const getReportStats = () => {
    const total = reportAttempts.length;
    if (total === 0) return { total: 0, passed: 0, failed: 0, avgScore: 0, avgTime: 0, passRate: 0 };
    const passed = reportAttempts.filter(a => a.passed).length;
    const avgScore = Math.round(reportAttempts.reduce((s, a) => s + a.percentage, 0) / total);
    const withTime = reportAttempts.filter(a => a.time_spent_seconds != null);
    const avgTime = withTime.length > 0
      ? Math.round(withTime.reduce((s, a) => s + (a.time_spent_seconds || 0), 0) / withTime.length)
      : 0;
    return { total, passed, failed: total - passed, avgScore, avgTime, passRate: Math.round((passed / total) * 100) };
  };

  const getQuestionStats = () => {
    return reportQuestions.map(q => {
      const answersForQ = reportAttempts
        .map(a => a.answers.find(ans => ans.questionId === q.id))
        .filter(Boolean);
      const total = answersForQ.length;
      const correct = answersForQ.filter(a => a?.isCorrect).length;
      return {
        id: q.id,
        text: q.question_text,
        type: q.question_type,
        total,
        correct,
        incorrect: total - correct,
        successRate: total > 0 ? Math.round((correct / total) * 100) : 0,
        points: q.points,
      };
    });
  };

  const exportReport = async (format: 'xlsx' | 'csv' | 'json') => {
    if (!reportQuiz) return;
    setReportExporting(true);
    try {
      const rows = reportAttempts.map(a => {
        const correctCount = a.answers.filter(ans => ans.isCorrect).length;
        const row: Record<string, unknown> = {
          [tr ? 'Kullanici' : 'User']: a.user_profile?.full_name || a.user_profile?.email || a.user_id,
          [tr ? 'Email' : 'Email']: a.user_profile?.email || '-',
          [tr ? 'Puan' : 'Score']: a.score,
          [tr ? 'Maks Puan' : 'Max Score']: a.max_score,
          [tr ? 'Yuzde' : 'Percentage']: a.percentage,
          [tr ? 'Sonuc' : 'Result']: a.passed ? (tr ? 'Basarili' : 'Passed') : (tr ? 'Basarisiz' : 'Failed'),
          [tr ? 'Dogru' : 'Correct']: correctCount,
          [tr ? 'Yanlis' : 'Wrong']: a.answers.length - correctCount,
          [tr ? 'Sure (sn)' : 'Duration (sec)']: a.time_spent_seconds || '-',
          [tr ? 'Baslangic' : 'Started']: a.started_at ? new Date(a.started_at).toLocaleString() : '-',
          [tr ? 'Bitis' : 'Completed']: a.completed_at ? new Date(a.completed_at).toLocaleString() : '-',
        };

        reportQuestions.forEach((q, qi) => {
          const ans = a.answers.find(ans => ans.questionId === q.id);
          row[`Q${qi + 1}: ${q.question_text.slice(0, 50)}`] = ans?.answer || '';
          row[`Q${qi + 1} ${tr ? 'Dogru mu' : 'Correct'}`] = ans?.isCorrect ? (tr ? 'Evet' : 'Yes') : (tr ? 'Hayir' : 'No');
        });

        return row;
      });

      if (rows.length === 0) {
        alert(tr ? 'Indirilecek veri yok' : 'No data to export');
        return;
      }

      const filename = `quiz-report-${reportQuiz.title.replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}`;

      if (format === 'json') {
        const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `${filename}.json`; a.click();
        URL.revokeObjectURL(url);
      } else if (format === 'csv') {
        const headers = Object.keys(rows[0]);
        const csv = [
          headers.map(h => `"${h}"`).join(','),
          ...rows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))
        ].join('\n');
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `${filename}.csv`; a.click();
        URL.revokeObjectURL(url);
      } else {
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Report');

        const qStats = getQuestionStats();
        const qRows = qStats.map((q, i) => ({
          '#': i + 1,
          [tr ? 'Soru' : 'Question']: q.text,
          [tr ? 'Tip' : 'Type']: q.type,
          [tr ? 'Puan' : 'Points']: q.points,
          [tr ? 'Toplam Cevap' : 'Total Answers']: q.total,
          [tr ? 'Dogru' : 'Correct']: q.correct,
          [tr ? 'Yanlis' : 'Wrong']: q.incorrect,
          [tr ? 'Basari Orani' : 'Success Rate']: `${q.successRate}%`,
        }));
        const ws2 = XLSX.utils.json_to_sheet(qRows);
        XLSX.utils.book_append_sheet(wb, ws2, tr ? 'Soru Analizi' : 'Question Analysis');

        XLSX.writeFile(wb, `${filename}.xlsx`);
      }
    } finally {
      setReportExporting(false);
    }
  };

  const exportBulkReport = async () => {
    if (!userProfile?.tenant_id) return;
    setBulkExporting(true);
    try {
      const { data: allAttempts } = await supabase
        .from('quiz_attempts')
        .select('id, quiz_id, user_id, score, max_score, percentage, passed, started_at, completed_at, time_spent_seconds, answers')
        .eq('tenant_id', userProfile.tenant_id)
        .order('completed_at', { ascending: false });

      if (!allAttempts || allAttempts.length === 0) {
        alert(tr ? 'Indirilecek veri yok' : 'No data to export');
        return;
      }

      const userIds = [...new Set(allAttempts.map(a => a.user_id))];
      const quizIds = [...new Set(allAttempts.map(a => a.quiz_id))];

      const [profileRes, quizTitleRes, questionsRes] = await Promise.all([
        supabase.from('user_profiles').select('id, full_name, email').in('id', userIds),
        supabase.from('quizzes').select('id, title, passing_score').in('id', quizIds),
        supabase.from('quiz_questions').select('id, quiz_id, question_text, points').in('quiz_id', quizIds).order('sort_order'),
      ]);

      const profileMap: Record<string, { full_name: string | null; email: string | null }> = {};
      (profileRes.data || []).forEach((p: any) => { profileMap[p.id] = { full_name: p.full_name, email: p.email }; });

      const quizMap: Record<string, { title: string; passing_score: number }> = {};
      (quizTitleRes.data || []).forEach((q: any) => { quizMap[q.id] = { title: q.title, passing_score: q.passing_score }; });

      const questionsByQuiz: Record<string, any[]> = {};
      (questionsRes.data || []).forEach((q: any) => {
        if (!questionsByQuiz[q.quiz_id]) questionsByQuiz[q.quiz_id] = [];
        questionsByQuiz[q.quiz_id].push(q);
      });

      // Sheet 1: Karne - user performance summary per quiz
      const userQuizMap: Record<string, Record<string, { best: number; attempts: number; passed: boolean; totalTime: number }>> = {};
      allAttempts.forEach(a => {
        if (!userQuizMap[a.user_id]) userQuizMap[a.user_id] = {};
        const prev = userQuizMap[a.user_id][a.quiz_id];
        if (!prev || a.percentage > prev.best) {
          userQuizMap[a.user_id][a.quiz_id] = {
            best: a.percentage,
            attempts: (prev?.attempts || 0) + 1,
            passed: a.passed || prev?.passed || false,
            totalTime: (prev?.totalTime || 0) + (a.time_spent_seconds || 0),
          };
        } else {
          userQuizMap[a.user_id][a.quiz_id] = {
            ...prev,
            attempts: prev.attempts + 1,
            passed: prev.passed || a.passed,
            totalTime: prev.totalTime + (a.time_spent_seconds || 0),
          };
        }
      });

      const karneRows = Object.entries(userQuizMap).map(([userId, quizResults]) => {
        const profile = profileMap[userId];
        const row: Record<string, unknown> = {
          [tr ? 'Ad Soyad' : 'Full Name']: profile?.full_name || '-',
          [tr ? 'Email' : 'Email']: profile?.email || '-',
        };

        let totalBest = 0;
        let quizCount = 0;
        let passedCount = 0;

        quizIds.forEach(qid => {
          const quiz = quizMap[qid];
          if (!quiz) return;
          const result = quizResults[qid];
          row[`${quiz.title} (%)`] = result ? result.best : '-';
          row[`${quiz.title} ${tr ? 'Sonuc' : 'Result'}`] = result
            ? (result.passed ? (tr ? 'Basarili' : 'Passed') : (tr ? 'Basarisiz' : 'Failed'))
            : (tr ? 'Henuz yapilmadi' : 'Not taken');
          row[`${quiz.title} ${tr ? 'Deneme' : 'Attempts'}`] = result ? result.attempts : 0;

          if (result) {
            totalBest += result.best;
            quizCount++;
            if (result.passed) passedCount++;
          }
        });

        row[tr ? 'Genel Ortalama (%)' : 'Overall Avg (%)'] = quizCount > 0 ? Math.round(totalBest / quizCount) : '-';
        row[tr ? 'Basarili Quiz' : 'Passed Quizzes'] = `${passedCount}/${quizIds.length}`;
        return row;
      });

      // Sheet 2: All attempts detail
      const detailRows = allAttempts.map(a => {
        const profile = profileMap[a.user_id];
        const quiz = quizMap[a.quiz_id];
        const correctCount = (a.answers as any[]).filter((ans: any) => ans.isCorrect).length;
        return {
          [tr ? 'Quiz' : 'Quiz']: quiz?.title || a.quiz_id,
          [tr ? 'Kullanici' : 'User']: profile?.full_name || profile?.email || a.user_id,
          [tr ? 'Email' : 'Email']: profile?.email || '-',
          [tr ? 'Puan' : 'Score']: a.score,
          [tr ? 'Maks Puan' : 'Max Score']: a.max_score,
          [tr ? 'Yuzde' : 'Percentage']: a.percentage,
          [tr ? 'Sonuc' : 'Result']: a.passed ? (tr ? 'Basarili' : 'Passed') : (tr ? 'Basarisiz' : 'Failed'),
          [tr ? 'Dogru' : 'Correct']: correctCount,
          [tr ? 'Yanlis' : 'Wrong']: (a.answers as any[]).length - correctCount,
          [tr ? 'Sure (sn)' : 'Duration (sec)']: a.time_spent_seconds || '-',
          [tr ? 'Tarih' : 'Date']: a.completed_at ? new Date(a.completed_at).toLocaleString() : '-',
        };
      });

      // Sheet 3: Question analysis per quiz
      const qAnalysisRows: Record<string, unknown>[] = [];
      quizIds.forEach(qid => {
        const quiz = quizMap[qid];
        const qs = questionsByQuiz[qid] || [];
        const quizAttempts = allAttempts.filter(a => a.quiz_id === qid);

        qs.forEach((q: any, qi: number) => {
          const answersForQ = quizAttempts
            .map(a => (a.answers as any[]).find((ans: any) => ans.questionId === q.id))
            .filter(Boolean);
          const total = answersForQ.length;
          const correct = answersForQ.filter((a: any) => a.isCorrect).length;

          qAnalysisRows.push({
            [tr ? 'Quiz' : 'Quiz']: quiz?.title || qid,
            '#': qi + 1,
            [tr ? 'Soru' : 'Question']: q.question_text,
            [tr ? 'Puan' : 'Points']: q.points,
            [tr ? 'Toplam Cevap' : 'Total Answers']: total,
            [tr ? 'Dogru' : 'Correct']: correct,
            [tr ? 'Yanlis' : 'Wrong']: total - correct,
            [tr ? 'Basari Orani' : 'Success Rate']: total > 0 ? `${Math.round((correct / total) * 100)}%` : '-',
          });
        });
      });

      const wb = XLSX.utils.book_new();

      if (karneRows.length > 0) {
        const ws1 = XLSX.utils.json_to_sheet(karneRows);
        XLSX.utils.book_append_sheet(wb, ws1, tr ? 'Karne' : 'Report Card');
      }
      if (detailRows.length > 0) {
        const ws2 = XLSX.utils.json_to_sheet(detailRows);
        XLSX.utils.book_append_sheet(wb, ws2, tr ? 'Tum Denemeler' : 'All Attempts');
      }
      if (qAnalysisRows.length > 0) {
        const ws3 = XLSX.utils.json_to_sheet(qAnalysisRows);
        XLSX.utils.book_append_sheet(wb, ws3, tr ? 'Soru Analizi' : 'Question Analysis');
      }

      XLSX.writeFile(wb, `quiz-karne-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } finally {
      setBulkExporting(false);
    }
  };

  const getAgentName = (id: string | null) => {
    if (!id) return '-';
    const a = agents.find(a => a.id === id);
    return a ? (tr && a.name_tr ? a.name_tr : a.name) : '-';
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-sky-600" />
            {tr ? 'Quizler' : 'Quizzes'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr ? 'Quiz olusturun, duzenleyin ve kullanicilara atayin' : 'Create, edit and assign quizzes to users'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <button onClick={exportBulkReport} disabled={bulkExporting}
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
              {bulkExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {tr ? 'Toplu Karne' : 'Bulk Report'}
            </button>
            <button onClick={openCreate}
              className="flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors">
              <Plus className="w-4 h-4" />
              {tr ? 'Yeni Quiz' : 'New Quiz'}
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={tr ? 'Quiz ara...' : 'Search quizzes...'}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <select value={filterAgent} onChange={e => setFilterAgent(e.target.value)}
            className="pl-10 pr-8 py-2.5 border border-slate-200 rounded-lg text-sm appearance-none bg-white focus:ring-2 focus:ring-sky-500">
            <option value="all">{tr ? 'Tum Asistanlar' : 'All Agents'}</option>
            {agents.map(a => (
              <option key={a.id} value={a.id}>{tr && a.name_tr ? a.name_tr : a.name}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p className="text-sm">{tr ? 'Henuz quiz bulunmuyor' : 'No quizzes found'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(q => (
            <div key={q.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">{q.title}</h3>
                  {q.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{q.description}</p>
                  )}
                </div>
                {q.is_ai_generated && (
                  <span className="flex-shrink-0 flex items-center gap-1 text-[10px] font-semibold bg-gradient-to-r from-sky-100 to-teal-100 text-teal-700 px-2 py-0.5 rounded-full">
                    <Sparkles className="w-3 h-3" /> AI
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {q.agent_id && (
                  <span className="flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
                    <Bot className="w-3 h-3" /> {getAgentName(q.agent_id)}
                  </span>
                )}
                <span className="flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
                  <ClipboardList className="w-3 h-3" /> {q.question_count} {tr ? 'soru' : 'questions'}
                </span>
                {q.time_limit_minutes && (
                  <span className="flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
                    <Clock className="w-3 h-3" /> {q.time_limit_minutes} dk
                  </span>
                )}
                <span className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded-full ${q.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                  {q.is_active ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  {q.is_active ? (tr ? 'Aktif' : 'Active') : (tr ? 'Pasif' : 'Inactive')}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{new Date(q.created_at).toLocaleDateString()}</span>
                <span>{tr ? 'Gecme puani' : 'Pass score'}: {q.passing_score}%</span>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100 flex-wrap">
                  <button onClick={() => navigate(`${basePath}/quiz-editor?quizId=${q.id}`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors">
                    <ClipboardList className="w-3 h-3" /> {tr ? 'Sorular' : 'Questions'}
                  </button>
                  <button onClick={() => openReport(q)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors">
                    <BarChart3 className="w-3 h-3" /> {tr ? 'Rapor' : 'Report'}
                  </button>
                  <button onClick={() => openEdit(q)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors">
                    <Edit3 className="w-3 h-3" /> {tr ? 'Duzenle' : 'Edit'}
                  </button>
                  <button onClick={() => toggleActive(q)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors">
                    {q.is_active ? <ToggleRight className="w-3 h-3" /> : <ToggleLeft className="w-3 h-3" />}
                    {q.is_active ? (tr ? 'Kapat' : 'Deactivate') : (tr ? 'Ac' : 'Activate')}
                  </button>
                  <button onClick={() => deleteQuiz(q.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors ml-auto">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {reportQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => { setReportQuiz(null); setReportViewAttempt(null); }}>
          <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white z-10 border-b border-slate-100 p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-amber-500" />
                    {tr ? 'Quiz Raporu' : 'Quiz Report'}: {reportQuiz.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">{reportQuiz.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!reportLoading && reportAttempts.length > 0 && (
                    <div className="flex items-center gap-1">
                      <button onClick={() => exportReport('xlsx')} disabled={reportExporting}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors disabled:opacity-50">
                        {reportExporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileSpreadsheet className="w-3 h-3" />} XLSX
                      </button>
                      <button onClick={() => exportReport('csv')} disabled={reportExporting}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors disabled:opacity-50">
                        <FileText className="w-3 h-3" /> CSV
                      </button>
                      <button onClick={() => exportReport('json')} disabled={reportExporting}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50">
                        <FileJson className="w-3 h-3" /> JSON
                      </button>
                    </div>
                  )}
                  <button onClick={() => { setReportQuiz(null); setReportViewAttempt(null); }}
                    className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                    <X className="w-5 h-5 text-slate-500" />
                  </button>
                </div>
              </div>

              {!reportLoading && reportAttempts.length > 0 && (() => {
                const stats = getReportStats();
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4">
                    <div className="bg-slate-50 rounded-xl p-3 text-center">
                      <p className="text-[10px] text-slate-500">{tr ? 'Toplam Deneme' : 'Total Attempts'}</p>
                      <p className="text-xl font-bold text-slate-900">{stats.total}</p>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-3 text-center">
                      <p className="text-[10px] text-emerald-600">{tr ? 'Basarili' : 'Passed'}</p>
                      <p className="text-xl font-bold text-emerald-700">{stats.passed}</p>
                    </div>
                    <div className="bg-red-50 rounded-xl p-3 text-center">
                      <p className="text-[10px] text-red-500">{tr ? 'Basarisiz' : 'Failed'}</p>
                      <p className="text-xl font-bold text-red-600">{stats.failed}</p>
                    </div>
                    <div className="bg-sky-50 rounded-xl p-3 text-center">
                      <p className="text-[10px] text-sky-500">{tr ? 'Ort. Puan' : 'Avg Score'}</p>
                      <p className="text-xl font-bold text-sky-700">{stats.avgScore}%</p>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-3 text-center">
                      <p className="text-[10px] text-amber-600">{tr ? 'Basari Orani' : 'Pass Rate'}</p>
                      <p className="text-xl font-bold text-amber-700">{stats.passRate}%</p>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="p-6">
              {reportLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
                </div>
              ) : reportAttempts.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">{tr ? 'Henuz deneme yapilmamis' : 'No attempts yet'}</p>
                </div>
              ) : reportViewAttempt ? (
                <div>
                  <button onClick={() => setReportViewAttempt(null)}
                    className="flex items-center gap-1.5 text-xs font-medium text-sky-600 hover:text-sky-700 mb-4 transition-colors">
                    <ArrowLeft className="w-3.5 h-3.5" /> {tr ? 'Tum Denemelere Don' : 'Back to All Attempts'}
                  </button>

                  <div className={`rounded-xl p-4 mb-4 ${reportViewAttempt.passed
                    ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200'
                    : 'bg-gradient-to-r from-red-50 to-orange-50 border border-red-200'
                  }`}>
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                        reportViewAttempt.passed ? 'bg-emerald-100' : 'bg-red-100'
                      }`}>
                        {reportViewAttempt.passed ? <Trophy className="w-6 h-6 text-emerald-600" /> : <XCircle className="w-6 h-6 text-red-500" />}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {reportViewAttempt.user_profile?.full_name || reportViewAttempt.user_profile?.email || reportViewAttempt.user_id}
                        </p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className={`text-xl font-bold ${reportViewAttempt.passed ? 'text-emerald-600' : 'text-red-500'}`}>
                            {reportViewAttempt.percentage}%
                          </span>
                          <span className="text-xs text-slate-500">{reportViewAttempt.score}/{reportViewAttempt.max_score} {tr ? 'puan' : 'pts'}</span>
                          {reportViewAttempt.time_spent_seconds != null && (
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {Math.floor(reportViewAttempt.time_spent_seconds / 60)}:{(reportViewAttempt.time_spent_seconds % 60).toString().padStart(2, '0')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {reportQuestions.map((q, idx) => {
                      const attemptAnswer = reportViewAttempt.answers.find(a => a.questionId === q.id);
                      const userAnswer = attemptAnswer?.answer || '';
                      const isCorrect = attemptAnswer?.isCorrect || false;
                      const earnedPoints = attemptAnswer?.points || 0;

                      return (
                        <div key={q.id} className={`rounded-xl border-2 p-4 ${
                          isCorrect ? 'border-emerald-200 bg-emerald-50/50' : 'border-red-200 bg-red-50/50'
                        }`}>
                          <div className="flex items-start gap-3">
                            <span className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
                              isCorrect ? 'bg-emerald-100' : 'bg-red-100'
                            }`}>
                              {isCorrect ? <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-medium text-slate-900">{idx + 1}. {q.question_text}</p>
                                <span className={`text-xs font-bold flex-shrink-0 px-2 py-0.5 rounded-full ${
                                  isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                                }`}>
                                  {earnedPoints}/{q.points}
                                </span>
                              </div>
                              {(q.question_type === 'multiple_choice' || q.question_type === 'true_false') && (
                                <div className="mt-2 space-y-1">
                                  {q.options.map((opt, oi) => {
                                    const isUserChoice = opt.text === userAnswer;
                                    const isCorrectOpt = opt.isCorrect;
                                    let cls = 'border-slate-200 bg-white text-slate-500';
                                    if (isUserChoice && isCorrectOpt) cls = 'border-emerald-400 bg-emerald-50 text-emerald-800';
                                    else if (isUserChoice && !isCorrectOpt) cls = 'border-red-400 bg-red-50 text-red-700';
                                    else if (isCorrectOpt) cls = 'border-emerald-300 bg-emerald-50/50 text-emerald-700';
                                    return (
                                      <div key={oi} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${cls}`}>
                                        <span>{opt.text}</span>
                                        {isUserChoice && isCorrectOpt && <CheckCircle className="w-3 h-3 text-emerald-500 ml-auto" />}
                                        {isUserChoice && !isCorrectOpt && <XCircle className="w-3 h-3 text-red-500 ml-auto" />}
                                        {!isUserChoice && isCorrectOpt && <CheckCircle className="w-3 h-3 text-emerald-400 ml-auto" />}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                              {q.question_type === 'open_ended' && (
                                <div className="mt-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-700">
                                  {userAnswer || (tr ? '(Bos)' : '(Empty)')}
                                </div>
                              )}
                              {q.explanation && (
                                <div className="mt-2 px-3 py-2 rounded-lg bg-sky-50 border border-sky-100 text-xs text-sky-700">
                                  {q.explanation}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div>
                  {/* Question difficulty analysis */}
                  {reportQuestions.length > 0 && (
                    <div className="mb-6">
                      <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                        <ClipboardList className="w-4 h-4" />
                        {tr ? 'Soru Analizi' : 'Question Analysis'}
                      </h4>
                      <div className="bg-slate-50 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-slate-200">
                                <th className="text-left px-4 py-2.5 font-semibold text-slate-600">#</th>
                                <th className="text-left px-4 py-2.5 font-semibold text-slate-600">{tr ? 'Soru' : 'Question'}</th>
                                <th className="text-center px-4 py-2.5 font-semibold text-slate-600">{tr ? 'Dogru' : 'Correct'}</th>
                                <th className="text-center px-4 py-2.5 font-semibold text-slate-600">{tr ? 'Yanlis' : 'Wrong'}</th>
                                <th className="text-center px-4 py-2.5 font-semibold text-slate-600">{tr ? 'Basari' : 'Rate'}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {getQuestionStats().map((qs, i) => (
                                <tr key={qs.id} className="border-b border-slate-100 last:border-0">
                                  <td className="px-4 py-2.5 text-slate-500">{i + 1}</td>
                                  <td className="px-4 py-2.5 text-slate-800 max-w-[300px] truncate">{qs.text}</td>
                                  <td className="px-4 py-2.5 text-center text-emerald-600 font-semibold">{qs.correct}</td>
                                  <td className="px-4 py-2.5 text-center text-red-500 font-semibold">{qs.incorrect}</td>
                                  <td className="px-4 py-2.5 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                        <div className={`h-full rounded-full transition-all ${
                                          qs.successRate >= 70 ? 'bg-emerald-500' : qs.successRate >= 40 ? 'bg-amber-500' : 'bg-red-500'
                                        }`} style={{ width: `${qs.successRate}%` }} />
                                      </div>
                                      <span className={`font-semibold ${
                                        qs.successRate >= 70 ? 'text-emerald-600' : qs.successRate >= 40 ? 'text-amber-600' : 'text-red-500'
                                      }`}>{qs.successRate}%</span>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Individual attempts */}
                  <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    {tr ? 'Kullanici Denemeleri' : 'User Attempts'} ({reportAttempts.length})
                  </h4>
                  <div className="space-y-2">
                    {reportAttempts.map(a => (
                      <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-shadow">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                            a.passed ? 'bg-emerald-100' : 'bg-red-100'
                          }`}>
                            {a.passed ? <CheckCircle className="w-5 h-5 text-emerald-600" /> : <XCircle className="w-5 h-5 text-red-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {a.user_profile?.full_name || a.user_profile?.email || a.user_id}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className={`text-sm font-bold ${a.passed ? 'text-emerald-600' : 'text-red-500'}`}>
                                {a.percentage}%
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {a.score}/{a.max_score} {tr ? 'puan' : 'pts'}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {a.answers.filter(ans => ans.isCorrect).length}/{a.answers.length} {tr ? 'dogru' : 'correct'}
                              </span>
                            </div>
                          </div>
                          <div className="text-right flex-shrink-0 space-y-0.5">
                            <p className="text-[10px] text-slate-500">
                              {a.completed_at ? new Date(a.completed_at).toLocaleDateString() : '-'}
                            </p>
                            {a.time_spent_seconds != null && (
                              <p className="text-[10px] text-slate-400">
                                {Math.floor(a.time_spent_seconds / 60)}:{(a.time_spent_seconds % 60).toString().padStart(2, '0')}
                              </p>
                            )}
                          </div>
                          <button onClick={() => setReportViewAttempt(a)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors flex-shrink-0">
                            <Eye className="w-3 h-3" /> {tr ? 'Detay' : 'Detail'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingQuiz ? (tr ? 'Quiz Duzenle' : 'Edit Quiz') : (tr ? 'Yeni Quiz Olustur' : 'Create New Quiz')}
              </h3>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">{tr ? 'Baslik' : 'Title'} *</label>
                <input type="text" value={formTitle} onChange={e => setFormTitle(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                  placeholder={tr ? 'Quiz basligi' : 'Quiz title'} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">{tr ? 'Aciklama' : 'Description'}</label>
                <textarea value={formDescription} onChange={e => setFormDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 resize-none"
                  placeholder={tr ? 'Quiz aciklamasi' : 'Quiz description'} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">{tr ? 'Senaryo (Opsiyonel)' : 'Scenario (Optional)'}</label>
                <select value={formAgentId} onChange={e => setFormAgentId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm appearance-none bg-white focus:ring-2 focus:ring-sky-500">
                  <option value="">{tr ? 'Senaryo secin (opsiyonel)' : 'Select scenario (optional)'}</option>
                  {agents.map(a => (
                    <option key={a.id} value={a.id}>{tr && a.name_tr ? a.name_tr : a.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">{tr ? 'Gecme Puani (%)' : 'Passing Score (%)'}</label>
                  <input type="number" value={formPassingScore} onChange={e => setFormPassingScore(parseInt(e.target.value) || 0)}
                    min={0} max={100}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">{tr ? 'Sure Limiti (dk)' : 'Time Limit (min)'}</label>
                  <input type="number" value={formTimeLimit} onChange={e => setFormTimeLimit(e.target.value)}
                    min={1}
                    placeholder={tr ? 'Opsiyonel' : 'Optional'}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500" />
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex items-center justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 transition-colors">
                {tr ? 'Iptal' : 'Cancel'}
              </button>
              <button onClick={saveQuiz} disabled={!formTitle.trim() || saving}
                className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingQuiz ? (tr ? 'Guncelle' : 'Update') : (tr ? 'Olustur' : 'Create')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
