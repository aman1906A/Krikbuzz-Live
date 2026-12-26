import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import { env } from './config/env.ts';
import { store } from './db/store.ts';
import { apiRouter } from './routes/api.ts';
import { wsHub } from './websocket/wsServer.ts';
import { ballSimulator } from './simulator/ballSimulator.ts';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
// Works identically from backend/server.ts (dev) and dist/server.mjs (production bundle)
const projectRoot = path.resolve(currentDir, '..');
const frontendDir = path.join(projectRoot, 'frontend');

async function bootstrap(): Promise<void> {
  await store.init();

  const app = express();
  app.set('trust proxy', 1);

  // Scoped CORS policy (never wildcard on authenticated routes)
  const allowedOrigins = new Set(
    [
      env.appUrl,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:5173',
    ].filter(Boolean)
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '100kb' }));

  // Basic defensive headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Mount API routes
  app.use('/api', apiRouter);

  // Handle unknown API endpoints cleanly
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Server Error]', err);
    if (res.headersSent) return;
    res.status(500).json({
      error: 'An unexpected server error occurred. Please try again.',
    });
  });

  const httpServer = http.createServer(app);

  // Attach WebSocket server at /ws?matchId=demo&since=0
  wsHub.attach(httpServer);

  if (env.nodeEnv !== 'production') {
    const vite = await createViteServer({
      configFile: path.join(frontendDir, 'vite.config.ts'),
      root: frontendDir,
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(frontendDir, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Start the single backend ball simulator immediately
  ballSimulator.start();

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(`[Krikbuzz Live] Server listening on http://localhost:${env.port} (db: ${store.getMode()})`);
  });

  const shutdown = () => {
    ballSimulator.pause();
    store.flushToFile();
    httpServer.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Krikbuzz Live] Fatal startup error:', err);
  process.exit(1);
});
