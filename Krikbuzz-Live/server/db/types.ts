export type UserRole = 'fan' | 'admin';

export type PredictionBucket = '0-5' | '6-10' | '11+';

export type MatchStatus = 'live' | 'upcoming' | 'completed' | 'innings_break';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export interface TeamInfo {
  code: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  players: string[];
  bowlers: string[];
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

export interface BallExtras {
  type: 'none' | 'wide' | 'noball';
  runs: number;
}

export interface BallWicket {
  fallen: boolean;
  kind?: 'caught' | 'bowled' | 'lbw' | 'run out' | 'stumped';
  playerOut?: string;
  fielder?: string;
}

export interface BallRecord {
  matchId: string;
  seq: number;
  matchNumber: number;
  innings: 1 | 2;
  over: number; // 1-indexed over number (1..20)
  ball: number; // legal ball number within the over (1..6, or current count for extras)
  displayOver: string; // e.g. "4.3"
  batter: string;
  nonStriker: string;
  bowler: string;
  batRuns: number;
  runs: number; // total runs on this delivery (bat + extras)
  extras: BallExtras;
  wicket: BallWicket;
  totalScore: number;
  totalWickets: number;
  label: string; // e.g. "0", "1", "4", "6", "W", "1wd", "2nb"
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
  overRuns: number[]; // index 0 = over 1 runs
}

export interface InningsSummaryRecord {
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

export interface MatchRecord {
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
  lastSeq: number;
  inningsSummaries: InningsSummaryRecord[];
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

export interface ChatMessageRecord {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  matchId: string;
  text: string;
  moderationStatus: 'approved' | 'blocked';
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

export interface PublicMatchSummary {
  id: string;
  title: string;
  series: string;
  format: 'T20' | 'ODI';
  venue: string;
  city: string;
  startTime: string;
  status: MatchStatus;
  matchNumber: number;
  teams: { code: string; name: string; shortName: string; primaryColor: string; secondaryColor: string }[];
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
