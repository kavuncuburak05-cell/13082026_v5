import { useState, useEffect } from 'react';
import { Users, MessageSquare, Send, User, Clock, CheckCircle2, AlertCircle, Loader2, Filter, UserPlus } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface TeamMember {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

interface ReviewComment {
  id: string;
  session_id: string;
  session_title: string;
  user_id: string;
  user_email: string;
  comment: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export default function TeamCollab() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState('');
  const [newComment, setNewComment] = useState('');
  const [assignTo, setAssignTo] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('tenant_id')
        .eq('id', session.user.id)
        .maybeSingle();

      if (!profile?.tenant_id) return;

      const [membersRes, sessionsRes, commentsRes] = await Promise.all([
        supabase.from('user_profiles').select('id, email, full_name, role').eq('tenant_id', profile.tenant_id),
        supabase.from('normalization_sessions').select('id, title, created_at, status').order('created_at', { ascending: false }).limit(50),
        supabase.from('normalization_review_comments').select('*').order('created_at', { ascending: false }).limit(100),
      ]);

      setMembers(membersRes.data || []);
      setSessions(sessionsRes.data || []);
      setComments(commentsRes.data || []);
    } catch {} finally {
      setLoading(false);
    }
  };

  const addComment = async () => {
    if (!newComment.trim() || !selectedSession) return;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data, error } = await supabase.from('normalization_review_comments').insert({
        session_id: selectedSession,
        user_id: session.user.id,
        user_email: session.user.email,
        comment: newComment,
        status: 'pending',
        assigned_to: assignTo || null,
      }).select().maybeSingle();

      if (!error && data) {
        setComments(prev => [data, ...prev]);
        setNewComment('');
      }
    } catch {}
  };

  const updateCommentStatus = async (commentId: string, status: 'approved' | 'rejected') => {
    const { error } = await supabase
      .from('normalization_review_comments')
      .update({ status })
      .eq('id', commentId);

    if (!error) {
      setComments(prev => prev.map(c => c.id === commentId ? { ...c, status } : c));
    }
  };

  const filteredComments = filter === 'all' ? comments : comments.filter(c => c.status === filter);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Takim Isbirligi</h1>
        <p className="text-slate-500 text-sm mt-1">Analiz sonuclarini takim uyelerine atayin, yorum yapin, kalite kontrolu saglayin</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Team Members */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-500" />
            Takim Uyeleri ({members.length})
          </h3>
          <div className="space-y-2">
            {members.map(m => (
              <div key={m.id} className="flex items-center gap-3 px-3.5 py-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="w-8 h-8 rounded-full bg-sky-100 flex items-center justify-center">
                  <User className="w-4 h-4 text-sky-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 truncate">{m.full_name || m.email}</p>
                  <p className="text-[10px] text-slate-400 capitalize">{m.role}</p>
                </div>
              </div>
            ))}
            {members.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">Takim uyesi bulunamadi</p>
            )}
          </div>
        </div>

        {/* Add Review / Comment */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-500" />
              Yorum / Atama Ekle
            </h3>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <select
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
                className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              >
                <option value="">Oturum sec...</option>
                {sessions.map(s => (
                  <option key={s.id} value={s.id}>{s.title || `Oturum ${new Date(s.created_at).toLocaleDateString('tr-TR')}`}</option>
                ))}
              </select>
              <select
                value={assignTo}
                onChange={(e) => setAssignTo(e.target.value)}
                className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              >
                <option value="">Atama (opsiyonel)</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>{m.full_name || m.email}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Yorum yazin..."
                className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                onKeyDown={(e) => e.key === 'Enter' && addComment()}
              />
              <button
                onClick={addComment}
                disabled={!newComment.trim() || !selectedSession}
                className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-sm font-medium transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  filter === f ? 'bg-sky-100 text-sky-700' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {f === 'all' ? 'Tumu' : f === 'pending' ? 'Bekleyen' : f === 'approved' ? 'Onaylanan' : 'Reddedilen'}
              </button>
            ))}
          </div>

          {/* Comments List */}
          <div className="space-y-3">
            {filteredComments.map(c => (
              <div key={c.id} className={`bg-white border rounded-2xl p-5 shadow-sm ${
                c.status === 'approved' ? 'border-emerald-200' :
                c.status === 'rejected' ? 'border-red-200' : 'border-slate-200'
              }`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center">
                      <User className="w-3 h-3 text-slate-500" />
                    </div>
                    <span className="text-xs font-medium text-slate-700">{c.user_email}</span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(c.created_at).toLocaleDateString('tr-TR')}
                    </span>
                  </div>
                  <div className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    c.status === 'approved' ? 'bg-emerald-50 text-emerald-600' :
                    c.status === 'rejected' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
                  }`}>
                    {c.status === 'approved' ? 'Onaylandi' : c.status === 'rejected' ? 'Reddedildi' : 'Bekliyor'}
                  </div>
                </div>
                <p className="text-sm text-slate-700 mb-3">{c.comment}</p>
                {c.session_title && (
                  <p className="text-[10px] text-slate-400 mb-2">Oturum: {c.session_title}</p>
                )}
                {c.status === 'pending' && (
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => updateCommentStatus(c.id, 'approved')}
                      className="flex items-center gap-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-medium transition-colors"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Onayla
                    </button>
                    <button
                      onClick={() => updateCommentStatus(c.id, 'rejected')}
                      className="flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-medium transition-colors"
                    >
                      <AlertCircle className="w-3 h-3" />
                      Reddet
                    </button>
                  </div>
                )}
              </div>
            ))}
            {filteredComments.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
                <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-500">Henuz yorum yok</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
