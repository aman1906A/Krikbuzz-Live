import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.ts';
import { BallRecord, InningsState, MatchRecord } from '../db/types.ts';
import { calculateRequiredRunRate } from './matchMath.ts';

const ai = env.geminiApiKey
  ? new GoogleGenAI({
      apiKey: env.geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const MODEL_NAME = 'gemini-helium';

// Circuit breaker to stop hammering Gemini when free-tier daily/minute quota is exhausted
let geminiCooldownUntil = 0;
let lastQuotaLogAt = 0;
let consecutiveTimeouts = 0;

function isGeminiAvailable(): boolean {
  if (!ai) return false;
  return Date.now() >= geminiCooldownUntil;
}

function recordGeminiSuccess(): void {
  consecutiveTimeouts = 0;
}

function recordGeminiError(context: string, err: unknown): void {
  const status = (err as { status?: number })?.status;
  const message = err instanceof Error ? err.message : String(err);

  if (
    status === 429 ||
    /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(message)
  ) {
    const isDaily = /per day|daily|23h|retry in \d+h/i.test(message);
    const backoffMs = isDaily ? 30 * 60 * 1000 : 5 * 60 * 1000;
    geminiCooldownUntil = Date.now() + backoffMs;
    consecutiveTimeouts = 0;
    if (Date.now() - lastQuotaLogAt > 60_000) {
      lastQuotaLogAt = Date.now();
      console.warn(
        `[AI] Gemini quota reached during ${context}; using deterministic fallback for ${Math.round(backoffMs / 60000)}m.`
      );
    }
    return;
  }

  if (status === 403 || status === 401 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(message)) {
    geminiCooldownUntil = Date.now() + 10 * 60 * 1000;
    if (Date.now() - lastQuotaLogAt > 60_000) {
      lastQuotaLogAt = Date.now();
      console.warn(`[AI] Gemini key error during ${context}; using deterministic fallback.`);
    }
    return;
  }

  // The @google/genai SDK retries 429s internally for ~30s before rejecting, which surfaces
  // here as our Promise.race timeout. Trip a cooldown immediately so requests stay fast.
  if (/timeout/i.test(message)) {
    consecutiveTimeouts += 1;
    const backoffMs = Math.min(15 * 60 * 1000, consecutiveTimeouts * 3 * 60 * 1000);
    geminiCooldownUntil = Date.now() + backoffMs;
    if (Date.now() - lastQuotaLogAt > 60_000) {
      lastQuotaLogAt = Date.now();
      console.warn(
        `[AI] Gemini request timed out during ${context} (likely quota backoff); using deterministic fallback for ${Math.round(backoffMs / 60000)}m.`
      );
    }
  }
}

// Local moderation safety net when AI service is unavailable or rate-limited
const BLOCKED_TERMS = [
  /\bf+u+c+k+\w*\b/i,
  /\bsh+i+t+\w*\b/i,
  /\bb+i+t+c+h+\w*\b/i,
  /\ba+s+s+h+o+l+e+\w*\b/i,
  /\bbastard\b/i,
  /\bidiot\w*\b/i,
  /\bstupid\w*\b/i,
  /\bmoron\w*\b/i,
  /\bloser\w*\b/i,
  /\bpathetic\b/i,
  /\bworthless\b/i,
  /\bdumb\w*\b/i,
  /\bkill yourself\b/i,
  /\bkys\b/i,
  /\bgo cry\b/i,
  /\bnobody likes you\b/i,
  /\bhate you\b/i,
  /\bshut up\b/i,
  /\bdisappear\b/i,
  /\btrash\s+(?:human|person|player|fan)s?\b/i,
  /\bslur\b/i,
  /\bscam\w*\b/i,
  /\bfraud\b/i,
  /\bcheat(?:er|ing)?\b/i,
  /\bspam\s*link\b/i,
  /\bhttps?:\/\/\S+(?:free-?money|crypto|casino|betting)\S*/i,
];

function sanitizeOneLine(text: string, maxLen = 180): string {
  const cleaned = text.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trim()}…` : cleaned;
}

export function generateFallbackCommentary(ball: BallRecord): string {
  const { batRuns, extras, wicket, batter, bowler } = ball;
  if (wicket.fallen) {
    const kind = wicket.kind || 'out';
    if (kind === 'bowled') {
      return `OUT! ${bowler} shatters the stumps! ${wicket.playerOut || batter} has to walk back.`;
    }
    if (kind === 'lbw') {
      return `OUT! Trapped right in front! ${bowler} appeals loudly and the finger goes up.`;
    }
    if (kind === 'run out') {
      return `OUT! Sharp work in the field! ${wicket.playerOut || batter} is run out after a risky single.`;
    }
    if (kind === 'stumped') {
      return `OUT! Beaten by the turn and the keeper whips off the bails in a flash.`;
    }
    return `OUT! ${wicket.playerOut || batter} is caught in the deep off ${bowler}!`;
  }
  if (extras.type === 'wide') {
    return extras.runs > 1
      ? `Wide ball! ${bowler} strays down leg and it races away for ${extras.runs} extras.`
      : `Wide ball. ${bowler} drifts outside the line and has to reload.`;
  }
  if (extras.type === 'noball') {
    return batRuns >= 4
      ? `NO-BALL and smashed for ${batRuns}! Pressure mounts on ${bowler}.`
      : `No-ball! ${bowler} oversteps, handing over an extra run and a free hit next ball.`;
  }
  if (batRuns === 6) {
    const templates = [
      `SIX! ${batter} launches ${bowler} cleanly over long-on!`,
      `SIX! Massive strike deep into the stands by ${batter}!`,
      `SIX! Effortless pickup over deep mid-wicket from ${batter}!`,
    ];
    return templates[ball.seq % templates.length];
  }
  if (batRuns === 4) {
    const templates = [
      `FOUR! ${batter} leans into a crisp cover drive to the boundary.`,
      `FOUR! Pulled sharply past square leg off ${bowler}!`,
      `FOUR! Pierced the gap through extra cover for a classic boundary.`,
    ];
    return templates[ball.seq % templates.length];
  }
  if (batRuns === 3) {
    return `Three runs! Smart placement into the deep gap by ${batter}, excellent running between the wickets.`;
  }
  if (batRuns === 2) {
    return `Two runs. ${batter} works it into mid-wicket and rushes back for the brace.`;
  }
  if (batRuns === 1) {
    return `One run. ${batter} nudges it off the pads and rotates the strike.`;
  }
  const dots = [
    `Dot ball. Tight line and length from ${bowler} keeps the pressure on.`,
    `Dot ball. ${batter} defends solidly right under the eyes.`,
    `Dot ball. Good change of pace beats the outside edge.`,
  ];
  return dots[ball.seq % dots.length];
}

// Preserve quota for interactive Ask AI & Chat Moderation by throttling background commentary calls
let lastAiCommentaryAt = 0;

export async function generateBallCommentary(ball: BallRecord): Promise<{
  commentary: string;
  source: 'ai' | 'fallback';
}> {
  const fallback = generateFallbackCommentary(ball);
  if (!isGeminiAvailable()) return { commentary: fallback, source: 'fallback' };

  const now = Date.now();
  const isWicket = ball.wicket.fallen;
  if (!isWicket && now - lastAiCommentaryAt < 45_000) {
    return { commentary: fallback, source: 'fallback' };
  }
  lastAiCommentaryAt = now;

  try {
    const factPayload = {
      over: ball.displayOver,
      batter: ball.batter,
      bowler: ball.bowler,
      batRuns: ball.batRuns,
      totalRunsOnBall: ball.runs,
      extras: ball.extras,
      wicket: ball.wicket,
      scoreAfterBall: `${ball.totalScore}/${ball.totalWickets}`,
    };

    const interaction = await Promise.race([
      ai!.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'You are a crisp T20 cricket broadcaster. Write exactly ONE lively sentence (max 18 words) describing ONLY the ball event JSON provided. Never invent shots, fielding locations contradicting the dismissal, or extra statistics.',
        input: `Ball event data: ${JSON.stringify(factPayload)}`,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('commentary-timeout')), 2400)
      ),
    ]);

    recordGeminiSuccess();
    const output = interaction.output_text?.trim();
    if (!output) return { commentary: fallback, source: 'fallback' };
    return { commentary: sanitizeOneLine(output, 160), source: 'ai' };
  } catch (err) {
    recordGeminiError('commentary', err);
    return { commentary: fallback, source: 'fallback' };
  }
}

export async function moderateChatMessage(text: string): Promise<{
  allowed: boolean;
  reason: string;
}> {
  const trimmed = text.trim();
  if (!trimmed) {
    return { allowed: false, reason: 'Message cannot be empty.' };
  }

  // Immediate deterministic safeguard
  for (const regex of BLOCKED_TERMS) {
    if (regex.test(trimmed)) {
      return {
        allowed: false,
        reason: 'Message blocked by chat moderation for inappropriate or abusive language.',
      };
    }
  }

  if (!isGeminiAvailable()) {
    return { allowed: true, reason: 'Approved' };
  }

  try {
    const interaction = await Promise.race([
      ai!.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'You are a strict sports fan-chat moderator. Allow friendly cricket banter, reactions, excitement, and predictions. Block profanity, insults, slurs, harassment, hate speech, threats, spam links, or abusive language directed at players or fans. Respond strictly in JSON.',
        input: `Evaluate this cricket fan chat message: ${JSON.stringify(trimmed)}`,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              allowed: { type: 'boolean' },
              reason: { type: 'string' },
            },
            required: ['allowed', 'reason'],
          },
        },
        store: false,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('moderation-timeout')), 3500)
      ),
    ]);

    recordGeminiSuccess();
    const jsonText = interaction.output_text?.trim();
    if (!jsonText) return { allowed: true, reason: 'Approved' };
    const parsed = JSON.parse(jsonText) as { allowed?: boolean; reason?: string };
    if (parsed.allowed === false) {
      return {
        allowed: false,
        reason: sanitizeOneLine(
          parsed.reason || 'Message blocked by AI moderation guidelines.',
          140
        ),
      };
    }
    return { allowed: true, reason: 'Approved' };
  } catch (err) {
    recordGeminiError('moderation', err);
    return { allowed: true, reason: 'Approved' };
  }
}

export function buildMatchFactContext(match: MatchRecord, recentBalls: BallRecord[]) {
  const currentInnings: InningsState =
    match.inningsState[match.currentInnings] || match.inningsState[1];
  const innings1 = match.inningsState[1];
  const totalBallsInInnings = match.maxOvers * 6;
  const ballsRemaining =
    match.currentInnings === 2 ? Math.max(0, totalBallsInInnings - currentInnings.legalBalls) : null;
  const runsRemaining =
    match.currentInnings === 2 && match.target !== null
      ? Math.max(0, match.target - currentInnings.score)
      : null;
  const requiredRunRate =
    runsRemaining !== null && ballsRemaining !== null
      ? calculateRequiredRunRate(runsRemaining, ballsRemaining)
      : null;

  const allBatters = [
    ...innings1.batters.map((b) => ({ ...b, innings: 1, team: innings1.battingTeam })),
    ...(match.inningsState[2]
      ? match.inningsState[2].batters.map((b) => ({
          ...b,
          innings: 2,
          team: match.inningsState[2]!.battingTeam,
        }))
      : []),
  ];

  const allBowlers = [
    ...innings1.bowlers.map((b) => ({ ...b, innings: 1, team: innings1.bowlingTeam })),
    ...(match.inningsState[2]
      ? match.inningsState[2].bowlers.map((b) => ({
          ...b,
          innings: 2,
          team: match.inningsState[2]!.bowlingTeam,
        }))
      : []),
  ];

  const topScorer = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null;
  const topWicketTaker =
    [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0] || null;

  const strikerStats = currentInnings.batters.find((b) => b.name === currentInnings.striker) || null;
  const nonStrikerStats =
    currentInnings.batters.find((b) => b.name === currentInnings.nonStriker) || null;
  const bowlerStats =
    currentInnings.bowlers.find((b) => b.name === currentInnings.currentBowler) || null;

  const currentMatchBalls = recentBalls.filter((b) => b.matchNumber === match.matchNumber);
  const lastOverNum =
    currentInnings.legalBalls >= 6 ? Math.floor((currentInnings.legalBalls - 1) / 6) + 1 : 1;
  const lastOverBalls = currentMatchBalls
    .filter((b) => b.innings === match.currentInnings && b.over === lastOverNum)
    .map((b) => ({
      ball: b.displayOver,
      batter: b.batter,
      bowler: b.bowler,
      label: b.label,
      runs: b.runs,
      wicket: b.wicket.fallen ? b.wicket.kind || 'out' : null,
    }));

  return {
    matchId: match.id,
    title: match.title,
    status: match.status,
    venue: `${match.venue}, ${match.city}`,
    currentInnings: match.currentInnings,
    battingTeam: currentInnings.battingTeam,
    bowlingTeam: currentInnings.bowlingTeam,
    score: `${currentInnings.score}/${currentInnings.wickets}`,
    overs: currentInnings.overs,
    currentRunRate: currentInnings.runRate,
    target: match.target,
    runsRemaining,
    ballsRemaining,
    requiredRunRate,
    resultText: match.resultText,
    toss: match.toss,
    innings1Summary: {
      team: innings1.battingTeam,
      score: `${innings1.score}/${innings1.wickets}`,
      overs: innings1.overs,
      runRate: innings1.runRate,
    },
    striker: strikerStats,
    nonStriker: nonStrikerStats,
    currentBowler: bowlerStats,
    partnership: {
      runs: currentInnings.partnershipRuns,
      balls: currentInnings.partnershipBalls,
    },
    topScorer: topScorer && topScorer.runs > 0 ? topScorer : null,
    topWicketTaker: topWicketTaker && topWicketTaker.wickets > 0 ? topWicketTaker : null,
    bestEconomyBowler:
      [...allBowlers]
        .filter((b) => b.legalBalls >= 6)
        .sort((a, b) => a.economy - b.economy || b.wickets - a.wickets)[0] || null,
    allBatters,
    allBowlers,
    lastOver: {
      overNumber: lastOverNum,
      balls: lastOverBalls,
      totalRuns: currentInnings.overRuns[lastOverNum - 1] ?? null,
    },
    totalBallsRecorded: currentMatchBalls.length,
  };
}

const NO_DATA_ANSWER = "I don't have enough match data to answer that question yet.";

function deterministicMatchAnswer(
  question: string,
  ctx: ReturnType<typeof buildMatchFactContext>
): string {
  const q = question.toLowerCase();

  if (ctx.totalBallsRecorded === 0 && ctx.status !== 'completed') {
    return NO_DATA_ANSWER;
  }

  // Strictly refuse non-match / unavailable data questions
  if (
    /\b(weather|humidity|rain|temperature|ticket|price|salary|coach|umpire|referee|forecast|crowd size|attendance|world cup|previous season|history|head to head|pitch report|speed|kmph|mph)\b/i.test(
      q
    )
  ) {
    return NO_DATA_ANSWER;
  }

  if (q.includes('top scorer') || q.includes('most runs') || q.includes('highest scorer')) {
    if (!ctx.topScorer) return NO_DATA_ANSWER;
    return `${ctx.topScorer.name} (${ctx.topScorer.team}) is the top scorer with ${ctx.topScorer.runs} runs off ${ctx.topScorer.balls} balls (${ctx.topScorer.fours} fours, ${ctx.topScorer.sixes} sixes).`;
  }

  if (q.includes('most wicket') || q.includes('leading wicket') || q.includes('best bowler') || q.includes('best figure')) {
    if (!ctx.topWicketTaker) return NO_DATA_ANSWER;
    return `${ctx.topWicketTaker.name} (${ctx.topWicketTaker.team}) leads the bowling with ${ctx.topWicketTaker.wickets}/${ctx.topWicketTaker.runs} in ${ctx.topWicketTaker.overs} overs (Econ ${ctx.topWicketTaker.economy}).`;
  }

  if (q.includes('required') && (q.includes('run') || q.includes('win'))) {
    if (ctx.currentInnings === 2 && ctx.runsRemaining !== null && ctx.ballsRemaining !== null) {
      return `${ctx.battingTeam} need ${ctx.runsRemaining} runs from ${ctx.ballsRemaining} balls (RRR ${ctx.requiredRunRate?.toFixed(2)}) to chase down ${ctx.target}.`;
    }
    return `It is currently the first innings (${ctx.battingTeam} ${ctx.score} in ${ctx.overs} overs), so a target has not been set yet.`;
  }

  if (q.includes('run rate') || q.includes('crr')) {
    return `The current run rate is ${ctx.currentRunRate.toFixed(2)} with ${ctx.battingTeam} at ${ctx.score} after ${ctx.overs} overs.`;
  }

  if (q.includes('current batter') || q.includes('striker') || q.includes('on strike')) {
    if (!ctx.striker) return NO_DATA_ANSWER;
    const ns = ctx.nonStriker ? ` alongside ${ctx.nonStriker.name} (${ctx.nonStriker.runs}* off ${ctx.nonStriker.balls})` : '';
    return `${ctx.striker.name} is on strike with ${ctx.striker.runs} runs off ${ctx.striker.balls} balls (SR ${ctx.striker.strikeRate})${ns}.`;
  }

  if (q.includes('bowler') || q.includes('bowling')) {
    if (!ctx.currentBowler) return NO_DATA_ANSWER;
    return `${ctx.currentBowler.name} is currently bowling with figures of ${ctx.currentBowler.wickets}/${ctx.currentBowler.runs} in ${ctx.currentBowler.overs} overs (Econ ${ctx.currentBowler.economy}).`;
  }

  if (q.includes('partnership')) {
    return `The current partnership is ${ctx.partnership.runs} runs off ${ctx.partnership.balls} balls.`;
  }

  if (q.includes('last over')) {
    if (!ctx.lastOver.balls.length) return NO_DATA_ANSWER;
    const seq = ctx.lastOver.balls.map((b) => b.label).join(' ');
    const runs = ctx.lastOver.balls.reduce((acc, b) => acc + b.runs, 0);
    return `In over ${ctx.lastOver.overNumber}, ${runs} runs were scored: [${seq}].`;
  }

  if (q.includes('venue') || q.includes('where')) {
    return `This match is being played at ${ctx.venue}.`;
  }

  if (q.includes('toss')) {
    return ctx.toss || NO_DATA_ANSWER;
  }

  if (q.includes('summar') || q.includes('status') || q.includes('score') || q.includes('who is winning')) {
    const chase =
      ctx.currentInnings === 2 && ctx.runsRemaining !== null
        ? ` Target is ${ctx.target}; ${ctx.runsRemaining} needed from ${ctx.ballsRemaining} balls.`
        : '';
    const top = ctx.topScorer ? ` Top scorer so far: ${ctx.topScorer.name} (${ctx.topScorer.runs}* off ${ctx.topScorer.balls}).` : '';
    return `${ctx.battingTeam} are ${ctx.score} in ${ctx.overs} overs (CRR ${ctx.currentRunRate.toFixed(2)}).${chase}${top}`;
  }

  // Fallback check if user asks about a specific player in the current scorecard
  const matchedBatter = ctx.allBatters.find((b) =>
    q.includes(b.name.toLowerCase()) || q.includes(b.name.split(' ')[0].toLowerCase())
  );
  if (matchedBatter) {
    return `${matchedBatter.name} (${matchedBatter.team}) has scored ${matchedBatter.runs} runs off ${matchedBatter.balls} balls (SR ${matchedBatter.strikeRate}, ${matchedBatter.out ? matchedBatter.dismissal : 'not out'}).`;
  }

  const matchedBowler = ctx.allBowlers.find((b) =>
    q.includes(b.name.toLowerCase()) || q.includes(b.name.split(' ')[0].toLowerCase())
  );
  if (matchedBowler) {
    return `${matchedBowler.name} (${matchedBowler.team}) has figures of ${matchedBowler.wickets}/${matchedBowler.runs} in ${matchedBowler.overs} overs (Econ ${matchedBowler.economy}).`;
  }

  return NO_DATA_ANSWER;
}

export async function answerMatchQuestion(
  question: string,
  match: MatchRecord,
  recentBalls: BallRecord[]
): Promise<string> {
  const ctx = buildMatchFactContext(match, recentBalls);

  if (!isGeminiAvailable()) {
    return deterministicMatchAnswer(question, ctx);
  }

  try {
    const interaction = await Promise.race([
      ai!.interactions.create({
        model: MODEL_NAME,
        system_instruction: [
          'You are Krikbuzz Live, an accurate cricket match analyst.',
          'Answer ONLY using the exact verified match data JSON provided below.',
          'Never invent scores, player statistics, venues, weather, or external history.',
          `If the requested statistic or fact is not present in the JSON (or is null/empty), respond EXACTLY with: "${NO_DATA_ANSWER}"`,
          'Keep answers concise (1 to 3 short sentences), clear, and cricket-friendly.',
        ].join(' '),
        input: `Verified match data JSON:\n${JSON.stringify(ctx)}\n\nFan question: ${question}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('ask-timeout')), 6000)
      ),
    ]);

    recordGeminiSuccess();
    const answer = interaction.output_text?.trim();
    if (!answer) return deterministicMatchAnswer(question, ctx);
    return answer;
  } catch (err) {
    recordGeminiError('ask', err);
    return deterministicMatchAnswer(question, ctx);
  }
}

export async function generateInningsSummary(
  match: MatchRecord,
  inningsState: InningsState
): Promise<{ summary: string; highlights: string[] }> {
  const topBatter = [...inningsState.batters].sort((a, b) => b.runs - a.runs)[0];
  const topBowler = [...inningsState.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];

  const fallback = {
    summary: `${inningsState.battingTeam} finished on ${inningsState.score}/${inningsState.wickets} in ${inningsState.overs} overs (RR ${inningsState.runRate.toFixed(2)}).`,
    highlights: [
      topBatter ? `${topBatter.name} led the batting with ${topBatter.runs} off ${topBatter.balls} balls.` : 'Solid collective batting effort across the innings.',
      topBowler ? `${topBowler.name} returned figures of ${topBowler.wickets}/${topBowler.runs} in ${topBowler.overs} overs.` : 'Disciplined bowling kept scoring in check.',
      `${inningsState.extras} extra runs conceded across ${inningsState.overs} overs.`,
    ],
  };

  if (!isGeminiAvailable()) return fallback;

  try {
    const interaction = await Promise.race([
      ai!.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'Summarize this completed cricket innings with one crisp summary sentence and exactly 3 concise bullet highlights strictly from the provided JSON. Never invent stats.',
        input: JSON.stringify({
          battingTeam: inningsState.battingTeam,
          bowlingTeam: inningsState.bowlingTeam,
          score: `${inningsState.score}/${inningsState.wickets}`,
          overs: inningsState.overs,
          runRate: inningsState.runRate,
          extras: inningsState.extras,
          topBatter,
          topBowler,
          overRuns: inningsState.overRuns,
        }),
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              highlights: { type: 'array', items: { type: 'string' } },
            },
            required: ['summary', 'highlights'],
          },
        },
        store: false,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('summary-timeout')), 4000)
      ),
    ]);

    recordGeminiSuccess();
    const raw = interaction.output_text?.trim();
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { summary?: string; highlights?: string[] };
    if (parsed.summary && Array.isArray(parsed.highlights) && parsed.highlights.length >= 1) {
      return {
        summary: parsed.summary,
        highlights: parsed.highlights.slice(0, 3),
      };
    }
    return fallback;
  } catch (err) {
    recordGeminiError('innings_summary', err);
    return fallback;
  }
}

export async function generateMatchInsight(
  match: MatchRecord,
  recentBalls: BallRecord[]
): Promise<string> {
  const ctx = buildMatchFactContext(match, recentBalls);
  const fallback =
    ctx.totalBallsRecorded === 0
      ? 'Match is underway. Stay tuned for live run-rate momentum and key matchup insights after the opening deliveries.'
      : ctx.currentInnings === 2 && ctx.runsRemaining !== null
        ? `${ctx.battingTeam} need ${ctx.runsRemaining} runs from ${ctx.ballsRemaining} balls (RRR ${ctx.requiredRunRate?.toFixed(2)}) vs current rate ${ctx.currentRunRate.toFixed(2)}.`
        : `${ctx.battingTeam} are scoring at ${ctx.currentRunRate.toFixed(2)} an over (${ctx.score}). ${ctx.striker ? `${ctx.striker.name} is anchoring the crease on ${ctx.striker.runs} (${ctx.striker.balls}).` : ''}`.trim();

  if (!isGeminiAvailable() || ctx.totalBallsRecorded < 2) return fallback;

  try {
    const interaction = await Promise.race([
      ai!.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'Write one crisp, sharp broadcast tactical insight (max 24 words) based ONLY on the cricket match snapshot JSON. Never invent facts.',
        input: JSON.stringify({
          battingTeam: ctx.battingTeam,
          score: ctx.score,
          overs: ctx.overs,
          crr: ctx.currentRunRate,
          rrr: ctx.requiredRunRate,
          runsRemaining: ctx.runsRemaining,
          ballsRemaining: ctx.ballsRemaining,
          partnership: ctx.partnership,
          striker: ctx.striker,
          bowler: ctx.currentBowler,
          lastOver: ctx.lastOver,
        }),
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('insight-timeout')), 3500)
      ),
    ]);
    recordGeminiSuccess();
    const text = interaction.output_text?.trim();
    return text ? sanitizeOneLine(text, 200) : fallback;
  } catch (err) {
    recordGeminiError('insight', err);
    return fallback;
  }
}
