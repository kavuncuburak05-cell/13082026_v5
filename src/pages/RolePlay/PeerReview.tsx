import { useState, useEffect, useMemo, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import RolePlayAudioPlayer from '../../components/RolePlayAudioPlayer';
import {
  Users, Star, MessageSquare, Loader2, Send, X, Eye, ThumbsUp,
  ThumbsDown, ChevronDown, Bot, Clock, User, TrendingUp, Mic,
  Play, Pause, SkipForward, SkipBack, FastForward, RotateCcw,
  Volume2, VolumeX
} from 'lucide-react';

interface Session {
  id: string;
  user_id: string;
  agent_id: string;
  assignment_id: string;
  status: string;
  duration_seconds: number;
  completed_at: string | null;
  transcript: { role: string; text: string }[] | null;
  audio_url: string | null;
  vapi_call_id: string | null;
}

interface PeerReview {
  id: string;
  session_id: string;
  reviewer_id: string;
  session_owner_id: string;
  rating: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  is_anonymous: boolean;
  created_at: string;
}

interface Assignment {
  id: string;
  title: string;
  agent_id: string;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
}

interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
}

export default function PeerReview() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [sessions, setSessions] = useState<Session[]>([]);
  const [reviews, setReviews] = useState<PeerReview[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'review' | 'received' | 'given'>('review');

  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 0, feedback: '', strengths: '', improvements: '', is_anonymous: false });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const [sessRes, revRes, asgRes, agRes, usrRes] = await Promise.all([
        supabase.from('roleplay_sessions').select('id, user_id, agent_id, assignment_id, status, duration_seconds, completed_at, transcript, audio_url, vapi_call_id')
          .eq('tenant_id', userProfile.tenant_id).eq('status', 'completed').order('completed_at', { ascending: false }),
        supabase.from('roleplay_peer_reviews').select('*').eq('tenant_id', userProfile.tenant_id).order('created_at', { ascending: false }),
        supabase.from('roleplay_assignments').select('id, title, agent_id').eq('tenant_id', userProfile.tenant_id),
        supabase.from('ai_agents').select('id, name, name_tr').eq('tenant_id', userProfile.tenant_id),
        supabase.from('user_profiles').select('id, email, full_name').eq('tenant_id', userProfile.tenant_id),
      ]);
      setSessions(sessRes.data || []);
      setReviews(revRes.data || []);
      setAssignments(asgRes.data || []);
      setAgents(agRes.data || []);
      setAllUsers(usrRes.data || []);
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const getUserName = (id: string) => { const u = allUsers.find(x => x.id === id); return u?.full_name || u?.email || '-'; };
  const getAgentName = (id: string) => { const a = agents.find(x => x.id === id); return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-'); };
  const getAssignmentTitle = (id: string) => assignments.find(a => a.id === id)?.title || '-';
  const formatDuration = (s: number) => { const m = Math.floor(s / 60); const sec = s % 60; return `${m}:${sec.toString().padStart(2, '0')}`; };

  const reviewableSessions = useMemo(() => {
    const myReviewedIds = new Set(reviews.filter(r => r.reviewer_id === user?.id).map(r => r.session_id));
    return sessions.filter(s => s.user_id !== user?.id && !myReviewedIds.has(s.id));
  }, [sessions, reviews, user?.id]);

  const receivedReviews = useMemo(() => reviews.filter(r => r.session_owner_id === user?.id), [reviews, user?.id]);
  const givenReviews = useMemo(() => reviews.filter(r => r.reviewer_id === user?.id), [reviews, user?.id]);

  const avgRating = useMemo(() => {
    if (receivedReviews.length === 0) return 0;
    return Math.round((receivedReviews.reduce((sum, r) => sum + r.rating, 0) / receivedReviews.length) * 10) / 10;
  }, [receivedReviews]);

  const handleSubmitReview = async () => {
    if (!selectedSession || reviewForm.rating === 0 || !userProfile?.tenant_id) return;
    setSaving(true);
    try {
      await supabase.from('roleplay_peer_reviews').insert({
        tenant_id: userProfile.tenant_id,
        session_id: selectedSession.id,
        reviewer_id: user?.id,
        session_owner_id: selectedSession.user_id,
        rating: reviewForm.rating,
        feedback: reviewForm.feedback,
        strengths: reviewForm.strengths.split('\n').filter(Boolean),
        improvements: reviewForm.improvements.split('\n').filter(Boolean),
        is_anonymous: reviewForm.is_anonymous,
      });
      setShowReviewModal(false);
      setReviewForm({ rating: 0, feedback: '', strengths: '', improvements: '', is_anonymous: false });
      setSelectedSession(null);
      fetchData();
    } catch { /* silent */ } finally { setSaving(false); }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="w-10 h-10 animate-spin text-sky-500 mb-4" />
        <p className="text-slate-500 text-sm">{tr ? 'Yukleniyor...' : 'Loading...'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Akran Degerlendirmesi' : 'Peer Review'}</h1>
        <p className="text-slate-500 mt-1">{tr ? 'Takim arkadaslarinizin gorusmelerini dinleyin ve geri bildirim verin' : 'Listen to your teammates sessions and provide feedback'}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center"><Star className="w-5 h-5 text-sky-600" /></div>
            <div><p className="text-lg font-bold text-slate-900">{avgRating || '-'}</p><p className="text-[10px] text-slate-500 uppercase">{tr ? 'Ort. Puan' : 'Avg Rating'}</p></div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center"><MessageSquare className="w-5 h-5 text-emerald-600" /></div>
            <div><p className="text-lg font-bold text-slate-900">{receivedReviews.length}</p><p className="text-[10px] text-slate-500 uppercase">{tr ? 'Alinan' : 'Received'}</p></div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center"><Send className="w-5 h-5 text-amber-600" /></div>
            <div><p className="text-lg font-bold text-slate-900">{givenReviews.length}</p><p className="text-[10px] text-slate-500 uppercase">{tr ? 'Verilen' : 'Given'}</p></div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-rose-100 rounded-xl flex items-center justify-center"><Eye className="w-5 h-5 text-rose-600" /></div>
            <div><p className="text-lg font-bold text-slate-900">{reviewableSessions.length}</p><p className="text-[10px] text-slate-500 uppercase">{tr ? 'Bekleyen' : 'Available'}</p></div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-slate-200 pb-0.5">
        {[
          { key: 'review' as const, label: tr ? 'Degerlendirme Yap' : 'Review Sessions', count: reviewableSessions.length },
          { key: 'received' as const, label: tr ? 'Alinan Degerlendirmeler' : 'Received Reviews', count: receivedReviews.length },
          { key: 'given' as const, label: tr ? 'Verilen Degerlendirmeler' : 'Given Reviews', count: givenReviews.length },
        ].map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-[2.5px] transition-colors ${
              activeTab === tab.key ? 'text-sky-600 border-sky-600' : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}>
            {tab.label}
            <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Review Sessions Tab */}
      {activeTab === 'review' && (
        <div className="space-y-3">
          {reviewableSessions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-700 mb-1">{tr ? 'Degerlendirme bekleyen oturum yok' : 'No sessions to review'}</h3>
            </div>
          ) : reviewableSessions.slice(0, 20).map(session => {
            const assignment = assignments.find(a => a.id === session.assignment_id);
            return (
              <div key={session.id} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition-all flex items-center gap-4">
                <div className="w-10 h-10 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Mic className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{assignment?.title || (tr ? 'Oturum' : 'Session')}</p>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-0.5">
                    <span className="flex items-center gap-1"><User className="w-3 h-3" />{getUserName(session.user_id)}</span>
                    <span className="flex items-center gap-1"><Bot className="w-3 h-3" />{getAgentName(session.agent_id)}</span>
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{formatDuration(session.duration_seconds)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => { setSelectedSession(session); setShowTranscriptModal(true); }}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-medium transition-colors">
                    <Eye className="w-3.5 h-3.5" /> {tr ? 'Oku' : 'Read'}
                  </button>
                  <button onClick={() => { setSelectedSession(session); setShowReviewModal(true); }}
                    className="flex items-center gap-1.5 px-3 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-xs font-medium transition-colors">
                    <Star className="w-3.5 h-3.5" /> {tr ? 'Degerlendir' : 'Review'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Received Reviews Tab */}
      {activeTab === 'received' && (
        <div className="space-y-3">
          {receivedReviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
              <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-700 mb-1">{tr ? 'Henuz degerlendirme alinamaadi' : 'No reviews received yet'}</h3>
            </div>
          ) : receivedReviews.map(review => (
            <ReviewCard key={review.id} review={review} tr={tr} getUserName={getUserName} getAgentName={getAgentName} sessions={sessions} assignments={assignments} type="received" />
          ))}
        </div>
      )}

      {/* Given Reviews Tab */}
      {activeTab === 'given' && (
        <div className="space-y-3">
          {givenReviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
              <Send className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-700 mb-1">{tr ? 'Henuz degerlendirme yapilmadi' : 'No reviews given yet'}</h3>
            </div>
          ) : givenReviews.map(review => (
            <ReviewCard key={review.id} review={review} tr={tr} getUserName={getUserName} getAgentName={getAgentName} sessions={sessions} assignments={assignments} type="given" />
          ))}
        </div>
      )}

      {/* Transcript Playback Modal */}
      {showTranscriptModal && selectedSession && (
        <TranscriptPlaybackModal
          session={selectedSession}
          tr={tr}
          getUserName={getUserName}
          getAgentName={getAgentName}
          getAssignmentTitle={getAssignmentTitle}
          onClose={() => { setShowTranscriptModal(false); setSelectedSession(null); }}
        />
      )}

      {/* Review Modal */}
      {showReviewModal && selectedSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{tr ? 'Degerlendirme Yap' : 'Submit Review'}</h3>
                <p className="text-xs text-slate-400">{getUserName(selectedSession.user_id)} - {getAgentName(selectedSession.agent_id)}</p>
              </div>
              <button onClick={() => { setShowReviewModal(false); setSelectedSession(null); setReviewForm({ rating: 0, feedback: '', strengths: '', improvements: '', is_anonymous: false }); }}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 block">{tr ? 'Puan' : 'Rating'}</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button key={n} onClick={() => setReviewForm({ ...reviewForm, rating: n })}
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${reviewForm.rating >= n ? 'bg-amber-400 text-white scale-110' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}>
                      <Star className="w-5 h-5" fill={reviewForm.rating >= n ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">{tr ? 'Genel Yorum' : 'Feedback'}</label>
                <textarea value={reviewForm.feedback} onChange={e => setReviewForm({ ...reviewForm, feedback: e.target.value })}
                  rows={3} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:ring-2 focus:ring-sky-500 outline-none"
                  placeholder={tr ? 'Genel degerlendirmenizi yazin...' : 'Write your overall assessment...'} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block flex items-center gap-1"><ThumbsUp className="w-3 h-3 text-emerald-500" />{tr ? 'Guclu Yonler' : 'Strengths'}</label>
                <textarea value={reviewForm.strengths} onChange={e => setReviewForm({ ...reviewForm, strengths: e.target.value })}
                  rows={2} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:ring-2 focus:ring-sky-500 outline-none"
                  placeholder={tr ? 'Her satira bir madde yazin...' : 'One item per line...'} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 block flex items-center gap-1"><TrendingUp className="w-3 h-3 text-amber-500" />{tr ? 'Gelisim Alanlari' : 'Improvements'}</label>
                <textarea value={reviewForm.improvements} onChange={e => setReviewForm({ ...reviewForm, improvements: e.target.value })}
                  rows={2} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:ring-2 focus:ring-sky-500 outline-none"
                  placeholder={tr ? 'Her satira bir madde yazin...' : 'One item per line...'} />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={reviewForm.is_anonymous} onChange={e => setReviewForm({ ...reviewForm, is_anonymous: e.target.checked })}
                  className="rounded border-slate-300 text-sky-500 focus:ring-sky-500" />
                <span className="text-sm text-slate-700">{tr ? 'Anonim olarak gonder' : 'Submit anonymously'}</span>
              </label>
              <button onClick={handleSubmitReview} disabled={reviewForm.rating === 0 || saving}
                className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl font-semibold disabled:opacity-50 hover:shadow-md transition-all">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {tr ? 'Degerlendirmeyi Gonder' : 'Submit Review'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TranscriptPlaybackModal({ session, tr, getUserName, getAgentName, getAssignmentTitle, onClose }: {
  session: Session; tr: boolean;
  getUserName: (id: string) => string; getAgentName: (id: string) => string;
  getAssignmentTitle: (id: string) => string; onClose: () => void;
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const transcript = session.transcript || [];

  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  useEffect(() => {
    if (isPlaying && currentIndex < transcript.length - 1) {
      timerRef.current = setTimeout(() => setCurrentIndex(prev => prev + 1), 2000 / playbackSpeed);
    } else if (currentIndex >= transcript.length - 1) { setIsPlaying(false); }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [isPlaying, currentIndex, playbackSpeed, transcript.length]);

  useEffect(() => {
    if (scrollRef.current?.children[currentIndex]) {
      scrollRef.current.children[currentIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [currentIndex]);

  const formatDuration = (s: number) => { const m = Math.floor(s / 60); const sec = s % 60; return `${m}:${sec.toString().padStart(2, '0')}`; };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h3 className="text-base font-bold text-slate-900">{getAssignmentTitle(session.assignment_id)}</h3>
            <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-500">
              <span className="flex items-center gap-1"><User className="w-3 h-3" />{getUserName(session.user_id)}</span>
              <span className="flex items-center gap-1"><Bot className="w-3 h-3" />{getAgentName(session.agent_id)}</span>
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{formatDuration(session.duration_seconds)}</span>
              <span>{transcript.length} {tr ? 'mesaj' : 'msgs'}</span>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        {/* Playback controls */}
        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/50">
          <div className="w-full bg-slate-200 rounded-full h-1.5 mb-3">
            <div className="bg-sky-500 h-1.5 rounded-full transition-all duration-300" style={{ width: `${transcript.length ? ((currentIndex + 1) / transcript.length) * 100 : 0}%` }} />
          </div>
          <div className="flex items-center justify-center gap-3">
            <button onClick={() => { setCurrentIndex(0); setIsPlaying(false); }} className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors">
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button onClick={() => { setCurrentIndex(Math.max(0, currentIndex - 1)); setIsPlaying(false); }} className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors">
              <SkipBack className="w-3.5 h-3.5 text-slate-600" />
            </button>
            <button onClick={() => setIsPlaying(!isPlaying)} className="w-10 h-10 bg-sky-500 hover:bg-sky-600 rounded-full flex items-center justify-center transition-colors shadow-md">
              {isPlaying ? <Pause className="w-4 h-4 text-white" /> : <Play className="w-4 h-4 text-white ml-0.5" />}
            </button>
            <button onClick={() => { if (transcript.length) setCurrentIndex(Math.min(transcript.length - 1, currentIndex + 1)); setIsPlaying(false); }} className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors">
              <SkipForward className="w-3.5 h-3.5 text-slate-600" />
            </button>
            <button onClick={() => setPlaybackSpeed(playbackSpeed === 1 ? 2 : playbackSpeed === 2 ? 3 : 1)}
              className="flex items-center gap-1 px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded-lg text-xs font-bold text-slate-600 transition-colors">
              <FastForward className="w-3 h-3" />{playbackSpeed}x
            </button>
            <span className="text-xs text-slate-400 ml-2">{currentIndex + 1} / {transcript.length}</span>
          </div>
        </div>

        {/* Audio player */}
        {(session.audio_url || session.vapi_call_id) && (
          <div className="px-6 py-2.5 border-b border-slate-100">
            <RolePlayAudioPlayer sessionId={session.id} language={language} compact />
          </div>
        )}
        {!session.audio_url && !session.vapi_call_id && (
          <div className="px-6 py-2 border-b border-slate-100 flex items-center gap-2">
            <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[10px] text-slate-400">{tr ? 'Ses kaydi mevcut degil' : 'No audio recording'}</span>
          </div>
        )}

        {/* Transcript */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4">
          {transcript.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-10">{tr ? 'Transkript bulunamadi' : 'No transcript available'}</p>
          ) : transcript.map((entry, i) => {
            const isVisible = i <= currentIndex;
            const isCurrent = i === currentIndex;
            return (
              <div key={i} className={`transition-all duration-300 ${isVisible ? 'opacity-100' : 'opacity-20'} ${isCurrent ? 'scale-[1.01]' : ''}`}>
                <div className={`flex gap-3 ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {entry.role !== 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                  )}
                  <div className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                    entry.role === 'user'
                      ? `bg-sky-600 text-white rounded-br-md ${isCurrent ? 'ring-2 ring-sky-300' : ''}`
                      : `bg-slate-100 text-slate-800 rounded-bl-md ${isCurrent ? 'ring-2 ring-slate-300' : ''}`
                  }`}>
                    <p className="text-sm leading-relaxed">{entry.text}</p>
                    <p className="text-[10px] mt-1 opacity-60">#{i + 1}</p>
                  </div>
                  {entry.role === 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center flex-shrink-0">
                      <User className="w-4 h-4 text-white" />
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

function ReviewCard({ review, tr, getUserName, getAgentName, sessions, assignments, type }: {
  review: PeerReview; tr: boolean; getUserName: (id: string) => string; getAgentName: (id: string) => string;
  sessions: Session[]; assignments: Assignment[]; type: 'received' | 'given';
}) {
  const session = sessions.find(s => s.id === review.session_id);
  const assignment = session ? assignments.find(a => a.id === session.assignment_id) : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-sm transition-all">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
            <MessageSquare className="w-5 h-5 text-sky-600" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{assignment?.title || (tr ? 'Oturum' : 'Session')}</p>
            <p className="text-[11px] text-slate-400">
              {type === 'received'
                ? (review.is_anonymous ? (tr ? 'Anonim' : 'Anonymous') : getUserName(review.reviewer_id))
                : getUserName(review.session_owner_id)
              } - {new Date(review.created_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US', { month: 'short', day: 'numeric' })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map(n => (
            <Star key={n} className={`w-4 h-4 ${review.rating >= n ? 'text-amber-400' : 'text-slate-200'}`} fill={review.rating >= n ? 'currentColor' : 'none'} />
          ))}
        </div>
      </div>
      {review.feedback && <p className="text-sm text-slate-600 mb-3">{review.feedback}</p>}
      <div className="flex flex-wrap gap-4">
        {review.strengths.length > 0 && (
          <div className="flex-1 min-w-[200px]">
            <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1.5 flex items-center gap-1"><ThumbsUp className="w-3 h-3" />{tr ? 'Guclu Yonler' : 'Strengths'}</p>
            <div className="space-y-1">{review.strengths.map((s, i) => <p key={i} className="text-xs text-slate-600 flex items-start gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1 flex-shrink-0" />{s}</p>)}</div>
          </div>
        )}
        {review.improvements.length > 0 && (
          <div className="flex-1 min-w-[200px]">
            <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mb-1.5 flex items-center gap-1"><TrendingUp className="w-3 h-3" />{tr ? 'Gelisim' : 'Improvements'}</p>
            <div className="space-y-1">{review.improvements.map((s, i) => <p key={i} className="text-xs text-slate-600 flex items-start gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1 flex-shrink-0" />{s}</p>)}</div>
          </div>
        )}
      </div>
    </div>
  );
}
