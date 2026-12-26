import React from 'react';
import { ChatMessage, MatchDetail } from '../types';
import { FanChatPanel } from '../components/FanChatPanel';
import { getBallChipClass } from '../components/LiveScoreHero';

interface ChatPageProps {
  match: MatchDetail | null;
  messages: ChatMessage[];
}

export const ChatPage: React.FC<ChatPageProps> = ({ match, messages }) => {
  const current = match ? match.inningsState[match.currentInnings] || match.inningsState[1] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Fan chat
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {match ? match.title : 'Live match room'} · moderated in real time
          </p>
        </div>
        {match && current && (
          <div className="flex items-center gap-3 text-sm font-mono-num">
            <span className="text-[#00E676] font-bold">
              {current.battingTeam} {current.score}/{current.wickets} ({current.overs})
            </span>
            <div className="hidden sm:flex items-center gap-1">
              {match.lastSixBalls.slice(-3).map((b) => (
                <span
                  key={b.seq}
                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-[10px] font-bold ${getBallChipClass(b)}`}
                >
                  {b.label}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <FanChatPanel
        matchId={match?.id || 'demo'}
        messages={messages}
        heightClass="h-[calc(100vh-240px)] min-h-[440px]"
      />
    </div>
  );
};
