import React, { useState } from 'react';
import { BallEvent } from '../types';
import { getBallChipClass } from './LiveScoreHero';
import { FeedSkeleton } from './Skeletons';

interface CommentaryFeedProps {
  balls: BallEvent[];
  loading?: boolean;
  limit?: number;
  showFilters?: boolean;
}

export const CommentaryFeed: React.FC<CommentaryFeedProps> = ({
  balls,
  loading = false,
  limit,
  showFilters = true,
}) => {
  const [filter, setFilter] = useState<'all' | 'boundaries' | 'wickets' | 'extras'>('all');

  const filtered = balls.filter((b) => {
    if (filter === 'boundaries') return b.batRuns >= 4;
    if (filter === 'wickets') return b.wicket.fallen;
    if (filter === 'extras') return b.extras.type !== 'none';
    return true;
  });

  const visible = typeof limit === 'number' ? filtered.slice(0, limit) : filtered;

  return (
    <div className="rounded-2xl bg-[#151F30] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Ball-by-ball commentary</h3>
          <p className="text-xs text-slate-400">Live deliveries with AI match commentary</p>
        </div>

        {showFilters && (
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1220]">
            {(['all', 'boundaries', 'wickets', 'extras'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  filter === tab
                    ? 'bg-[#151F30] text-[#00E676]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <FeedSkeleton />
      ) : visible.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">
          {balls.length === 0
            ? 'Waiting for the next live delivery…'
            : 'No deliveries match this filter yet.'}
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06]">
          {visible.map((ball) => (
            <div
              key={`${ball.matchId}-${ball.seq}`}
              className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-4 animate-ball-in"
            >
              <div className="flex flex-col items-center gap-1.5 w-11 shrink-0">
                <span className="font-mono-num text-xs font-semibold text-slate-300">
                  {ball.displayOver}
                </span>
                <span
                  className={`w-8 h-8 rounded-full inline-flex items-center justify-center font-mono-num text-[11px] font-bold ${getBallChipClass(ball)}`}
                >
                  {ball.label}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 mb-1">
                  <span className="text-slate-200 font-medium">
                    {ball.bowler} to {ball.batter}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    {ball.totalScore}/{ball.totalWickets}
                  </span>
                  {ball.commentarySource === 'ai' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#00E676]">AI note</span>
                    </>
                  )}
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{ball.commentary}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
