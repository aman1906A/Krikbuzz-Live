import { store } from '../db/store.ts';
import { createFreshInningsState } from '../db/seedData.ts';
import { BallRecord, InningsState, MatchRecord } from '../db/types.ts';
import {
  calculateEconomy,
  calculateRequiredRunRate,
  calculateRunRate,
  calculateStrikeRate,
  formatOvers,
  getNextPredictableOver,
  scorePrediction,
} from '../services/matchMath.ts';
import {
  generateBallCommentary,
  generateFallbackCommentary,
  generateInningsSummary,
} from '../services/aiService.ts';
import { wsHub } from '../websocket/wsServer.ts';

const TICK_INTERVAL_MS = 2800; // Strictly < 3s (at least one delivery every 3 seconds)

interface SimulatedOutcome {
  extraType: 'none' | 'wide' | 'noball';
  extraRuns: number;
  batRuns: number;
  isWicket: boolean;
  wicketKind?: 'caught' | 'bowled' | 'lbw' | 'run out' | 'stumped';
}

function rollDeliveryOutcome(isFreeHit: boolean, currentOver: number, maxOvers: number): SimulatedOutcome {
  const r = Math.random();
  const isDeathOvers = currentOver >= maxOvers - 3;

  // Wides (~5%)
  if (r < 0.045) {
    return { extraType: 'wide', extraRuns: 1, batRuns: 0, isWicket: false };
  }
  if (r < 0.052) {
    return { extraType: 'wide', extraRuns: 5, batRuns: 0, isWicket: false };
  }
  // No-ball (~2.5%)
  if (r < 0.077) {
    const bonus = Math.random() < 0.35 ? 4 : Math.random() < 0.65 ? 1 : 0;
    return { extraType: 'noball', extraRuns: 1, batRuns: bonus, isWicket: false };
  }

  // Wicket (~5.5%, skipped on free hit except run out)
  const wicketThreshold = isDeathOvers ? 0.145 : 0.125;
  if (r < wicketThreshold && !isFreeHit) {
    const kinds: Array<'caught' | 'bowled' | 'lbw' | 'run out' | 'stumped'> = [
      'caught',
      'caught',
      'caught',
      'bowled',
      'lbw',
      'run out',
      'stumped',
    ];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    return { extraType: 'none', extraRuns: 0, batRuns: 0, isWicket: true, wicketKind: kind };
  }

  // Scoring shots
  const s = Math.random();
  if (isDeathOvers) {
    if (s < 0.22) return { extraType: 'none', extraRuns: 0, batRuns: 0, isWicket: false };
    if (s < 0.52) return { extraType: 'none', extraRuns: 0, batRuns: 1, isWicket: false };
    if (s < 0.66) return { extraType: 'none', extraRuns: 0, batRuns: 2, isWicket: false };
    if (s < 0.70) return { extraType: 'none', extraRuns: 0, batRuns: 3, isWicket: false };
    if (s < 0.87) return { extraType: 'none', extraRuns: 0, batRuns: 4, isWicket: false };
    return { extraType: 'none', extraRuns: 0, batRuns: 6, isWicket: false };
  }

  if (s < 0.30) return { extraType: 'none', extraRuns: 0, batRuns: 0, isWicket: false };
  if (s < 0.64) return { extraType: 'none', extraRuns: 0, batRuns: 1, isWicket: false };
  if (s < 0.76) return { extraType: 'none', extraRuns: 0, batRuns: 2, isWicket: false };
  if (s < 0.79) return { extraType: 'none', extraRuns: 0, batRuns: 3, isWicket: false };
  if (s < 0.92) return { extraType: 'none', extraRuns: 0, batRuns: 4, isWicket: false };
  return { extraType: 'none', extraRuns: 0, batRuns: 6, isWicket: false };
}

class BallSimulator {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private processing = false;
  private matchId = 'demo';
  private freeHitNext = false;
  private pauseTicksRemaining = 0;

  public isRunning(): boolean {
    return this.running;
  }

  public start(): void {
    // Strictly prevent duplicate simulators across imports or repeated calls
    const globalFlag = globalThis as unknown as { __krikbuzzSimulatorActive?: boolean };
    if (this.running && this.timer) return;
    if (globalFlag.__krikbuzzSimulatorActive && this.timer) return;
    globalFlag.__krikbuzzSimulatorActive = true;
    this.running = true;
    this.timer = setInterval(() => {
      void this.tick();
    }, TICK_INTERVAL_MS);
    console.log(`[Simulator] Started live ball simulator for "${this.matchId}" every ${TICK_INTERVAL_MS}ms`);
  }

  public pause(): void {
    const globalFlag = globalThis as unknown as { __krikbuzzSimulatorActive?: boolean };
    globalFlag.__krikbuzzSimulatorActive = false;
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    console.log('[Simulator] Paused live ball simulator');
  }

  private async tick(): Promise<void> {
    if (!this.running || this.processing) return;
    this.processing = true;
    try {
      await this.stepInternal(false);
    } catch (err) {
      console.error('[Simulator] Tick error:', err);
    } finally {
      this.processing = false;
    }
  }

  public async triggerSingleBall(matchId = 'demo'): Promise<{
    ball: BallRecord | null;
    match: MatchRecord | null;
  }> {
    this.matchId = matchId;
    if (this.processing) {
      const m = await store.getMatch(matchId);
      return { ball: null, match: m };
    }
    this.processing = true;
    try {
      return await this.stepInternal(true);
    } finally {
      this.processing = false;
    }
  }

  public async resetMatch(matchId = 'demo'): Promise<MatchRecord | null> {
    const match = await store.getMatch(matchId);
    if (!match) return null;
    this.freeHitNext = false;
    this.pauseTicksRemaining = 0;
    const updated: MatchRecord = {
      ...match,
      matchNumber: match.matchNumber + 1,
      status: 'live',
      currentInnings: 1,
      target: null,
      resultText: '',
      inningsState: {
        1: createFreshInningsState(1, match.teams[0], match.teams[1]),
        2: null,
      },
      // Preserve lastSeq monotonically so recovery never collides!
      updatedAt: new Date().toISOString(),
    };
    await store.saveMatch(updated);
    this.broadcastMatchState(updated);
    return updated;
  }

  private async stepInternal(forceImmediate: boolean): Promise<{
    ball: BallRecord | null;
    match: MatchRecord | null;
  }> {
    const match = await store.getMatch(this.matchId);
    if (!match) return { ball: null, match: null };

    // Handle brief innings break or post-match loop pause gracefully
    if (!forceImmediate && this.pauseTicksRemaining > 0) {
      this.pauseTicksRemaining -= 1;
      if (this.pauseTicksRemaining === 0) {
        if (match.status === 'innings_break') {
          await this.beginSecondInnings(match);
        } else if (match.status === 'completed') {
          await this.resetMatch(match.id);
        }
      }
      return { ball: null, match };
    }

    if (match.status === 'innings_break') {
      const updated = await this.beginSecondInnings(match);
      return { ball: null, match: updated };
    }
    if (match.status === 'completed') {
      const updated = await this.resetMatch(match.id);
      return { ball: null, match: updated };
    }

    const inningsNum = match.currentInnings;
    const state: InningsState =
      match.inningsState[inningsNum] ||
      createFreshInningsState(
        inningsNum,
        inningsNum === 1 ? match.teams[0] : match.teams[1],
        inningsNum === 1 ? match.teams[1] : match.teams[0]
      );

    const battingTeamInfo = inningsNum === 1 ? match.teams[0] : match.teams[1];
    const bowlingTeamInfo = inningsNum === 1 ? match.teams[1] : match.teams[0];

    const overIndex = Math.floor(state.legalBalls / 6); // 0-based
    const currentOverNumber = overIndex + 1;
    const legalBallsBefore = state.legalBalls;

    const outcome = rollDeliveryOutcome(this.freeHitNext, currentOverNumber, match.maxOvers);
    const isLegal = outcome.extraType === 'none';
    const totalRunsOnBall = outcome.extraRuns + outcome.batRuns;

    // Ensure striker/bowler records exist
    const ensureBatter = (name: string) => {
      let b = state.batters.find((x) => x.name === name);
      if (!b) {
        b = {
          name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          strikeRate: 0,
          out: false,
          dismissal: 'not out',
          battingOrder: state.batters.length + 1,
        };
        state.batters.push(b);
      }
      return b;
    };

    const ensureBowler = (name: string) => {
      let bw = state.bowlers.find((x) => x.name === name);
      if (!bw) {
        bw = {
          name,
          legalBalls: 0,
          overs: '0.0',
          maidens: 0,
          runs: 0,
          wickets: 0,
          wides: 0,
          noBalls: 0,
          economy: 0,
          currentOverRuns: 0,
        };
        state.bowlers.push(bw);
      }
      return bw;
    };

    const striker = ensureBatter(state.striker);
    const bowler = ensureBowler(state.currentBowler);
    const nonStrikerName = state.nonStriker;

    // Update team & bowler accounting
    state.score += totalRunsOnBall;
    state.extras += outcome.extraRuns;
    bowler.runs += totalRunsOnBall;
    bowler.currentOverRuns += totalRunsOnBall;
    state.overRuns[overIndex] = (state.overRuns[overIndex] || 0) + totalRunsOnBall;

    if (outcome.extraType === 'wide') {
      bowler.wides += 1;
      state.partnershipRuns += totalRunsOnBall;
      // In official cricket, a free hit carries over if the delivery is a wide.
    } else if (outcome.extraType === 'noball') {
      bowler.noBalls += 1;
      striker.runs += outcome.batRuns;
      striker.balls += 1;
      if (outcome.batRuns === 4) striker.fours += 1;
      if (outcome.batRuns === 6) striker.sixes += 1;
      state.partnershipRuns += totalRunsOnBall;
      this.freeHitNext = true;
    } else {
      // Legal delivery
      state.legalBalls += 1;
      bowler.legalBalls += 1;
      striker.balls += 1;
      state.partnershipBalls += 1;
      this.freeHitNext = false;

      if (!outcome.isWicket) {
        striker.runs += outcome.batRuns;
        state.partnershipRuns += outcome.batRuns;
        if (outcome.batRuns === 4) striker.fours += 1;
        if (outcome.batRuns === 6) striker.sixes += 1;
      }
    }

    // Handle wicket
    let dismissalFielder: string | undefined;
    if (outcome.isWicket) {
      state.wickets += 1;
      striker.out = true;
      dismissalFielder =
        bowlingTeamInfo.players[Math.floor(Math.random() * bowlingTeamInfo.players.length)];
      if (outcome.wicketKind === 'caught') {
        striker.dismissal = `c ${dismissalFielder} b ${bowler.name}`;
        bowler.wickets += 1;
      } else if (outcome.wicketKind === 'bowled') {
        striker.dismissal = `b ${bowler.name}`;
        bowler.wickets += 1;
      } else if (outcome.wicketKind === 'lbw') {
        striker.dismissal = `lbw b ${bowler.name}`;
        bowler.wickets += 1;
      } else if (outcome.wicketKind === 'stumped') {
        striker.dismissal = `st wk b ${bowler.name}`;
        bowler.wickets += 1;
      } else {
        striker.dismissal = `run out (${dismissalFielder})`;
      }
    }

    striker.strikeRate = calculateStrikeRate(striker.runs, striker.balls);
    state.overs = formatOvers(state.legalBalls);
    state.runRate = calculateRunRate(state.score, state.legalBalls);
    bowler.overs = formatOvers(bowler.legalBalls);
    bowler.economy = calculateEconomy(bowler.runs, bowler.legalBalls);

    // Build label
    let label = String(outcome.batRuns);
    if (outcome.isWicket) label = 'W';
    else if (outcome.extraType === 'wide') label = outcome.extraRuns > 1 ? `${outcome.extraRuns}wd` : 'wd';
    else if (outcome.extraType === 'noball') label = outcome.batRuns > 0 ? `${totalRunsOnBall}nb` : 'nb';

    // Strictly monotonic sequence number
    const nextSeq = match.lastSeq + 1;
    const ballInOver = (legalBallsBefore % 6) + 1;
    // Display 0.1..0.6 for over 1 deliveries (team scoreboard state.overs still shows 1.0 after 6th ball)
    const displayOver = `${Math.floor(legalBallsBefore / 6)}.${ballInOver}`;

    const ball: BallRecord = {
      matchId: match.id,
      seq: nextSeq,
      matchNumber: match.matchNumber,
      innings: inningsNum,
      over: currentOverNumber,
      ball: ballInOver,
      displayOver,
      batter: striker.name,
      nonStriker: nonStrikerName,
      bowler: bowler.name,
      batRuns: outcome.batRuns,
      runs: totalRunsOnBall,
      extras: { type: outcome.extraType, runs: outcome.extraRuns },
      wicket: outcome.isWicket
        ? {
            fallen: true,
            kind: outcome.wicketKind,
            playerOut: striker.name,
            fielder: dismissalFielder,
          }
        : { fallen: false },
      totalScore: state.score,
      totalWickets: state.wickets,
      label,
      commentary: '',
      commentarySource: 'fallback',
      createdAt: new Date().toISOString(),
    };

    // Instant deterministic commentary so ball arrives immediately with readable text
    ball.commentary = generateFallbackCommentary(ball);

    // Advance strike & next batter after building ball record
    if (outcome.isWicket && state.wickets < 10) {
      const nextPlayer = battingTeamInfo.players[state.nextBatterIndex];
      state.nextBatterIndex += 1;
      if (nextPlayer) {
        ensureBatter(nextPlayer);
        state.striker = nextPlayer;
      }
      state.partnershipRuns = 0;
      state.partnershipBalls = 0;
    } else if (outcome.batRuns % 2 === 1) {
      const temp = state.striker;
      state.striker = state.nonStriker;
      state.nonStriker = temp;
    }

    const overCompleted = isLegal && state.legalBalls > 0 && state.legalBalls % 6 === 0;
    if (overCompleted) {
      if (bowler.currentOverRuns === 0) {
        bowler.maidens += 1;
      }
      bowler.currentOverRuns = 0;

      // Rotate strike at end of over
      const temp = state.striker;
      state.striker = state.nonStriker;
      state.nonStriker = temp;

      // Choose next bowler (different from previous)
      const candidates = bowlingTeamInfo.bowlers.filter((n) => n !== bowler.name);
      state.previousBowler = bowler.name;
      const nextBowlerName =
        candidates[Math.floor(state.legalBalls / 6) % candidates.length] || bowlingTeamInfo.bowlers[0];
      state.currentBowler = nextBowlerName;
      ensureBowler(nextBowlerName);
    }

    // Save updated match + ball FIRST (atomic persistence before WebSocket broadcast)
    match.lastSeq = nextSeq;
    match.inningsState[inningsNum] = state;

    // Check innings / match completion
    const targetReached =
      inningsNum === 2 && match.target !== null && state.score >= match.target;
    const allOut = state.wickets >= 10;
    const oversDone = state.legalBalls >= match.maxOvers * 6;

    let inningsEndedSummaryToRun: InningsState | null = null;

    if (inningsNum === 1 && (allOut || oversDone)) {
      match.target = state.score + 1;
      match.status = 'innings_break';
      match.resultText = `${battingTeamInfo.name} posted ${state.score}/${state.wickets}. Target for ${bowlingTeamInfo.name}: ${match.target}.`;
      this.pauseTicksRemaining = 3; // ~8.4s break before Innings 2 starts
      inningsEndedSummaryToRun = structuredClone(state);
    } else if (inningsNum === 2 && (targetReached || allOut || oversDone)) {
      match.status = 'completed';
      const inn1 = match.inningsState[1];
      if (targetReached) {
        const wktsLeft = 10 - state.wickets;
        const ballsLeft = match.maxOvers * 6 - state.legalBalls;
        match.resultText = `${battingTeamInfo.name} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'} (${ballsLeft} balls remaining)`;
      } else if (state.score === inn1.score) {
        match.resultText = 'Match Tied! Super momentum from both sides.';
      } else {
        const runMargin = inn1.score - state.score;
        match.resultText = `${bowlingTeamInfo.name} won by ${runMargin} run${runMargin === 1 ? '' : 's'}`;
      }
      this.pauseTicksRemaining = 4; // ~11s celebration before fresh match loops
      inningsEndedSummaryToRun = structuredClone(state);
    } else {
      match.status = 'live';
    }

    await store.saveBall(ball);
    await store.saveMatch(match);

    // 1. Broadcast live ball immediately (ZERO AI delay!)
    wsHub.broadcastBall(match.id, ball);
    this.broadcastMatchState(match);

    // 2. Score predictions immediately when over completes
    if (overCompleted) {
      const completedOver = Math.floor(state.legalBalls / 6);
      const totalRunsInOver = state.overRuns[completedOver - 1] ?? 0;
      await this.scoreOverPredictions(match.id, match.matchNumber, inningsNum, completedOver, totalRunsInOver);
    }

    // 3. Generate AI commentary ASYNCHRONOUSLY without delaying scoreboard or WS ball event
    void (async () => {
      try {
        const aiResult = await generateBallCommentary(ball);
        if (aiResult.source === 'ai') {
          await store.updateBallCommentary(match.id, ball.seq, aiResult.commentary, 'ai');
          wsHub.broadcast(match.id, {
            type: 'commentary',
            seq: ball.seq,
            matchId: match.id,
            data: { seq: ball.seq, commentary: aiResult.commentary, source: 'ai' },
          });
        }
      } catch {
        // Fallback commentary is already stored and broadcasted
      }
    })();

    // 4. Generate AI innings summary asynchronously when innings ends
    if (inningsEndedSummaryToRun) {
      const capturedInnings = inningsEndedSummaryToRun;
      const capturedMatch = structuredClone(match);
      void (async () => {
        const summaryData = await generateInningsSummary(capturedMatch, capturedInnings);
        const currentMatch = await store.getMatch(capturedMatch.id);
        if (!currentMatch) return;
        const summaryRecord = {
          matchNumber: capturedMatch.matchNumber,
          innings: capturedInnings.innings,
          battingTeam: capturedInnings.battingTeam,
          bowlingTeam: capturedInnings.bowlingTeam,
          score: capturedInnings.score,
          wickets: capturedInnings.wickets,
          overs: capturedInnings.overs,
          summary: summaryData.summary,
          highlights: summaryData.highlights,
          createdAt: new Date().toISOString(),
        };
        currentMatch.inningsSummaries = [summaryRecord, ...currentMatch.inningsSummaries].slice(0, 10);
        await store.saveMatch(currentMatch);
        wsHub.broadcast(currentMatch.id, {
          type: 'innings_summary',
          matchId: currentMatch.id,
          data: summaryRecord,
        });
      })();
    }

    return { ball, match };
  }

  private async beginSecondInnings(match: MatchRecord): Promise<MatchRecord> {
    this.freeHitNext = false;
    match.currentInnings = 2;
    match.status = 'live';
    match.inningsState[2] = createFreshInningsState(2, match.teams[1], match.teams[0]);
    await store.saveMatch(match);
    this.broadcastMatchState(match);
    return match;
  }

  private async scoreOverPredictions(
    matchId: string,
    matchNumber: number,
    innings: 1 | 2,
    completedOver: number,
    totalRuns: number
  ): Promise<void> {
    const pending = await store.getPendingPredictionsForOver(matchId, matchNumber, innings, completedOver);
    if (pending.length === 0) return;

    let actualBucket = '0-5';
    for (const pred of pending) {
      const scored = scorePrediction(pred.bucket, totalRuns);
      actualBucket = scored.actualBucket;
      pred.actualRuns = totalRuns;
      pred.actualBucket = scored.actualBucket;
      pred.points = scored.points;
      pred.status = 'scored';
      await store.updatePrediction(pred);
    }

    wsHub.broadcast(matchId, {
      type: 'prediction_result',
      matchId,
      data: {
        innings,
        over: completedOver,
        totalRuns,
        bucket: actualBucket,
        scoredCount: pending.length,
      },
    });

    const leaderboard = await store.getLeaderboard(matchId);
    wsHub.broadcast(matchId, {
      type: 'leaderboard',
      matchId,
      data: leaderboard,
    });
  }

  public broadcastMatchState(match: MatchRecord): void {
    const state = match.inningsState[match.currentInnings] || match.inningsState[1];
    const totalBalls = match.maxOvers * 6;
    const ballsRemaining =
      match.currentInnings === 2 ? Math.max(0, totalBalls - state.legalBalls) : null;
    const runsRemaining =
      match.currentInnings === 2 && match.target !== null
        ? Math.max(0, match.target - state.score)
        : null;
    const requiredRunRate =
      runsRemaining !== null && ballsRemaining !== null
        ? calculateRequiredRunRate(runsRemaining, ballsRemaining)
        : null;

    wsHub.broadcast(match.id, {
      type: 'match_state',
      matchId: match.id,
      data: {
        id: match.id,
        status: match.status,
        matchNumber: match.matchNumber,
        currentInnings: match.currentInnings,
        target: match.target,
        runsRemaining,
        ballsRemaining,
        requiredRunRate,
        resultText: match.resultText,
        lastSeq: match.lastSeq,
        inningsState: match.inningsState,
        simulatorRunning: this.running,
        nextPredictableOver: getNextPredictableOver(
          state.legalBalls,
          (state.overRuns[Math.floor(state.legalBalls / 6)] ?? 0) > 0 || state.legalBalls % 6 > 0,
          match.maxOvers
        ),
      },
    });
  }
}

export const ballSimulator = new BallSimulator();
