import { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  HelpCircle, Loader2, Clock, CheckCircle, XCircle, AlertCircle,
  Play, ArrowRight, ArrowLeft, Trophy, Award, Timer, RotateCcw,
  Eye, X, BarChart3
} from 'lucide-react';
import { Confetti } from '../../components/Confetti';

interface QuizAssignment {
  id: string;
  quiz_id: string;
  start_date: string;
  due_date: string | null;
  status: string;
  quiz: {
    id: string;
    title: string;
    description: string;
    passing_score: number;
    time_limit_minutes: number | null;
    question_count: number;
  };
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

interface QuizAttempt {
  id: string;
  quiz_id: string;
  assignment_id: string;
  score: number;
  max_score: number;
  percentage: number;
  passed: boolean;
  completed_at: string;
  started_at: string;
  time_spent_seconds: number | null;
  answers: { questionId: string; answer: string; isCorrect: boolean; points: number }[];
  quiz: { title: string; description: string; passing_score: number } | null;
}

export default function MyQuizzes() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const { user, userProfile } = useAuth();

  const [assignments, setAssignments] = useState<QuizAssignment[]>([]);
  const [pastAttempts, setPastAttempts] = useState<QuizAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeQuiz, setActiveQuiz] = useState<QuizAssignment | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ score: number; maxScore: number; percentage: number; passed: boolean } | null>(null);
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [tab, setTab] = useState<'available' | 'completed'>('available');
  const [viewingAttempt, setViewingAttempt] = useState<QuizAttempt | null>(null);
  const [viewingQuestions, setViewingQuestions] = useState<QuizQuestion[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    if (user?.id && userProfile?.tenant_id) loadData();
  }, [user?.id, userProfile?.tenant_id]);

  const loadData = async () => {
    setLoading(true);
    const [assignRes, attemptRes] = await Promise.all([
      supabase
        .from('quiz_assignments')
        .select('id, quiz_id, start_date, due_date, status, quiz:quizzes(id, title, description, passing_score, time_limit_minutes, question_count)')
        .eq('assigned_to', user!.id)
        .in('status', ['available', 'pending', 'in_progress'])
        .order('created_at', { ascending: false }),
      supabase
        .from('quiz_attempts')
        .select('*, quiz:quizzes(title, description, passing_score)')
        .eq('user_id', user!.id)
        .order('completed_at', { ascending: false }),
    ]);

    const validAssignments = (assignRes.data || []).filter((a: any) => a.quiz).map((a: any) => ({
      ...a,
      quiz: Array.isArray(a.quiz) ? a.quiz[0] : a.quiz,
    }));
    setAssignments(validAssignments);
    setPastAttempts((attemptRes.data || []).map((a: any) => ({
      ...a,
      quiz: Array.isArray(a.quiz) ? a.quiz[0] : a.quiz,
    })));
    setLoading(false);
  };

  const startQuiz = async (assignment: QuizAssignment) => {
    const { data: qs } = await supabase
      .from('quiz_questions')
      .select('*')
      .eq('quiz_id', assignment.quiz_id)
      .order('sort_order');

    if (!qs || qs.length === 0) {
      alert(tr ? 'Bu quizde soru bulunmuyor' : 'This quiz has no questions');
      return;
    }

    setActiveQuiz(assignment);
    setQuestions(qs);
    setCurrentQIdx(0);
    setAnswers({});
    setSubmitted(false);
    setResult(null);
    setStartedAt(new Date());
    if (assignment.quiz.time_limit_minutes) {
      setTimeLeft(assignment.quiz.time_limit_minutes * 60);
    } else {
      setTimeLeft(null);
    }

    await supabase.from('quiz_assignments').update({ status: 'in_progress' }).eq('id', assignment.id);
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
      } else {
        isCorrect = false;
      }

      if (isCorrect) score += q.points;

      return {
        questionId: q.id,
        answer: userAnswer,
        isCorrect,
        points: isCorrect ? q.points : 0,
      };
    });

    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const passed = percentage >= activeQuiz.quiz.passing_score;
    const timeSpent = startedAt ? Math.round((Date.now() - startedAt.getTime()) / 1000) : null;

    setResult({ score, maxScore, percentage, passed });
    if (passed) setShowCelebration(true);

    await supabase.from('quiz_attempts').insert({
      assignment_id: activeQuiz.id,
      quiz_id: activeQuiz.quiz_id,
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

    await supabase.from('quiz_assignments').update({ status: 'completed' }).eq('id', activeQuiz.id);
  }, [submitted, activeQuiz, user, userProfile, questions, answers, startedAt]);

  const viewAttemptDetail = async (attempt: QuizAttempt) => {
    setLoadingDetail(true);
    setViewingAttempt(attempt);
    const { data: qs } = await supabase
      .from('quiz_questions')
      .select('*')
      .eq('quiz_id', attempt.quiz_id)
      .order('sort_order');
    setViewingQuestions(qs || []);
    setLoadingDetail(false);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
      </div>
    );
  }

  if (activeQuiz && !submitted) {
    const q = questions[currentQIdx];
    return (
      <div className="p-4 md:p-6 max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{activeQuiz.quiz.title}</h2>
            <p className="text-xs text-slate-500">
              {tr ? 'Soru' : 'Question'} {currentQIdx + 1} / {questions.length}
            </p>
          </div>
          {timeLeft !== null && (
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold ${
              timeLeft < 60 ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-slate-100 text-slate-700'
            }`}>
              <Timer className="w-4 h-4" />
              {formatTime(timeLeft)}
            </div>
          )}
        </div>

        <div className="w-full bg-slate-100 rounded-full h-1.5 mb-6">
          <div className="bg-sky-500 h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${((currentQIdx + 1) / questions.length) * 100}%` }} />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6">
          <div className="flex items-start gap-3 mb-6">
            <span className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-sm font-bold flex-shrink-0">
              {currentQIdx + 1}
            </span>
            <div>
              <p className="text-base font-medium text-slate-900 leading-relaxed">{q.question_text}</p>
              <span className="text-[10px] text-slate-400 mt-1">{q.points} {tr ? 'puan' : 'points'}</span>
            </div>
          </div>

          {(q.question_type === 'multiple_choice' || q.question_type === 'true_false') && (
            <div className="space-y-2">
              {q.options.map((opt, idx) => (
                <button key={idx}
                  onClick={() => setAnswers(prev => ({ ...prev, [q.id]: opt.text }))}
                  className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all ${
                    answers[q.id] === opt.text
                      ? 'border-sky-500 bg-sky-50 text-sky-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                      answers[q.id] === opt.text ? 'border-sky-500 bg-sky-500' : 'border-slate-300'
                    }`}>
                      {answers[q.id] === opt.text && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                    <span className="text-sm">{opt.text}</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {q.question_type === 'open_ended' && (
            <textarea
              value={answers[q.id] || ''}
              onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
              rows={4}
              placeholder={tr ? 'Cevaninizi yazin...' : 'Write your answer...'}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 resize-none"
            />
          )}
        </div>

        <div className="flex items-center justify-between">
          <button onClick={() => setCurrentQIdx(prev => prev - 1)}
            disabled={currentQIdx === 0}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-800 disabled:opacity-30 transition-colors">
            <ArrowLeft className="w-4 h-4" /> {tr ? 'Onceki' : 'Previous'}
          </button>

          {currentQIdx < questions.length - 1 ? (
            <button onClick={() => setCurrentQIdx(prev => prev + 1)}
              className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors">
              {tr ? 'Sonraki' : 'Next'} <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button onClick={submitQuiz}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors">
              <CheckCircle className="w-4 h-4" /> {tr ? 'Testi Bitir' : 'Submit Quiz'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 mt-6 justify-center">
          {questions.map((_, idx) => (
            <button key={idx} onClick={() => setCurrentQIdx(idx)}
              className={`w-8 h-8 rounded-full text-xs font-bold transition-all ${
                idx === currentQIdx
                  ? 'bg-sky-600 text-white'
                  : answers[questions[idx].id]
                    ? 'bg-sky-100 text-sky-700'
                    : 'bg-slate-100 text-slate-400'
              }`}>
              {idx + 1}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (submitted && result) {
    return (
      <div className="p-4 md:p-6 max-w-2xl mx-auto">
        {showCelebration && (
          <Confetti playSound intensity="high" onComplete={() => setShowCelebration(false)} duration={5000} />
        )}
        <div className={`rounded-2xl p-8 text-center ${result.passed
          ? 'bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200'
          : 'bg-gradient-to-br from-red-50 to-orange-50 border border-red-200'
        }`}>
          <div className={`w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center ${
            result.passed ? 'bg-emerald-100' : 'bg-red-100'
          }`}>
            {result.passed ? <Trophy className="w-10 h-10 text-emerald-600" /> : <XCircle className="w-10 h-10 text-red-500" />}
          </div>
          <h2 className="text-2xl font-bold mb-2" style={{ color: result.passed ? '#059669' : '#dc2626' }}>
            {result.passed ? (tr ? 'Tebrikler!' : 'Congratulations!') : (tr ? 'Basarisiz' : 'Not Passed')}
          </h2>
          <p className="text-sm text-slate-600 mb-6">
            {result.passed
              ? (tr ? 'Quizi basariyla tamamladiniz' : 'You passed the quiz successfully')
              : (tr ? 'Gecme puanina ulasamadiniz' : 'You did not reach the passing score')}
          </p>

          <div className="flex items-center justify-center gap-8 mb-6">
            <div>
              <div className="text-4xl font-bold" style={{ color: result.passed ? '#059669' : '#dc2626' }}>
                {result.percentage}%
              </div>
              <div className="text-xs text-slate-500 mt-1">{tr ? 'Basari Orani' : 'Score'}</div>
            </div>
            <div className="w-px h-12 bg-slate-200" />
            <div>
              <div className="text-2xl font-bold text-slate-800">{result.score}/{result.maxScore}</div>
              <div className="text-xs text-slate-500 mt-1">{tr ? 'Puan' : 'Points'}</div>
            </div>
          </div>

          <div className="space-y-3 text-left max-w-lg mx-auto mb-6">
            {questions.map((q, idx) => {
              const userAnswer = answers[q.id] || '';
              const correctOpt = q.options.find(o => o.isCorrect);
              const isCorrect = q.question_type === 'open_ended' ? false : correctOpt?.text === userAnswer;
              return (
                <div key={q.id} className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start gap-2 mb-2">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      isCorrect ? 'bg-emerald-100' : 'bg-red-100'
                    }`}>
                      {isCorrect ? <CheckCircle className="w-3 h-3 text-emerald-600" /> : <XCircle className="w-3 h-3 text-red-500" />}
                    </span>
                    <p className="text-sm text-slate-800 font-medium">{idx + 1}. {q.question_text}</p>
                  </div>
                  <div className="ml-7 text-xs space-y-1">
                    <p className={isCorrect ? 'text-emerald-600' : 'text-red-500'}>
                      {tr ? 'Cevabin' : 'Your answer'}: {userAnswer || (tr ? '(Bos)' : '(Empty)')}
                    </p>
                    {!isCorrect && correctOpt && (
                      <p className="text-emerald-600">{tr ? 'Dogru cevap' : 'Correct answer'}: {correctOpt.text}</p>
                    )}
                    {q.explanation && (
                      <p className="text-slate-500 italic mt-1">{q.explanation}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button onClick={() => { setActiveQuiz(null); setSubmitted(false); setResult(null); loadData(); }}
            className="flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors mx-auto">
            <ArrowLeft className="w-4 h-4" /> {tr ? 'Quizlerime Don' : 'Back to My Quizzes'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-6 h-6 text-sky-600" />
          {tr ? 'Quizlerim' : 'My Quizzes'}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {tr ? 'Size atanan quizleri gorun ve tamamlayin' : 'View and complete your assigned quizzes'}
        </p>
      </div>

      <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit mb-6">
        <button onClick={() => setTab('available')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === 'available' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}>
          {tr ? 'Bekleyen' : 'Available'} ({assignments.length})
        </button>
        <button onClick={() => setTab('completed')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === 'completed' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}>
          {tr ? 'Tamamlanan' : 'Completed'} ({pastAttempts.length})
        </button>
      </div>

      {tab === 'available' && (
        assignments.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm">{tr ? 'Bekleyen quiziniz yok' : 'No pending quizzes'}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {assignments.map(a => (
              <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md transition-shadow">
                <h3 className="text-sm font-bold text-slate-900 mb-1">{a.quiz.title}</h3>
                {a.quiz.description && <p className="text-xs text-slate-500 mb-3 line-clamp-2">{a.quiz.description}</p>}
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
                    {a.quiz.question_count} {tr ? 'soru' : 'questions'}
                  </span>
                  {a.quiz.time_limit_minutes && (
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded-full flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {a.quiz.time_limit_minutes} dk
                    </span>
                  )}
                  <span className="text-[10px] bg-sky-100 text-sky-700 px-2 py-1 rounded-full">
                    {tr ? 'Gecme' : 'Pass'}: {a.quiz.passing_score}%
                  </span>
                </div>
                {a.due_date && (
                  <p className="text-[10px] text-slate-400 mb-3">
                    {tr ? 'Son tarih' : 'Due'}: {new Date(a.due_date).toLocaleDateString()}
                  </p>
                )}
                <button onClick={() => startQuiz(a)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors">
                  <Play className="w-4 h-4" /> {tr ? 'Quize Basla' : 'Start Quiz'}
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'completed' && (
        pastAttempts.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            <Award className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm">{tr ? 'Henuz tamamlanan quiz yok' : 'No completed quizzes yet'}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pastAttempts.map(a => (
              <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${
                    a.passed ? 'bg-emerald-100' : 'bg-red-100'
                  }`}>
                    {a.passed ? <Trophy className="w-6 h-6 text-emerald-600" /> : <XCircle className="w-6 h-6 text-red-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 truncate">
                      {a.quiz?.title || (tr ? 'Quiz' : 'Quiz')}
                    </h4>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-lg font-bold ${a.passed ? 'text-emerald-600' : 'text-red-500'}`}>
                        {a.percentage}%
                      </span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        a.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                      }`}>
                        {a.passed ? (tr ? 'Basarili' : 'Passed') : (tr ? 'Basarisiz' : 'Failed')}
                      </span>
                      <span className="text-xs text-slate-400">{a.score}/{a.max_score} {tr ? 'puan' : 'pts'}</span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 space-y-1">
                    <p className="text-xs text-slate-500">{a.completed_at ? new Date(a.completed_at).toLocaleDateString() : '-'}</p>
                    {a.time_spent_seconds != null && (
                      <p className="text-[10px] text-slate-400 flex items-center gap-1 justify-end">
                        <Clock className="w-3 h-3" />
                        {Math.floor(a.time_spent_seconds / 60)} dk {a.time_spent_seconds % 60} sn
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => viewAttemptDetail(a)}
                    className="flex items-center gap-1.5 px-3 py-2 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-lg text-xs font-medium transition-colors flex-shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {tr ? 'Detay' : 'Details'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {viewingAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => { setViewingAttempt(null); setViewingQuestions([]); }}>
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white z-10 border-b border-slate-100">
              <div className={`p-6 rounded-t-2xl ${viewingAttempt.passed
                ? 'bg-gradient-to-r from-emerald-50 to-teal-50'
                : 'bg-gradient-to-r from-red-50 to-orange-50'
              }`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                      viewingAttempt.passed ? 'bg-emerald-100' : 'bg-red-100'
                    }`}>
                      {viewingAttempt.passed
                        ? <Trophy className="w-7 h-7 text-emerald-600" />
                        : <XCircle className="w-7 h-7 text-red-500" />}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {viewingAttempt.quiz?.title || 'Quiz'}
                      </h3>
                      <div className="flex items-center gap-3 mt-1">
                        <span className={`text-2xl font-bold ${viewingAttempt.passed ? 'text-emerald-600' : 'text-red-500'}`}>
                          {viewingAttempt.percentage}%
                        </span>
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                          viewingAttempt.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                        }`}>
                          {viewingAttempt.passed ? (tr ? 'Basarili' : 'Passed') : (tr ? 'Basarisiz' : 'Failed')}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button onClick={() => { setViewingAttempt(null); setViewingQuestions([]); }}
                    className="p-2 hover:bg-white/60 rounded-lg transition-colors">
                    <X className="w-5 h-5 text-slate-500" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                  <div className="bg-white/70 rounded-xl p-3 text-center">
                    <p className="text-xs text-slate-500">{tr ? 'Puan' : 'Score'}</p>
                    <p className="text-lg font-bold text-slate-900">{viewingAttempt.score}/{viewingAttempt.max_score}</p>
                  </div>
                  <div className="bg-white/70 rounded-xl p-3 text-center">
                    <p className="text-xs text-slate-500">{tr ? 'Dogru' : 'Correct'}</p>
                    <p className="text-lg font-bold text-emerald-600">
                      {viewingAttempt.answers.filter(a => a.isCorrect).length}/{viewingAttempt.answers.length}
                    </p>
                  </div>
                  <div className="bg-white/70 rounded-xl p-3 text-center">
                    <p className="text-xs text-slate-500">{tr ? 'Sure' : 'Duration'}</p>
                    <p className="text-lg font-bold text-slate-900">
                      {viewingAttempt.time_spent_seconds != null
                        ? `${Math.floor(viewingAttempt.time_spent_seconds / 60)}:${(viewingAttempt.time_spent_seconds % 60).toString().padStart(2, '0')}`
                        : '-'}
                    </p>
                  </div>
                  <div className="bg-white/70 rounded-xl p-3 text-center">
                    <p className="text-xs text-slate-500">{tr ? 'Tarih' : 'Date'}</p>
                    <p className="text-sm font-bold text-slate-900">
                      {viewingAttempt.completed_at ? new Date(viewingAttempt.completed_at).toLocaleDateString() : '-'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6">
              {loadingDetail ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
                </div>
              ) : (
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4" />
                    {tr ? 'Soru Detaylari' : 'Question Details'}
                  </h4>
                  {viewingQuestions.map((q, idx) => {
                    const attemptAnswer = viewingAttempt.answers.find(a => a.questionId === q.id);
                    const userAnswer = attemptAnswer?.answer || '';
                    const isCorrect = attemptAnswer?.isCorrect || false;
                    const earnedPoints = attemptAnswer?.points || 0;
                    const correctOpt = q.options.find(o => o.isCorrect);

                    return (
                      <div key={q.id} className={`rounded-xl border-2 p-4 transition-colors ${
                        isCorrect
                          ? 'border-emerald-200 bg-emerald-50/50'
                          : 'border-red-200 bg-red-50/50'
                      }`}>
                        <div className="flex items-start gap-3">
                          <span className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                            isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                          }`}>
                            {isCorrect ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium text-slate-900">{idx + 1}. {q.question_text}</p>
                              <span className={`text-xs font-bold flex-shrink-0 px-2 py-0.5 rounded-full ${
                                isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                              }`}>
                                {earnedPoints}/{q.points} {tr ? 'puan' : 'pts'}
                              </span>
                            </div>

                            {(q.question_type === 'multiple_choice' || q.question_type === 'true_false') && (
                              <div className="mt-3 space-y-1.5">
                                {q.options.map((opt, oi) => {
                                  const isUserChoice = opt.text === userAnswer;
                                  const isCorrectOpt = opt.isCorrect;
                                  let optClass = 'border-slate-200 bg-white text-slate-600';
                                  if (isUserChoice && isCorrectOpt) optClass = 'border-emerald-400 bg-emerald-50 text-emerald-800';
                                  else if (isUserChoice && !isCorrectOpt) optClass = 'border-red-400 bg-red-50 text-red-700';
                                  else if (!isUserChoice && isCorrectOpt) optClass = 'border-emerald-300 bg-emerald-50/50 text-emerald-700';

                                  return (
                                    <div key={oi} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs ${optClass}`}>
                                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                        isUserChoice ? (isCorrectOpt ? 'border-emerald-500 bg-emerald-500' : 'border-red-500 bg-red-500') : (isCorrectOpt ? 'border-emerald-400' : 'border-slate-300')
                                      }`}>
                                        {isUserChoice && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                      </div>
                                      <span>{opt.text}</span>
                                      {isUserChoice && isCorrectOpt && <CheckCircle className="w-3.5 h-3.5 text-emerald-500 ml-auto flex-shrink-0" />}
                                      {isUserChoice && !isCorrectOpt && <XCircle className="w-3.5 h-3.5 text-red-500 ml-auto flex-shrink-0" />}
                                      {!isUserChoice && isCorrectOpt && <CheckCircle className="w-3.5 h-3.5 text-emerald-400 ml-auto flex-shrink-0" />}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {q.question_type === 'open_ended' && (
                              <div className="mt-3 space-y-2">
                                <div className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
                                  <p className="text-[10px] text-slate-400 mb-0.5">{tr ? 'Senin cevabin' : 'Your answer'}</p>
                                  <p className="text-xs text-slate-700">{userAnswer || (tr ? '(Bos)' : '(Empty)')}</p>
                                </div>
                                {q.correct_answer && (
                                  <div className="px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50">
                                    <p className="text-[10px] text-emerald-500 mb-0.5">{tr ? 'Referans cevap' : 'Reference answer'}</p>
                                    <p className="text-xs text-emerald-700">{q.correct_answer}</p>
                                  </div>
                                )}
                              </div>
                            )}

                            {q.explanation && (
                              <div className="mt-2 px-3 py-2 rounded-lg bg-sky-50 border border-sky-100">
                                <p className="text-[10px] text-sky-500 mb-0.5">{tr ? 'Aciklama' : 'Explanation'}</p>
                                <p className="text-xs text-sky-700">{q.explanation}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
