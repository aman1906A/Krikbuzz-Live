import React from 'react';
import { MatchDetail, LeaderboardEntry } from '../types';
import { PredictionPanel } from '../components/PredictionPanel';
import { LiveScoreHero } from '../components/LiveScoreHero';
import { HeroSkeleton } from '../components/Skeletons';

interface PredictionsPageProps {
  match: MatchDetail | null;
  leaderboard: LeaderboardEntry[];
  viewers: number;
  loading: boolean;
  onPredicted: () => void;
}

export const PredictionsPage: React.FC<PredictionsPageProps> = ({
  match,
  leaderboard,
  viewers,
  loading,
  onPredicted,
}) => {
  if (loading || !match) {
    return <HeroSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Over predictions
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Pick the run range before an over starts. Predictions lock automatically on ball one.
        </p>
      </div>

      <LiveScoreHero match={match} viewers={viewers} lastSixBalls={match.lastSixBalls} compact />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <PredictionPanel match={match} onPredicted={onPredicted} />
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl bg-[#151F30] p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">Scoring rules</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-slate-300">Exact bucket match</span>
                <span className="font-mono-num font-bold text-[#00E676]">+10 pts</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-slate-300">Adjacent bucket</span>
                <span className="font-mono-num font-bold text-sky-400">+3 pts</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-300">Opposite bucket</span>
                <span className="font-mono-num text-slate-500">0 pts</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Total runs include extras (wides and no-balls). Only one pick is accepted per user per over, and scoring runs automatically when the sixth legal ball completes.
            </p>
          </div>

          <div className="rounded-2xl bg-[#151F30] p-5 sm:p-6">
            <h3 className="font-display text-base font-semibold text-white mb-4">Top predictors</h3>
            {leaderboard.length === 0 ? (
              <p className="text-sm text-slate-500">
                Be the first fan on the board by predicting the upcoming over.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {leaderboard.slice(0, 5).map((e) => (
                  <div key={e.userId} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="text-slate-200">
                      <span className="font-mono-num text-slate-500 mr-2">#{e.rank}</span>
                      {e.name}
                    </span>
                    <span className="font-mono-num font-semibold text-[#00E676]">
                      {e.totalPoints} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
