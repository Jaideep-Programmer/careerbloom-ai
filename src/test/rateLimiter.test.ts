import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { createRateLimiter } from '../server/rateLimiter.ts';

function attempt(limiter: ReturnType<typeof createRateLimiter>, ip: string) {
  const next = vi.fn();
  const res = { setHeader: vi.fn(), status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  limiter({ip, socket: {}} as Request, res as unknown as Response, next);
  return {next, ...res};
}

describe('Rate limiter boundaries', () => {
  afterEach(() => vi.useRealTimers());

  it('isolates clients, returns Retry-After, and allows requests after expiry', () => {
    vi.useFakeTimers();
    const limit = createRateLimiter({windowMs: 1000, maxRequests: 2});
    expect(attempt(limit, 'a').next).toHaveBeenCalledOnce();
    expect(attempt(limit, 'a').next).toHaveBeenCalledOnce();
    const blocked = attempt(limit, 'a');
    expect(blocked.next).not.toHaveBeenCalled();
    expect(blocked.status).toHaveBeenCalledWith(429);
    expect(blocked.setHeader).toHaveBeenCalledWith('Retry-After', '1');
    expect(attempt(limit, 'b').next).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000);
    expect(attempt(limit, 'a').next).toHaveBeenCalledOnce();
  });

  it('uses safe defaults for invalid configuration', () => {
    vi.useFakeTimers();
    const limit = createRateLimiter({windowMs: NaN, maxRequests: -1});
    for (let i = 0; i < 30; i++) expect(attempt(limit, 'a').next).toHaveBeenCalledOnce();
    expect(attempt(limit, 'a').status).toHaveBeenCalledWith(429);
  });

  it('bounds the client store without resetting existing clients', () => {
    vi.useFakeTimers();
    const limit = createRateLimiter({windowMs: 1000, maxRequests: 1});
    for (let i = 0; i < 10000; i++) attempt(limit, String(i));
    expect(attempt(limit, 'overflow').status).toHaveBeenCalledWith(429);
    expect(attempt(limit, '0').status).toHaveBeenCalledWith(429);
    vi.advanceTimersByTime(30000);
    expect(attempt(limit, 'overflow').next).toHaveBeenCalledOnce();
  });
});
