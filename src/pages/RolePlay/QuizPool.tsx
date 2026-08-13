import { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  HelpCircle, Loader2, Clock, CheckCircle, XCircle, Search,
  Bot, ExternalLink, ClipboardList, Play, Trophy, Sparkles, BarChart3,
  ArrowRight, ArrowLeft, X, Timer, RotateCcw, Award
} from 'lucide-react';
import { Confetti } from '../../components/Confetti';

interface PoolQuiz {
  id: string;
  title: string;
  description: string;
  agent_id: string | null;
  external_url: string | null;
  is_ai_generated: boolean;
  passing_score: number;
  time_limit_minutes: number | null;
  question_count: number;
  created_at: string;
}

interface Agent {
  id: string;
  name: string;
  name_tr?: string | null;
}

interface UserAttemptSummary {
  quiz_id: string;
  best_percentage: number;
  passed: boolean;
  attempt_count: number;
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

export default function QuizPool() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const { user, userProfile } = useAuth();

  const [quizzes, setQuizzes] = useState<PoolQuiz[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [attempts, setAttempts] = useState<UserAttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterAgent, setFilterAgent] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'not_started' | 'passed' | 'failed'>('all');

  const [activeQuiz, setActiveQuiz] = useState<PoolQuiz | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ score: number; maxScore: number; percentage: number; passed: boolean } | null>(null);
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    if (user?.id && userProfile?.tenant_id) {
      loadData();
    } else {
      setLoading(false);
    }
  }, [user?.id, userProfile?.tenant_id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [quizRes, agentRes, attemptRes] = await Promise.all([
        supabase
          .from('quizzes')
          .select('id, title, description, agent_id, external_url, is_ai_generated, passing_score, time_limit_minutes, question_count, created_at')
          .eq('tenant_id', userProfile!.tenant_id)
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('ai_agents')
          .select('id, name, name_tr')
          .eq('tenant_id', userProfile!.tenant_id),
        supabase
          .from('quiz_attempts')
          .select('quiz_id, percentage, passed')
          .eq('user_id', user!.id)
          .eq('tenant_id', userProfile!.tenant_id),
      ]);

      setQuizzes(quizRes.data || []);
      setAgents(agentRes.data || []);

      const attemptMap: Record<string, UserAttemptSummary> = {};
      (attemptRes.data || []).forEach((a: any) => {
        if (!attemptMap[a.quiz_id]) {
          attemptMap[a.quiz_id] = { quiz_id: a.quiz_id, best_percentage: a.percentage, passed: a.passed, attempt_count: 1 };
        } else {
          attemptMap[a.quiz_id].attempt_count++;
          if (a.percentage > attemptMap[a.quiz_id].best_percentage) {
            attemptMap[a.quiz_id].best_percentage = a.percentage;
          }
          if (a.passed) attemptMap[a.quiz_id].passed = true;
        }
      });
      setAttempts(Object.values(attemptMap));
    } catch {
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  };

  const getAgentName = (id: string | null) => {
    if (!id) return '';
    const a = agents.find(ag => ag.id === id);
    return a ? (tr && a.name_tr ? a.name_tr : a.name) : '';
  };

  const getAttemptInfo = (quizId: string) => {
    return attempts.find(a => a.quiz_id === quizId) || null;
  };

  const filtered = quizzes.filter(q => {
    if (search) {
      const term = search.toLowerCase();
      if (!q.title.toLowerCase().includes(term) && !q.description.toLowerCase().includes(term)) return false;
    }
    if (filterAgent !== 'all' && q.agent_id !== filterAgent) return false;
    if (filterStatus !== 'all') {
      const info = getAttemptInfo(q.id);
      if (filterStatus === 'not_started' && info) return false;
      if (filterStatus === 'passed' && (!info || !info.passed)) return false;
      if (filterStatus === 'failed' && (!info || info.passed)) return false;
    }
    return true;
  });

  const stats = {
    total: quizzes.length,
    completed: attempts.filter(a => a.passed).length,
    inProgress: attempts.filter(a => !a.passed).length,
    notStarted: quizzes.length - attempts.length,
  };

  const handleStartQuiz = async (quiz: PoolQuiz) => {
    if (quiz.external_url) {
      window.open(quiz.external_url, '_blank', 'noopener,noreferrer');
      return;
    }
    setQuizLoading(true);
    const { data: qs } = await supabase
      .from('quiz_questions')
      .select('*')
      .eq('quiz_id', quiz.id)
      .order('sort_order');

    if (!qs || qs.length === 0) {
      alert(tr ? 'Bu quizde soru bulunmuyor' : 'This quiz has no questions');
      setQuizLoading(false);
      return;
    }

    setActiveQuiz(quiz);
    setQuestions(qs);
    setCurrentQIdx(0);
    setAnswers({});
    setSubmitted(false);
    setResult(null);
    setStartedAt(new Date());
    setTimeLeft(quiz.time_limit_minutes ? quiz.time_limit_minutes * 60 : null);
    setQuizLoading(false);
  };

  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || submitted) return;
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null || prev <= 1) {
          submitQuiz();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft, submitted]);

  const submitQuiz = useCallback(async () => {
    if (submitted || !activeQuiz || !user || !userProfile) return;
    setSubmitted(true);

    let score = 0;
    let maxScore = 0;
    const answerDetails = questions.map(q => {
      maxScore += q.points;
      const userAnswer = answers[q.id] || '';
      let isCorrect = false;
      if (q.question_type === 'multiple_choice' || q.question_type === 'true_false') {
        const correctOpt = q.options.find(o => o.isCorrect);
        isCorrect = correctOpt?.text === userAnswer;
      }
      if (isCorrect) score += q.points;
      return { questionId: q.id, answer: userAnswer, isCorrect, points: isCorrect ? q.points : 0 };
    });

    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const passed = percentage >= activeQuiz.passing_score;
    const timeSpent = startedAt ? Math.round((Date.now() - startedAt.getTime()) / 1000) : null;

    setResult({ score, maxScore, percentage, passed });
    if (passed) setShowCelebration(true);

    await supabase.from('quiz_attempts').insert({
      quiz_id: activeQuiz.id,
      user_id: user.id,
      tenant_id: userProfile.tenant_id,
      answers: answerDetails,
      score,
      max_score: maxScore,
      percentage,
      passed,
      started_at: startedAt?.toISOString(),
      completed_at: new Date().toISOString(),
      time_spent_seconds: timeSpent,
    });
  }, [submitted, activeQuiz, user, userProfile, questions, answers, startedAt]);

  const closeQuiz = () => {
    setActiveQuiz(null);
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);
    setResult(null);
    setTimeLeft(null);
    setShowCelebration(false);
    loadData();
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  if (activeQuiz) {
    const q = questions[currentQIdx];
    const answeredCount = Object.keys(answers).length;
    const progress = Math.round((answeredCount / questions.length) * 100);

    if (result) {
      return (
        <div className="max-w-2xl mx-auto">
          {showCelebration && <Confetti />}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
            <div className={`p-8 text-center ${result.passed ? 'bg-gradient-to-br from-emerald-50 to-teal-50' : 'bg-gradient-to-br from-amber-50 to-orange-50'}`}>
              <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${
                result.passed ? 'bg-emerald-100' : 'bg-amber-100'
              }`}>
                {result.passed ? (
                  <Trophy className="w-10 h-10 text-emerald-600" />
                ) : (
                  <RotateCcw className="w-10 h-10 text-amber-600" />
                )}
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">
                {result.passed
                  ? (tr ? 'Tebrikler!' : 'Congratulations!')
                  : (tr ? 'Tekrar Deneyin' : 'Try Again')}
              </h2>
              <p className="text-sm text-slate-500 mb-6">{activeQuiz.title}</p>

              <div className="flex items-center justify-center gap-8 mb-6">
                <div className="text-center">
                  <p className="text-4xl font-bold text-slate-900">{result.percentage}%</p>
                  <p className="text-xs text-slate-500 mt-1">{tr ? 'Basari' : 'Score'}</p>
                </div>
                <div className="w-px h-12 bg-slate-200" />
                <div className="text-center">
                  <p className="text-4xl font-bold text-slate-900">{result.score}/{result.maxScore}</p>
                  <p className="text-xs text-slate-500 mt-1">{tr ? 'Puan' : 'Points'}</p>
                </div>
              </div>

              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold ${
                result.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}>
                {result.passed ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {result.passed
                  ? (tr ? `Gecme puani: ${activeQuiz.passing_score}% - Basarili` : `Pass score: ${activeQuiz.passing_score}% - Passed`)
                  : (tr ? `Gecme puani: ${activeQuiz.passing_score}% - Basarisiz` : `Pass score: ${activeQuiz.passing_score}% - Failed`)}
              </div>
            </div>

            <div className="p-6 space-y-3 max-h-[400px] overflow-y-auto">
              <h3 className="text-sm font-bold text-slate-700 mb-2">{tr ? 'Soru Detaylari' : 'Question Details'}</h3>
              {questions.map((question, idx) => {
                const userAns = answers[question.id] || '';
                const correctOpt = question.options.find(o => o.isCorrect);
                const isCorrect = correctOpt?.text === userAns;
                return (
                  <div key={question.id} className={`p-3 rounded-xl border ${isCorrect ? 'border-emerald-200 bg-emerald-50/50' : 'border-red-200 bg-red-50/50'}`}>
                    <div className="flex items-start gap-2">
                      <span className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-slate-800 mb-1">{question.question_text}</p>
                        {!isCorrect && (
                          <div className="space-y-0.5">
                            {userAns && (
                              <p className="text-[10px] text-red-600">
                                <span className="font-semibold">{tr ? 'Cevabiniz:' : 'Your answer:'}</span> {userAns}
                              </p>
                            )}
                            <p className="text-[10px] text-emerald-700">
                              <span className="font-semibold">{tr ? 'Dogru cevap:' : 'Correct:'}</span> {correctOpt?.text}
                            </p>
                          </div>
                        )}
                        {question.explanation && !isCorrect && (
                          <p className="text-[10px] text-slate-500 mt-1 italic">{question.explanation}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-5 border-t border-slate-100 flex gap-3">
              <button
                onClick={closeQuiz}
                className="flex-1 py-2.5 px-4 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                {tr ? 'Havuza Don' : 'Back to Pool'}
              </button>
              {!result.passed && (
                <button
                  onClick={() => handleStartQuiz(activeQuiz)}
                  className="flex-1 py-2.5 px-4 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white rounded-xl text-sm font-semibold shadow-md transition-all flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  {tr ? 'Tekrar Dene' : 'Try Again'}
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-sky-50 to-cyan-50">
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-bold text-slate-900 truncate">{activeQuiz.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tr ? 'Soru' : 'Question'} {currentQIdx + 1}/{questions.length}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {timeLeft !== null && (
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold ${
                    timeLeft < 60 ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-slate-100 text-slate-700'
                  }`}>
                    <Timer className="w-4 h-4" />
                    {formatTime(timeLeft)}
                  </div>
                )}
                <button onClick={closeQuiz} className="p-2 hover:bg-white rounded-lg transition-colors">
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
            </div>
            <div className="mt-3 h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-cyan-500 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="p-6">
            <div className="mb-6">
              <p className="text-base font-semibold text-slate-900 leading-relaxed">{q.question_text}</p>
              {q.question_type === 'true_false' && (
                <p className="text-[10px] text-slate-400 mt-1">{tr ? 'Dogru veya yanlis secin' : 'Select true or false'}</p>
              )}
            </div>

            <div className="space-y-2.5">
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === opt.text;
                const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
                return (
                  <button
                    key={idx}
                    onClick={() => setAnswers(p => ({ ...p, [q.id]: opt.text }))}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-center gap-3 group ${
                      selected
                        ? 'border-sky-500 bg-sky-50 shadow-md'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold transition-all ${
                      selected
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'
                    }`}>
                      {letters[idx]}
                    </span>
                    <span className={`text-sm ${selected ? 'text-sky-900 font-medium' : 'text-slate-700'}`}>
                      {opt.text}
                    </span>
                    {selected && (
                      <CheckCircle className="w-5 h-5 text-sky-500 ml-auto flex-shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={() => setCurrentQIdx(p => Math.max(0, p - 1))}
              disabled={currentQIdx === 0}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-4 h-4" />
              {tr ? 'Onceki' : 'Previous'}
            </button>

            <div className="flex items-center gap-1">
              {questions.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentQIdx(i)}
                  className={`w-7 h-7 rounded-lg text-[10px] font-bold transition-all ${
                    i === currentQIdx
                      ? 'bg-sky-500 text-white shadow-md'
                      : answers[questions[i].id]
                        ? 'bg-sky-100 text-sky-700'
                        : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            {currentQIdx < questions.length - 1 ? (
              <button
                onClick={() => setCurrentQIdx(p => Math.min(questions.length - 1, p + 1))}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-xl transition-colors"
              >
                {tr ? 'Sonraki' : 'Next'}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={submitQuiz}
                disabled={answeredCount < questions.length}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white rounded-xl text-sm font-semibold shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Award className="w-4 h-4" />
                {tr ? 'Tamamla' : 'Submit'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <div className="w-9 h-9 bg-gradient-to-br from-sky-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-md">
            <HelpCircle className="w-5 h-5 text-white" />
          </div>
          {tr ? 'Quiz Havuzu' : 'Quiz Pool'}
        </h1>
        <p className="text-sm text-slate-500 mt-1.5">
          {tr ? 'Tum aktif quizleri goruntuleyin ve hemen baslayin' : 'View all active quizzes and start right away'}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{tr ? 'Toplam Quiz' : 'Total Quizzes'}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</p>
            </div>
            <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-slate-500" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider">{tr ? 'Basarili' : 'Passed'}</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{stats.completed}</p>
            </div>
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <Trophy className="w-5 h-5 text-emerald-500" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold text-amber-600 uppercase tracking-wider">{tr ? 'Devam Eden' : 'In Progress'}</p>
              <p className="text-2xl font-bold text-amber-700 mt-1">{stats.inProgress}</p>
            </div>
            <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-amber-500" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold text-sky-600 uppercase tracking-wider">{tr ? 'Baslanmamis' : 'Not Started'}</p>
              <p className="text-2xl font-bold text-sky-700 mt-1">{stats.notStarted}</p>
            </div>
            <div className="w-10 h-10 bg-sky-50 rounded-xl flex items-center justify-center">
              <HelpCircle className="w-5 h-5 text-sky-500" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={tr ? 'Quiz ara...' : 'Search quizzes...'}
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
            />
          </div>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as any)}
            className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-sky-500 outline-none"
          >
            <option value="all">{tr ? 'Tum Durumlar' : 'All Status'}</option>
            <option value="not_started">{tr ? 'Baslanmamis' : 'Not Started'}</option>
            <option value="passed">{tr ? 'Basarili' : 'Passed'}</option>
            <option value="failed">{tr ? 'Tekrar Dene' : 'Try Again'}</option>
          </select>
          {agents.length > 0 && (
            <select
              value={filterAgent}
              onChange={e => setFilterAgent(e.target.value)}
              className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-sky-500 outline-none"
            >
              <option value="all">{tr ? 'Tum Senaryolar' : 'All Scenarios'}</option>
              {agents.map(a => (
                <option key={a.id} value={a.id}>{tr && a.name_tr ? a.name_tr : a.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading || quizLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-7 h-7 text-sky-600 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <HelpCircle className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-700 mb-2">
            {tr ? 'Quiz bulunamadi' : 'No quizzes found'}
          </h3>
          <p className="text-sm text-slate-400">
            {search || filterAgent !== 'all' || filterStatus !== 'all'
              ? (tr ? 'Filtre kriterlerinizi degistirmeyi deneyin' : 'Try changing your filter criteria')
              : (tr ? 'Henuz aktif quiz bulunmuyor' : 'No active quizzes available yet')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(quiz => {
            const attemptInfo = getAttemptInfo(quiz.id);
            const agentName = getAgentName(quiz.agent_id);
            const isExternal = !!quiz.external_url;

            let statusColor = 'border-slate-200';
            let statusBg = 'bg-slate-50';
            let statusText = tr ? 'Baslanmamis' : 'Not Started';
            let StatusIcon = HelpCircle;

            if (attemptInfo?.passed) {
              statusColor = 'border-emerald-200';
              statusBg = 'bg-emerald-50';
              statusText = tr ? 'Basarili' : 'Passed';
              StatusIcon = CheckCircle;
            } else if (attemptInfo) {
              statusColor = 'border-amber-200';
              statusBg = 'bg-amber-50';
              statusText = tr ? 'Tekrar Dene' : 'Try Again';
              StatusIcon = XCircle;
            }

            return (
              <div
                key={quiz.id}
                className={`bg-white rounded-2xl border-2 ${statusColor} overflow-hidden hover:shadow-lg transition-all group`}
              >
                <div className={`px-4 py-2 ${statusBg} flex items-center justify-between`}>
                  <div className="flex items-center gap-1.5">
                    <StatusIcon className={`w-3.5 h-3.5 ${
                      attemptInfo?.passed ? 'text-emerald-600' : attemptInfo ? 'text-amber-600' : 'text-slate-400'
                    }`} />
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${
                      attemptInfo?.passed ? 'text-emerald-700' : attemptInfo ? 'text-amber-700' : 'text-slate-500'
                    }`}>
                      {statusText}
                    </span>
                  </div>
                  {attemptInfo && (
                    <span className={`text-xs font-bold ${attemptInfo.passed ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {attemptInfo.best_percentage}%
                    </span>
                  )}
                </div>

                <div className="p-5">
                  <h3 className="text-base font-bold text-slate-900 leading-tight mb-1.5 line-clamp-2">
                    {quiz.title}
                  </h3>
                  {quiz.description && (
                    <p className="text-xs text-slate-500 line-clamp-2 mb-3 leading-relaxed">{quiz.description}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {isExternal && (
                      <span className="flex items-center gap-1 text-[10px] bg-cyan-100 text-cyan-700 px-2 py-0.5 rounded-full font-semibold">
                        <ExternalLink className="w-2.5 h-2.5" /> {tr ? 'Harici' : 'External'}
                      </span>
                    )}
                    {quiz.is_ai_generated && (
                      <span className="flex items-center gap-1 text-[10px] bg-gradient-to-r from-sky-100 to-teal-100 text-teal-700 px-2 py-0.5 rounded-full font-semibold">
                        <Sparkles className="w-2.5 h-2.5" /> AI
                      </span>
                    )}
                    {agentName && (
                      <span className="flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                        <Bot className="w-2.5 h-2.5" /> {agentName}
                      </span>
                    )}
                    {!isExternal && quiz.question_count > 0 && (
                      <span className="flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                        <ClipboardList className="w-2.5 h-2.5" /> {quiz.question_count} {tr ? 'soru' : 'Q'}
                      </span>
                    )}
                    {quiz.time_limit_minutes && (
                      <span className="flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                        <Clock className="w-2.5 h-2.5" /> {quiz.time_limit_minutes} dk
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="text-[10px] text-slate-400">
                      {tr ? 'Gecme puani' : 'Pass score'}: {quiz.passing_score}%
                      {attemptInfo && (
                        <span className="ml-2">
                          {attemptInfo.attempt_count} {tr ? 'deneme' : 'attempts'}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleStartQuiz(quiz)}
                    className={`mt-4 w-full py-2.5 px-4 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                      attemptInfo?.passed
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                        : isExternal
                          ? 'bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-700 hover:to-sky-700 text-white shadow-md hover:shadow-lg'
                          : 'bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white shadow-md hover:shadow-lg'
                    }`}
                  >
                    {attemptInfo?.passed ? (
                      <>
                        <Trophy className="w-4 h-4" />
                        {tr ? 'Tekrar Coz' : 'Retake'}
                      </>
                    ) : isExternal ? (
                      <>
                        <ExternalLink className="w-4 h-4" />
                        {tr ? 'Quizi Ac' : 'Open Quiz'}
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        {attemptInfo ? (tr ? 'Tekrar Dene' : 'Try Again') : (tr ? 'Quizi Baslat' : 'Start Quiz')}
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
