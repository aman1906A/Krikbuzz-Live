import { PredictionBucket } from '../db/types.ts';

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(Math.max(0, legalBalls) / 6);
  const balls = Math.max(0, legalBalls) % 6;
  return `${completed}.${balls}`;
}

export function calculateRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
}

export function calculateRequiredRunRate(
  runsRemaining: number,
  ballsRemaining: number
): number {
  if (runsRemaining <= 0) return 0;
  if (ballsRemaining <= 0) return 99.99;
  return Number(((runsRemaining / ballsRemaining) * 6).toFixed(2));
}

export function calculateStrikeRate(runs: number, balls: number): number {
  if (balls <= 0) return 0;
  return Number(((runs / balls) * 100).toFixed(1));
}

export function calculateEconomy(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
}

export function getRunBucket(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

const BUCKET_INDEX: Record<PredictionBucket, number> = {
  '0-5': 0,
  '6-10': 1,
  '11+': 2,
};

export function scorePrediction(predicted: PredictionBucket, actualRuns: number): {
  actualBucket: PredictionBucket;
  points: number;
} {
  const actualBucket = getRunBucket(actualRuns);
  const diff = Math.abs(BUCKET_INDEX[predicted] - BUCKET_INDEX[actualBucket]);
  if (diff === 0) return { actualBucket, points: 10 };
  if (diff === 1) return { actualBucket, points: 3 };
  return { actualBucket, points: 0 };
}

export function getLeaderboardBadge(
  rank: number,
  totalPoints: number
): 'Champion' | 'Expert' | 'Rising Star' | 'Contender' {
  if (rank === 1 && totalPoints > 0) return 'Champion';
  if (rank <= 3 && totalPoints >= 10) return 'Expert';
  if (rank <= 10 && totalPoints > 0) return 'Rising Star';
  return 'Contender';
}

/**
 * Returns the next upcoming over number whose balls have NOT started yet.
 * At legalBalls === 0 with no balls bowled in over 1, over 1 is still open.
 * Once any ball of over N is bowled, predictions lock for over N and open for N+1.
 */
export function getNextPredictableOver(
  legalBalls: number,
  currentOverHasBalls: boolean,
  maxOvers: number
): number | null {
  const currentOver = Math.floor(legalBalls / 6) + 1;
  const openOver = currentOverHasBalls ? currentOver + 1 : currentOver;
  if (openOver > maxOvers) return null;
  return openOver;
}
