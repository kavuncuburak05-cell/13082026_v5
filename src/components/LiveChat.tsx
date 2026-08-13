import { useState, useEffect, useRef, useCallback } from 'react';
import { MessageCircle, X, Send, Users, Circle, ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

interface ChatMessage {
  id: string;
  user_id: string;
  message: string;
  created_at: string;
  user_name?: string;
}

interface OnlineUser {
  id: string;
  name: string;
  presence_ref?: string;
}

export default function LiveChat() {
  const { user, userProfile } = useAuth();
  const { language } = useLanguage();
  const tr = language === 'tr';

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [showUsers, setShowUsers] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);

  const tenantId = userProfile?.tenant_id;

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  }, []);

  useEffect(() => {
    if (!tenantId || !user) return;

    loadMessages();
    loadTenantUsers();

    const channel = supabase
      .channel(`chat:${tenantId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'tenant_chat_messages',
        filter: `tenant_id=eq.${tenantId}`,
      }, (payload) => {
        const newMsg = payload.new as ChatMessage;
        setMessages(prev => [...prev, newMsg]);
        if (!open && newMsg.user_id !== user.id) {
          setUnreadCount(c => c + 1);
        }
        scrollToBottom();
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const users: OnlineUser[] = [];
        Object.values(state).forEach((presences: any) => {
          presences.forEach((p: any) => {
            if (!users.find(u => u.id === p.user_id)) {
              users.push({ id: p.user_id, name: p.user_name });
            }
          });
        });
        setOnlineUsers(users);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: user.id,
            user_name: userProfile?.full_name || userProfile?.email || 'User',
            online_at: new Date().toISOString(),
          });
        }
      });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenantId, user?.id]);

  useEffect(() => {
    if (open) {
      setUnreadCount(0);
      scrollToBottom();
    }
  }, [open, scrollToBottom]);

  const loadMessages = async () => {
    if (!tenantId) return;
    const { data } = await supabase
      .from('tenant_chat_messages')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: true })
      .limit(100);
    if (data) setMessages(data);
    scrollToBottom();
  };

  const loadTenantUsers = async () => {
    if (!tenantId) return;
    const { data } = await supabase
      .from('user_profiles')
      .select('id, full_name, email')
      .eq('tenant_id', tenantId);
    if (data) {
      const map: Record<string, string> = {};
      data.forEach(u => {
        map[u.id] = u.full_name || u.email || 'User';
      });
      setUserNames(map);
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !tenantId || !user || sending) return;
    setSending(true);
    const msg = newMessage.trim();
    setNewMessage('');

    const { error } = await supabase.from('tenant_chat_messages').insert({
      tenant_id: tenantId,
      user_id: user.id,
      message: msg,
    });

    if (error) {
      setNewMessage(msg);
    }
    setSending(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getUserName = (userId: string) => {
    return userNames[userId] || 'User';
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString(tr ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const today = new Date();
    const isToday = d.toDateString() === today.toDateString();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = d.toDateString() === yesterday.toDateString();

    if (isToday) return tr ? 'Bugun' : 'Today';
    if (isYesterday) return tr ? 'Dun' : 'Yesterday';
    return d.toLocaleDateString(tr ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' });
  };

  const groupedMessages = messages.reduce<{ date: string; msgs: ChatMessage[] }[]>((acc, msg) => {
    const dateKey = new Date(msg.created_at).toDateString();
    const last = acc[acc.length - 1];
    if (last && new Date(last.msgs[0].created_at).toDateString() === dateKey) {
      last.msgs.push(msg);
    } else {
      acc.push({ date: dateKey, msgs: [msg] });
    }
    return acc;
  }, []);

  if (!user || !tenantId) return null;

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-[72px] z-50 w-12 h-12 bg-gradient-to-br from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white rounded-full shadow-lg shadow-sky-500/30 flex items-center justify-center transition-all hover:scale-105 active:scale-95"
        >
          <MessageCircle className="w-6 h-6" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-6 right-[72px] z-50 w-[380px] h-[540px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
          {/* Header */}
          <div className="bg-gradient-to-r from-sky-600 to-cyan-600 px-4 py-3 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-white" />
              <div>
                <h3 className="text-sm font-bold text-white">
                  {tr ? 'Takim Sohbeti' : 'Team Chat'}
                </h3>
                <p className="text-[10px] text-sky-100">
                  {onlineUsers.length} {tr ? 'cevrimici' : 'online'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowUsers(!showUsers)}
                className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                title={tr ? 'Cevrimici Kullanicilar' : 'Online Users'}
              >
                <Users className="w-4 h-4 text-white" />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>

          {/* Online users dropdown */}
          {showUsers && (
            <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 max-h-32 overflow-y-auto flex-shrink-0">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                {tr ? 'Cevrimici' : 'Online'} ({onlineUsers.length})
              </p>
              <div className="space-y-1">
                {onlineUsers.map(u => (
                  <div key={u.id} className="flex items-center gap-2">
                    <Circle className="w-2 h-2 text-emerald-500 fill-emerald-500" />
                    <span className="text-xs text-slate-700 truncate">
                      {u.name}{u.id === user.id ? (tr ? ' (Sen)' : ' (You)') : ''}
                    </span>
                  </div>
                ))}
                {onlineUsers.length === 0 && (
                  <p className="text-xs text-slate-400">{tr ? 'Kimse cevrimici degil' : 'No one online'}</p>
                )}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1 bg-slate-50/50">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <div className="w-16 h-16 bg-sky-100 rounded-full flex items-center justify-center mb-3">
                  <MessageCircle className="w-8 h-8 text-sky-400" />
                </div>
                <p className="text-sm font-semibold text-slate-600">
                  {tr ? 'Henuz mesaj yok' : 'No messages yet'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {tr ? 'Ilk mesaji gonder ve sohbete basla!' : 'Send the first message to start chatting!'}
                </p>
              </div>
            )}

            {groupedMessages.map((group, gi) => (
              <div key={gi}>
                <div className="flex items-center gap-2 my-3">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-[10px] font-medium text-slate-400 px-2">
                    {formatDate(group.msgs[0].created_at)}
                  </span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>
                {group.msgs.map((msg, mi) => {
                  const isOwn = msg.user_id === user.id;
                  const prevMsg = mi > 0 ? group.msgs[mi - 1] : null;
                  const showName = !isOwn && (!prevMsg || prevMsg.user_id !== msg.user_id);

                  return (
                    <div key={msg.id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-1`}>
                      <div className={`max-w-[75%] ${isOwn ? 'order-1' : ''}`}>
                        {showName && (
                          <p className="text-[10px] font-semibold text-slate-500 mb-0.5 ml-1">
                            {getUserName(msg.user_id)}
                          </p>
                        )}
                        <div className={`px-3 py-2 rounded-2xl ${
                          isOwn
                            ? 'bg-sky-600 text-white rounded-br-md'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md shadow-sm'
                        }`}>
                          <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                            {msg.message}
                          </p>
                          <p className={`text-[9px] mt-0.5 text-right ${
                            isOwn ? 'text-sky-200' : 'text-slate-400'
                          }`}>
                            {formatTime(msg.created_at)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t border-slate-200 bg-white px-3 py-2.5 flex items-end gap-2 flex-shrink-0">
            <textarea
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={tr ? 'Mesajinizi yazin...' : 'Type a message...'}
              rows={1}
              className="flex-1 resize-none border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none max-h-20 overflow-y-auto"
              style={{ minHeight: '36px' }}
            />
            <button
              onClick={handleSend}
              disabled={!newMessage.trim() || sending}
              className="w-9 h-9 bg-sky-600 hover:bg-sky-700 text-white rounded-xl flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
