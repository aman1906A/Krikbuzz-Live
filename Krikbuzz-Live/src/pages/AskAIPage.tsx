import React from 'react';
import { MatchDetail } from '../types';
import { AskAIChatBody } from '../components/AskAIDrawer';

interface AskAIPageProps {
  match: MatchDetail | null;
}

export const AskAIPage: React.FC<AskAIPageProps> = ({ match }) => {
  const current = match ? match.inningsState[match.currentInnings] || match.inningsState[1] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Ask the Match
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Answers are strictly grounded in live stored scorecard and ball-by-ball records.
          </p>
        </div>
        {match && current && (
          <div className="text-sm font-mono-num text-[#00E676] font-semibold">
            {current.battingTeam} {current.score}/{current.wickets} ({current.overs})
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#151F30] overflow-hidden h-[calc(100vh-250px)] min-h-[460px]">
        <AskAIChatBody
          matchId={match?.id || 'demo'}
          matchTitle={match?.title || 'Demo Match'}
        />
      </div>
    </div>
  );
};
