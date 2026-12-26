import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth.ts';

interface Bucket {
  timestamps: number[];
}

function createSlidingWindowLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyFn: (req: Request) => string;
  message: string;
}) {
  const buckets = new Map<string, Bucket>();

  // Periodic cleanup to avoid unbounded memory growth
  const cleanup = setInterval(() => {
    const cutoff = Date.now() - options.windowMs * 2;
    for (const [key, bucket] of buckets.entries()) {
      bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
      if (bucket.timestamps.length === 0) buckets.delete(key);
    }
  }, 60_000);
  cleanup.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = options.keyFn(req);
    const bucket = buckets.get(key) || { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < options.windowMs);

    if (bucket.timestamps.length >= options.maxRequests) {
      const oldest = bucket.timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((options.windowMs - (now - oldest)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: options.message,
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(key, bucket);
    next();
  };
}

// Mandatory chat rate limit: max 5 messages per 10 seconds per user
export const chatRateLimiter = createSlidingWindowLimiter({
  windowMs: 10_000,
  maxRequests: 5,
  keyFn: (req) => {
    const authed = req as AuthenticatedRequest;
    return `chat:${authed.user?.sub || req.ip || 'anon'}`;
  },
  message: 'Rate limit exceeded: maximum 5 messages per 10 seconds.',
});

export const authRateLimiter = createSlidingWindowLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyFn: (req) => `auth:${req.ip || 'anon'}`,
  message: 'Too many authentication attempts. Please wait a minute and try again.',
});
