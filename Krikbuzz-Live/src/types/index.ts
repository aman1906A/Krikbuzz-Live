export type UserRole = 'fan' | 'admin';

export type PredictionBucket = '0-5' | '6-10' | '11+';

export type MatchStatus = 'live' | 'upcoming' | 'completed' | 'innings_break';

export type NavRoute =
  | 'home'
  | 'live'
  | 'predictions'
  | 'leaderboard'
  | 'chat'
  | 'ask'
  | 'profile';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface TeamInfo {
  code: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  players?: string[];
  bowlers?: string[];
}

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  out: boolean;
  dismissal: string;
  battingOrder: number;
}

export interface BowlerStats {
  name: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
  economy: number;
  currentOverRuns: number;
}

export interface BallEvent {
  matchId: string;
  seq: number;
  matchNumber: number;
  innings: 1 | 2;
  over: number;
  ball: number;
  displayOver: string;
  batter: string;
  nonStriker: string;
  bowler: string;
  batRuns: number;
  runs: number;
  extras: { type: 'none' | 'wide' | 'noball'; runs: number };
  wicket: { fallen: boolean; kind?: string; playerOut?: string; fielder?: string };
  totalScore: number;
  totalWickets: number;
  label: string;
  commentary: string;
  commentarySource: 'ai' | 'fallback';
  createdAt: string;
}

export interface InningsState {
  innings: 1 | 2;
  battingTeam: string;
  bowlingTeam: string;
  score: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: number;
  batters: BatterStats[];
  bowlers: BowlerStats[];
  striker: string;
  nonStriker: string;
  currentBowler: string;
  previousBowler: string;
  nextBatterIndex: number;
  partnershipRuns: number;
  partnershipBalls: number;
  overRuns: number[];
}

export interface InningsSummary {
  matchNumber: number;
  innings: 1 | 2;
  battingTeam: string;
  bowlingTeam: string;
  score: number;
  wickets: number;
  overs: string;
  summary: string;
  highlights: string[];
  createdAt: string;
}

export interface MatchSummary {
  id: string;
  title: string;
  series: string;
  format: 'T20' | 'ODI';
  venue: string;
  city: string;
  startTime: string;
  status: MatchStatus;
  matchNumber: number;
  teams: TeamInfo[];
  innings: 1 | 2;
  score: number;
  wickets: number;
  overs: string;
  currentRunRate: number;
  requiredRunRate: number | null;
  target: number | null;
  runsRemaining: number | null;
  ballsRemaining: number | null;
  battingTeam: string;
  bowlingTeam: string;
  innings1Score: { team: string; score: number; wickets: number; overs: string };
  toss: string;
  resultText: string;
  lastSeq: number;
}

export interface MatchDetail {
  id: string;
  title: string;
  series: string;
  format: 'T20' | 'ODI';
  venue: string;
  city: string;
  startTime: string;
  status: MatchStatus;
  matchNumber: number;
  maxOvers: number;
  teams: [TeamInfo, TeamInfo];
  toss: string;
  resultText: string;
  currentInnings: 1 | 2;
  target: number | null;
  inningsState: {
    1: InningsState;
    2: InningsState | null;
  };
  currentRunRate: number;
  requiredRunRate: number | null;
  runsRemaining: number | null;
  ballsRemaining: number | null;
  battingTeam: string;
  bowlingTeam: string;
  lastSeq: number;
  simulatorRunning: boolean;
  nextPredictableOver: number | null;
  lastSixBalls: BallEvent[];
  recentBalls: BallEvent[];
  inningsSummaries: InningsSummary[];
  viewers: number;
  updatedAt: string;
}

export interface PredictionRecord {
  id: string;
  userId: string;
  userName: string;
  matchId: string;
  matchNumber: number;
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  points: number;
  status: 'pending' | 'scored';
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
  accuracy: number;
  badge: 'Champion' | 'Expert' | 'Rising Star' | 'Contender';
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  matchId: string;
  text: string;
  moderationStatus: 'approved' | 'blocked';
  createdAt: string;
}

export interface UserStats {
  totalPoints: number;
  totalPredictions: number;
  scoredPredictions: number;
  correctPredictions: number;
  accuracy: number;
}
