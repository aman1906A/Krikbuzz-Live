import { InningsState, MatchRecord, TeamInfo } from './types.ts';

export const MUMBAI_STRIKERS: TeamInfo = {
  code: 'MSK',
  name: 'Mumbai Strikers',
  shortName: 'Mumbai',
  primaryColor: '#1D4ED8',
  secondaryColor: '#FBBF24',
  players: [
    'Rohan Sharma',
    'Ishan Verma',
    'Surya Kulkarni',
    'Tilak Nair',
    'Hardik Deshmukh',
    'Kunal Pandya',
    'Tim David',
    'Arjun Rao',
    'Jasprit Singh',
    'Piyush Joshi',
    'Akash Madhwal',
  ],
  bowlers: ['Jasprit Singh', 'Akash Madhwal', 'Piyush Joshi', 'Hardik Deshmukh', 'Arjun Rao'],
};

export const BENGALURU_ROYALS: TeamInfo = {
  code: 'BRL',
  name: 'Bengaluru Royals',
  shortName: 'Bengaluru',
  primaryColor: '#DC2626',
  secondaryColor: '#1E293B',
  players: [
    'Virat Menon',
    'Faf du Plessis',
    'Rajat Patidar',
    'Glenn Maxwell',
    'Dinesh Karthik',
    'Cameron Green',
    'Mahipal Lomror',
    'Mohammed Siraj',
    'Yash Dayal',
    'Karn Sharma',
    'Lockie Ferguson',
  ],
  bowlers: ['Mohammed Siraj', 'Lockie Ferguson', 'Yash Dayal', 'Karn Sharma', 'Glenn Maxwell'],
};

export const CHENNAI_KINGS: TeamInfo = {
  code: 'CKS',
  name: 'Chennai Kings',
  shortName: 'Chennai',
  primaryColor: '#EAB308',
  secondaryColor: '#1E3A8A',
  players: [
    'Ruturaj Gaikwad',
    'Devon Conway',
    'Ajinkya Rahane',
    'Shivam Dube',
    'Ravindra Jadeja',
    'MS Dhoni',
    'Moeen Ali',
    'Deepak Chahar',
    'Tushar Deshpande',
    'Matheesha Pathirana',
    'Maheesh Theekshana',
  ],
  bowlers: ['Deepak Chahar', 'Matheesha Pathirana', 'Ravindra Jadeja', 'Tushar Deshpande', 'Maheesh Theekshana'],
};

export const KOLKATA_KNIGHTS: TeamInfo = {
  code: 'KKT',
  name: 'Kolkata Knights',
  shortName: 'Kolkata',
  primaryColor: '#7C3AED',
  secondaryColor: '#F59E0B',
  players: [
    'Sunil Narine',
    'Phil Salt',
    'Shreyas Iyer',
    'Venkatesh Iyer',
    'Rinku Singh',
    'Andre Russell',
    'Ramandeep Singh',
    'Mitchell Starc',
    'Varun Chakravarthy',
    'Harshit Rana',
    'Vaibhav Arora',
  ],
  bowlers: ['Mitchell Starc', 'Varun Chakravarthy', 'Sunil Narine', 'Harshit Rana', 'Andre Russell'],
};

export const DELHI_TITANS: TeamInfo = {
  code: 'DLT',
  name: 'Delhi Titans',
  shortName: 'Delhi',
  primaryColor: '#0284C7',
  secondaryColor: '#E11D48',
  players: [
    'Prithvi Shaw',
    'David Warner',
    'Rishabh Pant',
    'Tristan Stubbs',
    'Axar Patel',
    'Abishek Porel',
    'Jake Fraser',
    'Kuldeep Yadav',
    'Khaleel Ahmed',
    'Anrich Nortje',
    'Mukesh Kumar',
  ],
  bowlers: ['Anrich Nortje', 'Khaleel Ahmed', 'Kuldeep Yadav', 'Axar Patel', 'Mukesh Kumar'],
};

export const HYDERABAD_SUNS: TeamInfo = {
  code: 'HYD',
  name: 'Hyderabad Suns',
  shortName: 'Hyderabad',
  primaryColor: '#EA580C',
  secondaryColor: '#0F172A',
  players: [
    'Travis Head',
    'Abhishek Sharma',
    'Aiden Markram',
    'Heinrich Klaasen',
    'Nitish Reddy',
    'Shahbaz Ahmed',
    'Abdul Samad',
    'Pat Cummins',
    'Bhuvneshwar Kumar',
    'T Natarajan',
    'Mayank Markande',
  ],
  bowlers: ['Pat Cummins', 'Bhuvneshwar Kumar', 'T Natarajan', 'Mayank Markande', 'Shahbaz Ahmed'],
};

export function createFreshInningsState(
  innings: 1 | 2,
  battingTeam: TeamInfo,
  bowlingTeam: TeamInfo
): InningsState {
  const opener1 = battingTeam.players[0];
  const opener2 = battingTeam.players[1];
  const openingBowler = bowlingTeam.bowlers[0];

  return {
    innings,
    battingTeam: battingTeam.code,
    bowlingTeam: bowlingTeam.code,
    score: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    extras: 0,
    batters: [
      { name: opener1, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0, out: false, dismissal: 'not out', battingOrder: 1 },
      { name: opener2, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0, out: false, dismissal: 'not out', battingOrder: 2 },
    ],
    bowlers: [
      { name: openingBowler, legalBalls: 0, overs: '0.0', maidens: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0, economy: 0, currentOverRuns: 0 },
    ],
    striker: opener1,
    nonStriker: opener2,
    currentBowler: openingBowler,
    previousBowler: '',
    nextBatterIndex: 2,
    partnershipRuns: 0,
    partnershipBalls: 0,
    overRuns: [],
  };
}

export function createInitialMatches(): MatchRecord[] {
  const now = new Date();
  const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
  const tomorrow = new Date(now.getTime() + 26 * 60 * 60 * 1000).toISOString();
  const yesterday = new Date(now.getTime() - 22 * 60 * 60 * 1000).toISOString();

  const demoMatch: MatchRecord = {
    id: 'demo',
    title: 'Mumbai Strikers vs Bengaluru Royals',
    series: 'Premier T20 Championship · Match 28',
    format: 'T20',
    venue: 'Wankhede Arena',
    city: 'Mumbai',
    startTime: now.toISOString(),
    status: 'live',
    matchNumber: 1,
    maxOvers: 20,
    teams: [MUMBAI_STRIKERS, BENGALURU_ROYALS],
    toss: 'Mumbai Strikers won the toss and elected to bat first',
    resultText: '',
    currentInnings: 1,
    target: null,
    inningsState: {
      1: createFreshInningsState(1, MUMBAI_STRIKERS, BENGALURU_ROYALS),
      2: null,
    },
    lastSeq: 0,
    inningsSummaries: [],
    updatedAt: now.toISOString(),
  };

  const upcoming1: MatchRecord = {
    id: 'cks-vs-kkt',
    title: 'Chennai Kings vs Kolkata Knights',
    series: 'Premier T20 Championship · Match 29',
    format: 'T20',
    venue: 'Marina Ground',
    city: 'Chennai',
    startTime: inTwoHours,
    status: 'upcoming',
    matchNumber: 1,
    maxOvers: 20,
    teams: [CHENNAI_KINGS, KOLKATA_KNIGHTS],
    toss: 'Toss scheduled 30 min before start',
    resultText: '',
    currentInnings: 1,
    target: null,
    inningsState: {
      1: createFreshInningsState(1, CHENNAI_KINGS, KOLKATA_KNIGHTS),
      2: null,
    },
    lastSeq: 0,
    inningsSummaries: [],
    updatedAt: now.toISOString(),
  };

  const upcoming2: MatchRecord = {
    id: 'dlt-vs-hyd',
    title: 'Delhi Titans vs Hyderabad Suns',
    series: 'Premier T20 Championship · Match 30',
    format: 'T20',
    venue: 'Kotla Stadium',
    city: 'New Delhi',
    startTime: tomorrow,
    status: 'upcoming',
    matchNumber: 1,
    maxOvers: 20,
    teams: [DELHI_TITANS, HYDERABAD_SUNS],
    toss: 'Toss scheduled 30 min before start',
    resultText: '',
    currentInnings: 1,
    target: null,
    inningsState: {
      1: createFreshInningsState(1, DELHI_TITANS, HYDERABAD_SUNS),
      2: null,
    },
    lastSeq: 0,
    inningsSummaries: [],
    updatedAt: now.toISOString(),
  };

  const completedInnings1 = createFreshInningsState(1, HYDERABAD_SUNS, CHENNAI_KINGS);
  completedInnings1.score = 186;
  completedInnings1.wickets = 6;
  completedInnings1.legalBalls = 120;
  completedInnings1.overs = '20.0';
  completedInnings1.runRate = 9.3;

  const completedInnings2 = createFreshInningsState(2, CHENNAI_KINGS, HYDERABAD_SUNS);
  completedInnings2.score = 189;
  completedInnings2.wickets = 4;
  completedInnings2.legalBalls = 115;
  completedInnings2.overs = '19.1';
  completedInnings2.runRate = 9.86;

  const completed1: MatchRecord = {
    id: 'hyd-vs-cks',
    title: 'Hyderabad Suns vs Chennai Kings',
    series: 'Premier T20 Championship · Match 27',
    format: 'T20',
    venue: 'Uppal Bowl',
    city: 'Hyderabad',
    startTime: yesterday,
    status: 'completed',
    matchNumber: 1,
    maxOvers: 20,
    teams: [HYDERABAD_SUNS, CHENNAI_KINGS],
    toss: 'Hyderabad Suns won the toss and elected to bat first',
    resultText: 'Chennai Kings won by 6 wickets (5 balls remaining)',
    currentInnings: 2,
    target: 187,
    inningsState: {
      1: completedInnings1,
      2: completedInnings2,
    },
    lastSeq: 0,
    inningsSummaries: [
      {
        matchNumber: 1,
        innings: 1,
        battingTeam: 'HYD',
        bowlingTeam: 'CKS',
        score: 186,
        wickets: 6,
        overs: '20.0',
        summary: 'Hyderabad posted 186/6 riding on aggressive middle-over hitting.',
        highlights: [
          'Strong powerplay momentum set an early foundation.',
          'Middle overs yielded 58 runs at nearly 10 an over.',
          'Death bowlers pulled it back with three late wickets.',
        ],
        createdAt: yesterday,
      },
    ],
    updatedAt: yesterday,
  };

  return [demoMatch, upcoming1, upcoming2, completed1];
}
