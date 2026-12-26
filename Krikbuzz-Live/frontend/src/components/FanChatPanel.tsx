import React, { useEffect, useRef, useState } from 'react';
import { Send, AlertTriangle } from 'lucide-react';
import { ChatMessage } from '../types';
import { api, ApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface FanChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
  heightClass?: string;
}

export const FanChatPanel: React.FC<FanChatPanelProps> = ({
  matchId,
  messages,
  heightClass = 'h-[420px]',
}) => {
  const { user, token, openAuthModal } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'error' | 'warn'; text: string } | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !token) {
      openAuthModal('login');
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setNotice(null);
    try {
      await api.sendChat(matchId, trimmed, token);
      setText('');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setNotice({
            kind: 'warn',
            text: err.message || 'Slow down — max 5 messages every 10 seconds.',
          });
        } else if (err.status === 422) {
          setNotice({
            kind: 'error',
            text: err.message || 'Message blocked by AI moderation.',
          });
        } else {
          setNotice({ kind: 'error', text: err.message });
        }
      } else {
        setNotice({ kind: 'error', text: 'Unable to send message right now.' });
      }
    } finally {
      setSending(false);
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className={`rounded-2xl bg-[#151F30] flex flex-col overflow-hidden ${heightClass}`}>
      <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Live fan chat</h3>
          <p className="text-xs text-slate-400">AI-moderated room · 5 msgs / 10s limit</p>
        </div>
        <span className="text-xs font-mono-num text-slate-400">{messages.length} msgs</span>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500 text-center px-4">
            No messages yet. Start the match conversation with fellow fans!
          </div>
        ) : (
          messages.map((m) => {
            const isMine = user?.id === m.userId;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1">
                  <span className="font-medium text-slate-300">
                    {m.userName}
                    {m.userRole === 'admin' ? ' · Admin' : ''}
                  </span>
                  <span className="font-mono-num">{formatTime(m.createdAt)}</span>
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words ${
                    isMine
                      ? 'bg-[#00E676] text-[#0B1220] font-medium'
                      : 'bg-[#0B1220] text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-4 border-t border-white/[0.06] space-y-2.5 bg-[#121B2B]">
        {notice && (
          <div
            className={`flex items-start gap-2 text-xs rounded-xl px-3 py-2 ${
              notice.kind === 'warn'
                ? 'bg-amber-500/15 text-amber-200'
                : 'bg-red-500/15 text-red-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{notice.text}</span>
          </div>
        )}

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            placeholder={
              user ? 'React to the live action…' : 'Sign in to join fan chat…'
            }
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#0B1220] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
          />
          <button
            type="submit"
            disabled={sending}
            aria-label="Send message"
            className="px-4 py-2.5 rounded-xl bg-[#00E676] text-[#0B1220] font-semibold hover:bg-[#00C864] disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline text-sm">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
