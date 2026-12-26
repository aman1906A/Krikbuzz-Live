import React, { useState } from 'react';
import { Sparkles, X, Send, Mic, MicOff } from 'lucide-react';
import { api } from '../services/api';

interface AskMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const SUGGESTIONS = [
  'Who is the top scorer?',
  'What is the current run rate?',
  'Who took the most wickets?',
  'What happened in the last over?',
  'How many runs are required to win?',
  'Summarize the current innings.',
];

interface AskAIDrawerProps {
  matchId: string;
  matchTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  embedded?: boolean;
}

export const AskAIChatBody: React.FC<{ matchId: string; matchTitle: string }> = ({
  matchId,
  matchTitle,
}) => {
  const [messages, setMessages] = useState<AskMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Ask me anything about ${matchTitle}. I answer strictly from the live stored match scorecard and ball-by-ball records.`,
    },
  ]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setQuestion('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: trimmed }]);
    setLoading(true);
    try {
      const res = await api.askMatch(matchId, trimmed);
      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: res.answer },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: "I don't have enough match data to answer that question yet.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec || listening) return;

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setQuestion(transcript);
        void ask(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#00E676] text-[#0B1220] font-medium'
                  : 'bg-[#0B1220] text-slate-100 border border-white/[0.06]'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-start">
            <div className="rounded-2xl px-4 py-2.5 bg-[#0B1220] text-xs text-slate-400">
              Checking live match records…
            </div>
          </div>
        )}
      </div>

      <div className="px-5 pt-3 pb-2 border-t border-white/[0.06]">
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void ask(s)}
              className="px-3 py-1.5 rounded-lg bg-[#0B1220] border border-white/[0.08] text-xs text-slate-300 hover:border-[#00E676]/60 hover:text-white whitespace-nowrap shrink-0 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="p-4 pt-1 flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about scores, batters, wickets…"
          className="flex-1 px-4 py-2.5 rounded-xl bg-[#0B1220] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
        />
        {'SpeechRecognition' in window || 'webkitSpeechRecognition' in window ? (
          <button
            type="button"
            onClick={handleVoice}
            aria-label="Ask by voice"
            title="Ask by voice"
            className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
              listening
                ? 'bg-red-500/20 border-red-400 text-red-300'
                : 'bg-[#0B1220] border-white/[0.1] text-slate-300 hover:text-white'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        ) : null}
        <button
          type="submit"
          disabled={loading}
          aria-label="Ask AI"
          className="p-2.5 rounded-xl bg-[#00E676] text-[#0B1220] hover:bg-[#00C864] disabled:opacity-60 transition-colors shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

export const AskAIDrawer: React.FC<AskAIDrawerProps> = ({
  matchId,
  matchTitle,
  open,
  onOpenChange,
}) => {
  return (
    <>
      {/* Floating AI trigger button */}
      {!open && (
        <button
          onClick={() => onOpenChange(true)}
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-30 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#00E676] text-[#0B1220] font-semibold text-sm shadow-lg shadow-[#00E676]/20 hover:bg-[#00C864] transition-transform hover:-translate-y-0.5"
          aria-label="Ask the Match AI assistant"
        >
          <Sparkles className="w-4 h-4" />
          <span>Ask AI</span>
        </button>
      )}

      {/* Slide-over drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
            onClick={() => onOpenChange(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ask the Match AI assistant"
            className="relative w-full max-w-md h-full bg-[#151F30] border-l border-white/[0.1] flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#00E676]" />
                <div>
                  <h2 className="font-display text-base font-semibold text-white">Ask the Match</h2>
                  <p className="text-xs text-slate-400 truncate max-w-[260px]">{matchTitle}</p>
                </div>
              </div>
              <button
                onClick={() => onOpenChange(false)}
                aria-label="Close AI drawer"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <AskAIChatBody matchId={matchId} matchTitle={matchTitle} />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
