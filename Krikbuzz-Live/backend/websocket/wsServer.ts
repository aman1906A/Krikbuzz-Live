import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { URL } from 'url';
import { store } from '../db/store.ts';
import { BallRecord } from '../db/types.ts';

interface TrackedClient {
  socket: WebSocket;
  matchId: string;
  isAlive: boolean;
  syncing: boolean;
  pendingBuffer: WsOutboundMessage[];
}

export interface WsOutboundMessage {
  type:
    | 'ball'
    | 'commentary'
    | 'chat'
    | 'prediction_result'
    | 'leaderboard'
    | 'match_state'
    | 'innings_summary'
    | 'presence'
    | 'connected';
  seq?: number;
  matchId: string;
  data: unknown;
}

class MatchWebSocketHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<TrackedClient>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  public attach(server: http.Server): void {
    if (this.wss) return;

    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', async (socket, req) => {
      const parsed = new URL(req.url || '/ws', 'http://localhost');
      const matchId = (parsed.searchParams.get('matchId') || 'demo').trim() || 'demo';
      const sinceRaw = parsed.searchParams.get('since');
      const since =
        sinceRaw !== null ? Math.max(0, Number.parseInt(sinceRaw, 10) || 0) : null;

      const client: TrackedClient = {
        socket,
        matchId,
        isAlive: true,
        syncing: since !== null,
        pendingBuffer: [],
      };
      this.clients.add(client);

      socket.on('pong', () => {
        client.isAlive = true;
      });

      socket.on('close', () => {
        this.clients.delete(client);
        this.broadcastPresence(matchId);
      });

      socket.on('error', () => {
        this.clients.delete(client);
      });

      socket.on('message', async (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as {
            type?: string;
            since?: number;
            matchId?: string;
          };
          if (msg.type === 'sync' && typeof msg.since === 'number') {
            const targetMatch = msg.matchId || client.matchId;
            await this.replayMissedBalls(client, targetMatch, Math.max(0, msg.since));
          } else if (msg.type === 'ping') {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'pong' }));
            }
          }
        } catch {
          // Ignore malformed client frames
        }
      });

      // Confirm connection immediately
      this.sendToClient(client, {
        type: 'connected',
        matchId,
        data: { viewers: this.getViewerCount(matchId) },
      });

      // Strictly ordered, gap-free, duplicate-free sequence recovery:
      // Live broadcasts arriving during async DB replay are buffered and flushed AFTER replay.
      if (since !== null) {
        await this.replayMissedBalls(client, matchId, since);
      }

      this.broadcastPresence(matchId);
    });

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients) {
        if (!client.isAlive) {
          client.socket.terminate();
          this.clients.delete(client);
          continue;
        }
        client.isAlive = false;
        try {
          client.socket.ping();
        } catch {
          this.clients.delete(client);
        }
      }
    }, 30_000);
    this.heartbeatTimer.unref();

    console.log('[WS] WebSocket server attached at /ws');
  }

  private async replayMissedBalls(
    client: TrackedClient,
    matchId: string,
    since: number
  ): Promise<void> {
    client.syncing = true;
    let maxReplayedSeq = since;
    try {
      const missedBalls: BallRecord[] = await store.getBallsSince(matchId, since);
      for (const ball of missedBalls) {
        if (ball.seq > maxReplayedSeq) {
          maxReplayedSeq = ball.seq;
        }
        this.sendToClient(client, {
          type: 'ball',
          seq: ball.seq,
          matchId,
          data: ball,
        });
      }
    } catch (err) {
      console.error('[WS] Failed to replay missed balls:', err);
    } finally {
      // Flush any live events buffered during replay, deduplicating any ball <= maxReplayedSeq
      const queued = client.pendingBuffer;
      client.pendingBuffer = [];
      queued.sort((a, b) => {
        if (a.type === 'ball' && b.type === 'ball') {
          return (a.seq ?? 0) - (b.seq ?? 0);
        }
        return 0;
      });
      for (const event of queued) {
        if (event.type === 'ball' && (event.seq ?? 0) <= maxReplayedSeq) {
          continue;
        }
        if (event.type === 'ball' && (event.seq ?? 0) > maxReplayedSeq) {
          maxReplayedSeq = event.seq ?? maxReplayedSeq;
        }
        this.sendToClient(client, event);
      }
      client.syncing = false;
    }
  }

  public getViewerCount(matchId: string): number {
    let count = 0;
    for (const c of this.clients) {
      if (c.matchId === matchId && c.socket.readyState === WebSocket.OPEN) {
        count += 1;
      }
    }
    return count;
  }

  private sendToClient(client: TrackedClient, payload: WsOutboundMessage): void {
    if (client.socket.readyState !== WebSocket.OPEN) return;
    try {
      client.socket.send(JSON.stringify(payload));
    } catch {
      // Drop broken socket cleanly on close/heartbeat
    }
  }

  public broadcast(matchId: string, payload: WsOutboundMessage): void {
    const serialized = JSON.stringify(payload);
    for (const client of this.clients) {
      if (client.matchId !== matchId || client.socket.readyState !== WebSocket.OPEN) {
        continue;
      }
      if (client.syncing) {
        client.pendingBuffer.push(payload);
        continue;
      }
      try {
        client.socket.send(serialized);
      } catch {
        // Ignore individual socket write errors
      }
    }
  }

  public broadcastBall(matchId: string, ball: BallRecord): void {
    this.broadcast(matchId, {
      type: 'ball',
      seq: ball.seq,
      matchId,
      data: ball,
    });
  }

  public broadcastPresence(matchId: string): void {
    this.broadcast(matchId, {
      type: 'presence',
      matchId,
      data: { viewers: this.getViewerCount(matchId) },
    });
  }
}

export const wsHub = new MatchWebSocketHub();
