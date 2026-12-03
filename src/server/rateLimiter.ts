import type { Request, Response, NextFunction } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
}

export function createRateLimiter(options?: Partial<RateLimitOptions>) {
  const positiveInteger = (value: number, fallback: number, max: number) =>
    Number.isSafeInteger(value) && value > 0 && value <= max ? value : fallback;
  const windowMs = positiveInteger(options?.windowMs ?? Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000), 60_000, 86_400_000);
  const maxRequests = positiveInteger(options?.maxRequests ?? Number(process.env.RATE_LIMIT_MAX || 30), 30, 1000);
  const maxTrackedClients = 10_000;

  const hits = new Map<string, number[]>();

  // Periodic cleanup to keep memory bounded
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, active);
      }
    }
  }, Math.max(30_000, windowMs));
  cleanupTimer.unref?.();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;

    // Preserve active limits instead of evicting clients who could then bypass them.
    if (!hits.has(clientIp) && hits.size >= maxTrackedClients) {
      const retryAfterSeconds = Math.max(1, Math.ceil(windowMs / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: 'Server request capacity reached. Please retry later.', retryAfterSeconds });
      return;
    }
    const existing = (hits.get(clientIp) ?? []).filter((ts) => ts > cutoff);
    if (existing.length >= maxRequests) {
      const oldest = existing[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before trying again.',
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    existing.push(now);
    hits.set(clientIp, existing);
    next();
  };
}
