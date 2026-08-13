import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Plus, Trash2, Save, Loader2, Sparkles, GripVertical,
  CheckCircle, XCircle, ChevronDown, ChevronUp, Bot,
  ArrowLeft, HelpCircle, Users, AlertCircle
} from 'lucide-react';

interface QuizQuestion {
  id?: string;
  quiz_id?: string;
  question_text: string;
  question_type: 'multiple_choice' | 'true_false' | 'open_ended';
  options: { text: string; isCorrect: boolean }[];
  correct_answer: string;
  explanation: string;
  points: number;
  sort_order: number;
}

interface Quiz {
  id: string;
  title: string;
  description: string;
  agent_id: string | null;
  passing_score: number;
  question_count: number;
}

interface Agent {
  id: string;
  name: string;
  name_tr?: string | null;
}

interface AgentWithSessions {
  agent_id: string;
  agent_name: string;
  agent_name_tr: string | null;
  session_count: number;
}

interface UserOption {
  id: string;
  email: string;
  full_name: string | null;
}

export default function QuizEditor() {
  const [searchParams] = useSearchParams();
  const quizId = searchParams.get('quizId');
  const { language } = useLanguage();
  const tr = language === 'tr';
  const { user, userProfile } = useAuth();

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expandedQ, setExpandedQ] = useState<number | null>(null);

  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiAgentId, setAiAgentId] = useState('');
  const [aiUserId, setAiUserId] = useState('all');
  const [aiQuestionCount, setAiQuestionCount] = useState(10);
  const [showAiModal, setShowAiModal] = useState(false);
  const [agentSessions, setAgentSessions] = useState<AgentWithSessions[]>([]);
  const [loadingScenarios, setLoadingScenarios] = useState(false);

  useEffect(() => {
    if (userProfile?.tenant_id && quizId) loadData();
  }, [userProfile?.tenant_id, quizId]);

  const loadData = async () => {
    setLoading(true);
    const [quizRes, quesRes, agentRes, userRes] = await Promise.all([
      supabase.from('quizzes').select('id, title, description, agent_id, passing_score, question_count').eq('id', quizId!).maybeSingle(),
      supabase.from('quiz_questions').select('*').eq('quiz_id', quizId!).order('sort_order'),
      supabase.from('ai_agents').select('id, name, name_tr').eq('tenant_id', userProfile!.tenant_id).eq('status', 'active').order('name'),
      supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile!.tenant_id).order('full_name'),
    ]);
    setQuiz(quizRes.data);
    setQuestions(quesRes.data || []);
    setAgents(agentRes.data || []);
    setAllUsers(userRes.data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (!userProfile?.tenant_id) return;
    const loadAgentSessions = async () => {
      setLoadingScenarios(true);

      const { data: agentsData } = await supabase
        .from('ai_agents')
        .select('id, name, name_tr')
        .eq('tenant_id', userProfile!.tenant_id)
        .eq('status', 'active')
        .order('name');

      if (agentsData && agentsData.length > 0) {
        const agentIds = agentsData.map(a => a.id);

        const { data: sessions } = await supabase
          .from('roleplay_sessions')
          .select('agent_id')
          .eq('tenant_id', userProfile!.tenant_id)
          .in('agent_id', agentIds)
          .eq('status', 'completed')
          .not('transcript', 'is', null);

        const countMap: Record<string, number> = {};
        (sessions || []).forEach((s: any) => {
          countMap[s.agent_id] = (countMap[s.agent_id] || 0) + 1;
        });

        const grouped: AgentWithSessions[] = agentsData
          .filter(a => (countMap[a.id] || 0) > 0)
          .map(a => ({
            agent_id: a.id,
            agent_name: a.name,
            agent_name_tr: a.name_tr || null,
            session_count: countMap[a.id] || 0,
          }));

        setAgentSessions(grouped);
      } else {
        setAgentSessions([]);
      }
      setLoadingScenarios(false);
    };
    loadAgentSessions();
  }, [userProfile?.tenant_id]);

  const addQuestion = (type: 'multiple_choice' | 'true_false' | 'open_ended') => {
    const newQ: QuizQuestion = {
      question_text: '',
      question_type: type,
      options: type === 'multiple_choice'
        ? [{ text: '', isCorrect: true }, { text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }]
        : type === 'true_false'
          ? [{ text: tr ? 'Dogru' : 'True', isCorrect: true }, { text: tr ? 'Yanlis' : 'False', isCorrect: false }]
          : [],
      correct_answer: '',
      explanation: '',
      points: 10,
      sort_order: questions.length,
    };
    setQuestions(prev => [...prev, newQ]);
    setExpandedQ(questions.length);
  };

  const updateQuestion = (idx: number, updates: Partial<QuizQuestion>) => {
    setQuestions(prev => prev.map((q, i) => i === idx ? { ...q, ...updates } : q));
  };

  const removeQuestion = (idx: number) => {
    setQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const updateOption = (qIdx: number, oIdx: number, text: string) => {
    setQuestions(prev => prev.map((q, i) => {
      if (i !== qIdx) return q;
      const opts = [...q.options];
      opts[oIdx] = { ...opts[oIdx], text };
      return { ...q, options: opts };
    }));
  };

  const setCorrectOption = (qIdx: number, oIdx: number) => {
    setQuestions(prev => prev.map((q, i) => {
      if (i !== qIdx) return q;
      const opts = q.options.map((o, j) => ({ ...o, isCorrect: j === oIdx }));
      return { ...q, options: opts };
    }));
  };

  const addOption = (qIdx: number) => {
    setQuestions(prev => prev.map((q, i) => {
      if (i !== qIdx) return q;
      return { ...q, options: [...q.options, { text: '', isCorrect: false }] };
    }));
  };

  const removeOption = (qIdx: number, oIdx: number) => {
    setQuestions(prev => prev.map((q, i) => {
      if (i !== qIdx) return q;
      return { ...q, options: q.options.filter((_, j) => j !== oIdx) };
    }));
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= questions.length) return;
    setQuestions(prev => {
      const arr = [...prev];
      [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
      return arr;
    });
    setExpandedQ(newIdx);
  };

  const saveAll = async () => {
    if (!quizId) return;
    setSaving(true);

    const existingIds = questions.filter(q => q.id).map(q => q.id!);
    const { data: currentQuestions } = await supabase.from('quiz_questions').select('id').eq('quiz_id', quizId);
    const toDelete = (currentQuestions || []).filter(cq => !existingIds.includes(cq.id)).map(cq => cq.id);

    if (toDelete.length > 0) {
      await supabase.from('quiz_questions').delete().in('id', toDelete);
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const payload = {
        quiz_id: quizId,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options,
        correct_answer: q.correct_answer || '',
        explanation: q.explanation || '',
        points: q.points,
        sort_order: i,
      };

      if (q.id) {
        await supabase.from('quiz_questions').update(payload).eq('id', q.id);
      } else {
        const { data } = await supabase.from('quiz_questions').insert(payload).select('id').maybeSingle();
        if (data) questions[i] = { ...q, id: data.id };
      }
    }

    await supabase.from('quizzes').update({ question_count: questions.length, updated_at: new Date().toISOString() }).eq('id', quizId);

    setSaving(false);
    loadData();
  };

  const generateWithAI = async () => {
    if (!aiAgentId || !userProfile?.tenant_id) return;
    setAiGenerating(true);

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-quiz`;
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`,
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          tenantId: userProfile.tenant_id,
          agentId: aiAgentId,
          assignmentId: null,
          userId: aiUserId === 'all' ? null : aiUserId,
          questionCount: aiQuestionCount,
          language: language,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.error || 'AI generation failed');
        setAiGenerating(false);
        return;
      }

      const data = await res.json();
      if (data.questions && Array.isArray(data.questions)) {
        const newQuestions: QuizQuestion[] = data.questions.map((q: any, idx: number) => ({
          question_text: q.question_text || q.question || '',
          question_type: q.question_type || 'multiple_choice',
          options: q.options || [],
          correct_answer: q.correct_answer || '',
          explanation: q.explanation || '',
          points: q.points || 10,
          sort_order: questions.length + idx,
        }));
        setQuestions(prev => [...prev, ...newQuestions]);
      }
      setShowAiModal(false);
    } catch {
      alert(tr ? 'AI ile soru olusturma basarisiz' : 'AI generation failed');
    }
    setAiGenerating(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="p-6 text-center text-slate-400">
        <AlertCircle className="w-10 h-10 mx-auto mb-2 opacity-40" />
        <p>{tr ? 'Quiz bulunamadi' : 'Quiz not found'}</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => window.history.back()}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
          <ArrowLeft className="w-4 h-4 text-slate-600" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-slate-900 truncate">{quiz.title}</h1>
          <p className="text-xs text-slate-500">{tr ? 'Soru Duzenleyici' : 'Question Editor'} - {questions.length} {tr ? 'soru' : 'questions'}</p>
        </div>
        <button onClick={() => setShowAiModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-teal-500 text-white rounded-lg text-sm font-medium hover:from-sky-600 hover:to-teal-600 transition-all">
          <Sparkles className="w-4 h-4" />
          {tr ? 'AI ile Olustur' : 'AI Generate'}
        </button>
        <button onClick={saveAll} disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {tr ? 'Kaydet' : 'Save'}
        </button>
      </div>

      <div className="space-y-3 mb-6">
        {questions.map((q, idx) => (
          <div key={idx} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <button
              onClick={() => setExpandedQ(expandedQ === idx ? null : idx)}
              className="w-full px-5 py-3.5 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors"
            >
              <GripVertical className="w-4 h-4 text-slate-300 flex-shrink-0" />
              <span className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                {idx + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 truncate">
                  {q.question_text || (tr ? '(Soru girilmedi)' : '(No question text)')}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                    {q.question_type === 'multiple_choice' ? (tr ? 'Coktan Secmeli' : 'Multiple Choice')
                      : q.question_type === 'true_false' ? (tr ? 'Dogru/Yanlis' : 'True/False')
                      : (tr ? 'Acik Uclu' : 'Open Ended')}
                  </span>
                  <span className="text-[10px] text-slate-400">{q.points} {tr ? 'puan' : 'pts'}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={e => { e.stopPropagation(); moveQuestion(idx, -1); }}
                  className="p-1 hover:bg-slate-200 rounded" disabled={idx === 0}>
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                </button>
                <button onClick={e => { e.stopPropagation(); moveQuestion(idx, 1); }}
                  className="p-1 hover:bg-slate-200 rounded" disabled={idx === questions.length - 1}>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                <button onClick={e => { e.stopPropagation(); removeQuestion(idx); }}
                  className="p-1 hover:bg-red-100 rounded">
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                </button>
              </div>
            </button>

            {expandedQ === idx && (
              <div className="px-5 pb-5 pt-2 space-y-4 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{tr ? 'Soru Metni' : 'Question Text'}</label>
                  <textarea value={q.question_text} onChange={e => updateQuestion(idx, { question_text: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 resize-none" />
                </div>

                {(q.question_type === 'multiple_choice' || q.question_type === 'true_false') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-2">{tr ? 'Secenekler' : 'Options'}</label>
                    <div className="space-y-2">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-2">
                          <button onClick={() => setCorrectOption(idx, oIdx)}
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                              opt.isCorrect ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 hover:border-emerald-400'
                            }`}>
                            {opt.isCorrect && <CheckCircle className="w-3 h-3 text-white" />}
                          </button>
                          <input type="text" value={opt.text}
                            onChange={e => updateOption(idx, oIdx, e.target.value)}
                            placeholder={`${tr ? 'Secenek' : 'Option'} ${oIdx + 1}`}
                            className={`flex-1 px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 ${
                              opt.isCorrect ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200'
                            }`} />
                          {q.question_type === 'multiple_choice' && q.options.length > 2 && (
                            <button onClick={() => removeOption(idx, oIdx)}
                              className="p-1.5 hover:bg-red-100 rounded">
                              <XCircle className="w-3.5 h-3.5 text-red-400" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {q.question_type === 'multiple_choice' && (
                      <button onClick={() => addOption(idx)}
                        className="mt-2 text-xs text-sky-600 hover:text-sky-700 font-medium flex items-center gap-1">
                        <Plus className="w-3 h-3" /> {tr ? 'Secenek Ekle' : 'Add Option'}
                      </button>
                    )}
                  </div>
                )}

                {q.question_type === 'open_ended' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">{tr ? 'Dogru Cevap (Referans)' : 'Correct Answer (Reference)'}</label>
                    <textarea value={q.correct_answer} onChange={e => updateQuestion(idx, { correct_answer: e.target.value })}
                      rows={2}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 resize-none" />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{tr ? 'Aciklama (Opsiyonel)' : 'Explanation (Optional)'}</label>
                  <textarea value={q.explanation} onChange={e => updateQuestion(idx, { explanation: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 resize-none"
                    placeholder={tr ? 'Dogru cevabin aciklamasi' : 'Explanation of the correct answer'} />
                </div>

                <div className="w-32">
                  <label className="block text-xs font-medium text-slate-600 mb-1">{tr ? 'Puan' : 'Points'}</label>
                  <input type="number" value={q.points} onChange={e => updateQuestion(idx, { points: parseInt(e.target.value) || 0 })}
                    min={1}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500" />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={() => addQuestion('multiple_choice')}
          className="flex items-center gap-2 px-4 py-2.5 border-2 border-dashed border-slate-300 hover:border-sky-400 hover:bg-sky-50 rounded-xl text-sm font-medium text-slate-600 hover:text-sky-700 transition-all">
          <Plus className="w-4 h-4" /> {tr ? 'Coktan Secmeli' : 'Multiple Choice'}
        </button>
        <button onClick={() => addQuestion('true_false')}
          className="flex items-center gap-2 px-4 py-2.5 border-2 border-dashed border-slate-300 hover:border-sky-400 hover:bg-sky-50 rounded-xl text-sm font-medium text-slate-600 hover:text-sky-700 transition-all">
          <Plus className="w-4 h-4" /> {tr ? 'Dogru/Yanlis' : 'True/False'}
        </button>
        <button onClick={() => addQuestion('open_ended')}
          className="flex items-center gap-2 px-4 py-2.5 border-2 border-dashed border-slate-300 hover:border-sky-400 hover:bg-sky-50 rounded-xl text-sm font-medium text-slate-600 hover:text-sky-700 transition-all">
          <Plus className="w-4 h-4" /> {tr ? 'Acik Uclu' : 'Open Ended'}
        </button>
      </div>

      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !aiGenerating && setShowAiModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-sky-600" />
                {tr ? 'AI ile Quiz Olustur' : 'Generate Quiz with AI'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {tr ? 'Senaryo transkriptlerinden otomatik sorular olusturun' : 'Auto-generate questions from scenario transcripts'}
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {tr ? 'Senaryo' : 'Scenario'} *
                </label>
                <div className="relative">
                  <Bot className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <select value={aiAgentId} onChange={e => { setAiAgentId(e.target.value); setAiUserId('all'); }}
                    disabled={loadingScenarios}
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm appearance-none bg-white focus:ring-2 focus:ring-sky-500 disabled:opacity-50">
                    <option value="">{loadingScenarios ? (tr ? 'Yukleniyor...' : 'Loading...') : (tr ? 'Senaryo secin' : 'Select scenario')}</option>
                    {agentSessions.map(a => (
                      <option key={a.agent_id} value={a.agent_id}>
                        {tr && a.agent_name_tr ? a.agent_name_tr : a.agent_name} ({a.session_count} {tr ? 'gorusme' : 'sessions'})
                      </option>
                    ))}
                  </select>
                </div>
                {agentSessions.length === 0 && !loadingScenarios && (
                  <p className="text-[10px] text-amber-500 mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {tr ? 'Tamamlanmis gorusmesi olan senaryo bulunamadi' : 'No scenarios with completed sessions found'}
                  </p>
                )}
                {aiAgentId && (() => {
                  const ag = agentSessions.find(a => a.agent_id === aiAgentId);
                  if (!ag) return null;
                  return (
                    <div className="mt-2 flex items-center gap-2 text-[11px] bg-sky-50 border border-sky-100 rounded-lg px-3 py-2">
                      <Bot className="w-3.5 h-3.5 text-sky-500 flex-shrink-0" />
                      <span className="text-sky-700">
                        {ag.session_count} {tr ? 'gorusmenin tum transkriptleri birlestirilecek' : 'session transcripts will be combined'}
                      </span>
                    </div>
                  );
                })()}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {tr ? 'Kullanici (Opsiyonel)' : 'User (Optional)'}
                </label>
                <div className="relative">
                  <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <select value={aiUserId} onChange={e => setAiUserId(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm appearance-none bg-white focus:ring-2 focus:ring-sky-500">
                    <option value="all">{tr ? 'Tum Kullanicilar' : 'All Users'}</option>
                    {allUsers.map(u => (
                      <option key={u.id} value={u.id}>{u.full_name || u.email}</option>
                    ))}
                  </select>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {tr ? 'Secilirse sadece bu kullanicinin gorusmeleri kullanilir' : 'If selected, only this user\'s conversations are used'}
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {tr ? 'Soru Sayisi' : 'Number of Questions'}
                </label>
                <input type="number" value={aiQuestionCount} onChange={e => setAiQuestionCount(parseInt(e.target.value) || 5)}
                  min={3} max={30}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500" />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex items-center justify-end gap-3">
              <button onClick={() => setShowAiModal(false)} disabled={aiGenerating}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 transition-colors">
                {tr ? 'Iptal' : 'Cancel'}
              </button>
              <button onClick={generateWithAI} disabled={!aiAgentId || aiGenerating}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-teal-500 hover:from-sky-600 hover:to-teal-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-all">
                {aiGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {aiGenerating ? (tr ? 'Olusturuluyor...' : 'Generating...') : (tr ? 'Sorulari Olustur' : 'Generate Questions')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
