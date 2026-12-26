import React, { useState } from 'react';
import { BallEvent, ChatMessage, MatchDetail } from '../types';
import { LiveScoreHero } from '../components/LiveScoreHero';
import { CommentaryFeed } from '../components/CommentaryFeed';
import { ScorecardTables } from '../components/ScorecardTables';
import { MatchCharts } from '../components/MatchCharts';
import { PredictionPanel } from '../components/PredictionPanel';
import { FanChatPanel } from '../components/FanChatPanel';
import { HeroSkeleton } from '../components/Skeletons';

interface LiveMatchPageProps {
  match: MatchDetail | null;
  balls: BallEvent[];
  chatMessages: ChatMessage[];
  viewers: number;
  loading: boolean;
  onLeaderboardDirty: () => void;
}

export const LiveMatchPage: React.FC<LiveMatchPageProps> = ({
  match,
  balls,
  chatMessages,
  viewers,
  loading,
  onLeaderboardDirty,
}) => {
  const [tab, setTab] = useState<'commentary' | 'scorecard' | 'chat'>('commentary');
  const [selectedInnings, setSelectedInnings] = useState<1 | 2>(1);

  if (loading || !match) {
    return (
      <div className="space-y-6">
        <HeroSkeleton />
      </div>
    );
  }

  const activeScorecardInnings =
    selectedInnings === 2 && match.inningsState[2]
      ? match.inningsState[2]
      : match.inningsState[match.currentInnings] || match.inningsState[1];

  const battingTeamInfo =
    match.teams.find((t) => t.code === activeScorecardInnings.battingTeam) || match.teams[0];
  const bowlingTeamInfo =
    match.teams.find((t) => t.code === activeScorecardInnings.bowlingTeam) || match.teams[1];

  return (
    <div className="space-y-6">
      <LiveScoreHero
        match={match}
        viewers={viewers}
        lastSixBalls={match.lastSixBalls}
        compact
      />

      {/* Innings Summaries when available */}
      {match.inningsSummaries && match.inningsSummaries.length > 0 && (
        <div className="rounded-2xl bg-[#151F30] p-5 border border-[#00E676]/20">
          <div className="text-xs font-semibold text-[#00E676] mb-1">
            AI innings summary · {match.inningsSummaries[0].battingTeam}{' '}
            {match.inningsSummaries[0].score}/{match.inningsSummaries[0].wickets} (
            {match.inningsSummaries[0].overs})
          </div>
          <p className="text-sm text-white mb-2">{match.inningsSummaries[0].summary}</p>
          <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside">
            {match.inningsSummaries[0].highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {/* Tab Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#151F30] w-fit">
            {([
              { id: 'commentary', label: 'Commentary' },
              { id: 'scorecard', label: 'Full Scorecard' },
              { id: 'chat', label: 'Fan Chat' },
            ] as const).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-[#00E676] text-[#0B1220] font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'commentary' && (
            <div className="space-y-6">
              <MatchCharts
                inningsState={match.inningsState[match.currentInnings] || match.inningsState[1]}
                maxOvers={match.maxOvers}
              />
              <CommentaryFeed balls={balls} loading={loading} />
            </div>
          )}

          {tab === 'scorecard' && (
            <div className="space-y-4">
              {match.inningsState[2] && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedInnings(1)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      selectedInnings === 1
                        ? 'bg-[#151F30] text-[#00E676]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    1st Innings ({match.inningsState[1].battingTeam})
                  </button>
                  <button
                    onClick={() => setSelectedInnings(2)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      selectedInnings === 2
                        ? 'bg-[#151F30] text-[#00E676]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    2nd Innings ({match.inningsState[2].battingTeam})
                  </button>
                </div>
              )}
              <ScorecardTables
                inningsState={activeScorecardInnings}
                teamName={battingTeamInfo.name}
                bowlingTeamName={bowlingTeamInfo.name}
              />
            </div>
          )}

          {tab === 'chat' && (
            <FanChatPanel matchId={match.id} messages={chatMessages} heightClass="h-[520px]" />
          )}
        </div>

        {/* Right Companion Rail */}
        <div className="xl:col-span-4 space-y-6">
          <PredictionPanel
            match={match}
            compact
            onPredicted={onLeaderboardDirty}
          />
          {tab !== 'chat' && (
            <FanChatPanel matchId={match.id} messages={chatMessages} heightClass="h-[380px]" />
          )}
        </div>
      </div>
    </div>
  );
};
