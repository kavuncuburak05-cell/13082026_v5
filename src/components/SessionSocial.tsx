import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import {
  ThumbsUp, ThumbsDown, MessageCircle, Send, X, Loader2,
  ChevronDown, ChevronUp, Trash2
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchMaskingRules, applyMaskingRules } from '../utils/dataMasking';

interface Reaction {
  id: string;
  session_id: string;
  user_id: string;
  tenant_id: string;
  reaction_type: 'like' | 'dislike';
  user_name?: string;
}

interface Comment {
  id: string;
  session_id: string;
  user_id: string;
  tenant_id: string;
  content: string;
  created_at: string;
  user_name?: string;
}

interface SessionSocialProps {
  sessionId: string;
  agentId: string;
  userId: string;
  tenantId: string;
  tr: boolean;
  compact?: boolean;
}

export default function SessionSocial({
  sessionId, agentId, userId, tenantId, tr, compact = false,
}: SessionSocialProps) {
  const { userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [myReaction, setMyReaction] = useState<'like' | 'dislike' | null>(null);
  const [reacting, setReacting] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showLikers, setShowLikers] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [userMap, setUserMap] = useState<Record<string, string>>({});
  const commentInputRef = useRef<HTMLInputElement>(null);

  const likeCount = reactions.filter(r => r.reaction_type === 'like').length;
  const dislikeCount = reactions.filter(r => r.reaction_type === 'dislike').length;
  const likers = reactions
    .filter(r => r.reaction_type === 'like')
    .map(r => userMap[r.user_id] || r.user_id);

  useEffect(() => {
    loadData();
  }, [sessionId]);

  const loadData = async () => {
    const [reactionsRes, commentsRes] = await Promise.all([
      supabase
        .from('session_likes')
        .select('id, session_id, user_id, tenant_id, reaction_type')
        .eq('session_id', sessionId),
      supabase
        .from('session_comments')
        .select('id, session_id, user_id, tenant_id, content, created_at')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true }),
    ]);

    const allReactions = (reactionsRes.data || []) as Reaction[];
    const allComments = (commentsRes.data || []) as Comment[];

    setReactions(allReactions);
    setComments(allComments);

    const mine = allReactions.find(r => r.user_id === userId);
    setMyReaction(mine ? (mine.reaction_type as 'like' | 'dislike') : null);

    const userIds = new Set<string>();
    allReactions.forEach(r => userIds.add(r.user_id));
    allComments.forEach(c => userIds.add(c.user_id));

    if (userIds.size > 0) {
      const { data: profiles } = await supabase
        .from('user_profiles')
        .select('id, full_name, email')
        .in('id', Array.from(userIds));

      if (profiles) {
        const map: Record<string, string> = {};
        profiles.forEach(p => {
          map[p.id] = p.full_name || p.email || p.id;
        });
        setUserMap(map);
      }
    }
  };

  const handleReaction = async (type: 'like' | 'dislike') => {
    if (reacting) return;
    setReacting(true);

    try {
      if (myReaction === type) {
        await supabase
          .from('session_likes')
          .delete()
          .eq('session_id', sessionId)
          .eq('user_id', userId);
        setMyReaction(null);
        setReactions(prev => prev.filter(r => r.user_id !== userId));
      } else {
        if (myReaction) {
          await supabase
            .from('session_likes')
            .update({ reaction_type: type })
            .eq('session_id', sessionId)
            .eq('user_id', userId);
          setReactions(prev =>
            prev.map(r => r.user_id === userId ? { ...r, reaction_type: type } : r)
          );
        } else {
          const { data } = await supabase
            .from('session_likes')
            .insert({
              session_id: sessionId,
              user_id: userId,
              tenant_id: tenantId,
              agent_id: agentId,
              reaction_type: type,
            })
            .select()
            .single();

          if (data) {
            setReactions(prev => [...prev, data as Reaction]);
          }
        }
        setMyReaction(type);
      }
    } finally {
      setReacting(false);
    }
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim() || submitting) return;
    setSubmitting(true);

    try {
      const rules = await fetchMaskingRules(tenantId);
      const maskedContent = applyMaskingRules(newComment.trim(), rules);
      const { data } = await supabase
        .from('session_comments')
        .insert({
          session_id: sessionId,
          user_id: userId,
          tenant_id: tenantId,
          content: maskedContent,
        })
        .select()
        .single();

      if (data) {
        setComments(prev => [...prev, data as Comment]);
        setNewComment('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    await supabase.from('session_comments').delete().eq('id', commentId);
    setComments(prev => prev.filter(c => c.id !== commentId));
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(tr ? 'tr-TR' : 'en-US', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={() => handleReaction('like')}
          disabled={reacting}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
            myReaction === 'like'
              ? 'bg-sky-100 text-sky-700 hover:bg-sky-200'
              : 'bg-white/80 text-slate-400 hover:text-sky-600 hover:bg-sky-50 border border-slate-200'
          } disabled:opacity-50`}
        >
          <ThumbsUp className={`w-3.5 h-3.5 ${myReaction === 'like' ? 'fill-sky-600' : ''}`} />
          {likeCount}
        </button>
        <button
          onClick={() => handleReaction('dislike')}
          disabled={reacting}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
            myReaction === 'dislike'
              ? 'bg-red-100 text-red-700 hover:bg-red-200'
              : 'bg-white/80 text-slate-400 hover:text-red-500 hover:bg-red-50 border border-slate-200'
          } disabled:opacity-50`}
        >
          <ThumbsDown className={`w-3.5 h-3.5 ${myReaction === 'dislike' ? 'fill-red-600' : ''}`} />
          {dislikeCount}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => handleReaction('like')}
          disabled={reacting}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            myReaction === 'like'
              ? 'bg-sky-100 text-sky-700 hover:bg-sky-200 ring-1 ring-sky-300'
              : 'bg-white text-slate-500 hover:text-sky-600 hover:bg-sky-50 border border-slate-200'
          } disabled:opacity-50`}
        >
          <ThumbsUp className={`w-4 h-4 ${myReaction === 'like' ? 'fill-sky-600' : ''}`} />
          {tr ? 'Begen' : 'Like'}
          {likeCount > 0 && <span className="ml-0.5 bg-sky-200/60 text-sky-800 px-1.5 py-0.5 rounded-md text-[10px] font-bold">{likeCount}</span>}
        </button>

        <button
          onClick={() => handleReaction('dislike')}
          disabled={reacting}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            myReaction === 'dislike'
              ? 'bg-red-100 text-red-700 hover:bg-red-200 ring-1 ring-red-300'
              : 'bg-white text-slate-500 hover:text-red-500 hover:bg-red-50 border border-slate-200'
          } disabled:opacity-50`}
        >
          <ThumbsDown className={`w-4 h-4 ${myReaction === 'dislike' ? 'fill-red-600' : ''}`} />
          {tr ? 'Begenme' : 'Dislike'}
          {dislikeCount > 0 && <span className="ml-0.5 bg-red-200/60 text-red-800 px-1.5 py-0.5 rounded-md text-[10px] font-bold">{dislikeCount}</span>}
        </button>

        <button
          onClick={() => { setShowComments(!showComments); if (!showComments) setTimeout(() => commentInputRef.current?.focus(), 100); }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
            showComments
              ? 'bg-slate-100 text-slate-700 border-slate-300'
              : 'bg-white text-slate-500 hover:text-slate-700 hover:bg-slate-50 border-slate-200'
          }`}
        >
          <MessageCircle className="w-4 h-4" />
          {tr ? 'Yorum' : 'Comment'}
          {comments.length > 0 && <span className="ml-0.5 bg-slate-200/60 text-slate-700 px-1.5 py-0.5 rounded-md text-[10px] font-bold">{comments.length}</span>}
        </button>

        {likeCount > 0 && (
          <button
            onClick={() => setShowLikers(!showLikers)}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-sky-600 transition-colors ml-1"
          >
            <span className="truncate max-w-[200px]">
              {likers.slice(0, 2).join(', ')}
              {likers.length > 2 && ` +${likers.length - 2}`}
            </span>
            <span className="text-slate-400">{tr ? 'begendi' : 'liked this'}</span>
            {showLikers ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        )}
      </div>

      {showLikers && likers.length > 0 && (
        <div className="bg-sky-50 border border-sky-200 rounded-lg px-3 py-2 animate-in slide-in-from-top-1 duration-150">
          <div className="text-xs font-semibold text-sky-700 mb-1.5 flex items-center gap-1.5">
            <ThumbsUp className="w-3.5 h-3.5 fill-sky-600" />
            {tr ? `${likeCount} kisi begendi` : `${likeCount} people liked this`}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {likers.map((name, i) => (
              <span key={i} className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded-md text-xs text-slate-700 border border-sky-100">
                <div className="w-4 h-4 rounded-full bg-sky-200 flex items-center justify-center text-[9px] font-bold text-sky-700">
                  {name.charAt(0).toUpperCase()}
                </div>
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {showComments && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg overflow-hidden animate-in slide-in-from-top-1 duration-150">
          {comments.length > 0 && (
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
              {comments.map(comment => (
                <div key={comment.id} className="px-3 py-2.5 hover:bg-white/50 transition-colors group">
                  <div className="flex items-center justify-between mb-0.5">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-sky-100 flex items-center justify-center text-[10px] font-bold text-sky-700">
                        {(userMap[comment.user_id] || '?').charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        {userMap[comment.user_id] || comment.user_id}
                      </span>
                      <span className="text-[10px] text-slate-400">{formatTime(comment.created_at)}</span>
                    </div>
                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 p-0.5 transition-all"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 pl-7">{comment.content}</p>
                </div>
              ))}
            </div>
          )}

          {comments.length === 0 && (
            <div className="px-3 py-4 text-center">
              <MessageCircle className="w-5 h-5 text-slate-300 mx-auto mb-1" />
              <p className="text-xs text-slate-400">{tr ? 'Henuz yorum yok' : 'No comments yet'}</p>
            </div>
          )}

          <div className="border-t border-slate-200 px-3 py-2 flex items-center gap-2 bg-white">
            <div className="w-6 h-6 rounded-full bg-sky-100 flex items-center justify-center text-[10px] font-bold text-sky-700 flex-shrink-0">
              {(userMap[userId] || '?').charAt(0).toUpperCase()}
            </div>
            <input
              ref={commentInputRef}
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSubmitComment(); }}
              placeholder={tr ? 'Yorum yaz...' : 'Write a comment...'}
              className="flex-1 text-sm border-0 bg-slate-50 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-sky-500 outline-none placeholder:text-slate-400"
            />
            <button
              onClick={handleSubmitComment}
              disabled={!newComment.trim() || submitting}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
