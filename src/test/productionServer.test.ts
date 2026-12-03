import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import { createServer } from '../../server.ts';

describe('Production HTTP server contract', () => {
  let server: Server;
  let baseUrl: string;
  beforeAll(async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('GEMINI_API_KEY', '');
    const app = await createServer();
    await new Promise<void>((resolve, reject) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        if (!address || typeof address === 'string') return reject(new Error('Server did not bind'));
        baseUrl = 'http://127.0.0.1:' + address.port;
        resolve();
      });
      server.once('error', reject);
    });
  });
  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    vi.unstubAllEnvs();
  });

  it('applies production security and privacy headers to the health response', async () => {
    const response = await fetch(baseUrl + '/api/health');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(response.headers.get('x-powered-by')).toBeNull();
    expect((await response.json()).aiConfigured).toBe(false);
  });
  it('returns JSON 404 for unknown API endpoints rather than the SPA', async () => {
    const response = await fetch(baseUrl + '/api/nonexistent-endpoint');
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual({error:'API endpoint not found.'});
  });
  it('rejects malformed and oversized JSON without exposing internals', async () => {
    const request = (body:string) => fetch(baseUrl + '/api/ai/agent', {
      method:'POST', headers:{'content-type':'application/json'}, body,
    });
    const bad = await request('{');
    expect(bad.status).toBe(400);
    expect(bad.headers.get('cache-control')).toBe('no-store');
    expect(await bad.json()).toEqual({error:'Malformed JSON request body.'});
    const large = await request(JSON.stringify({message:'x'.repeat(270000)}));
    expect(large.status).toBe(413);
    expect(await large.json()).toEqual({error:'Payload exceeds 256kb limit.'});
  });
});
