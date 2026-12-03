import crypto from 'node:crypto';
import { GoogleGenAI, type Schema } from '@google/genai';
import type { z } from 'zod';

export const DEFAULT_MODEL_ID = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest';
export const CANDIDATE_MODELS = [
  ...new Set([DEFAULT_MODEL_ID, 'gemini-3-flash-preview', 'gemini-flash-lite-latest', 'gemini-flash-latest']),
];
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 0;
const PRECONDITION_COOLDOWN_MS = 60_000;
let blockedUntil = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 80;

interface CacheEntry {
  expiresAt: number;
  value: unknown;
  model?: string;
}

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    cachedClient = null;
    cachedKey = undefined;
    return null;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    responseCache.clear();
    blockedUntil = 0;
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
          'User-Agent': 'careerbloom-ai',
        },
      },
    });
  }
  return cachedClient;
}

export function isGeminiConfigured(): boolean {
  return getGeminiClient() !== null;
}

function hashKey(prefix: string, payload: string): string {
  return `${prefix}:${crypto.createHash('sha256').update(payload).digest('hex')}`;
}

function readCache<T>(key: string): { data: T; model: string } | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return { data: entry.value as T, model: entry.model || DEFAULT_MODEL_ID };
}

function writeCache(key: string, value: unknown, model?: string): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value,
    model: model || DEFAULT_MODEL_ID,
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini API request timed out')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function isGeminiPreconditionError(err: unknown): boolean {
  return /\bFAILED_PRECONDITION\b/i.test(err instanceof Error ? err.message : String(err));
}

function enforceCooldown(): void {
  if (Date.now() < blockedUntil) throw new Error('GEMINI_PRECONDITION_COOLDOWN');
}

function stopOnPrecondition(err: unknown): void {
  if (isGeminiPreconditionError(err)) {
    blockedUntil = Date.now() + PRECONDITION_COOLDOWN_MS;
    throw err;
  }
}

function isFatalAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('401') || msg.includes('403') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED')
  );
}

export async function generateStructuredJson<T>(options: {
  cachePrefix?: string;
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
  validator: z.ZodType<T>;
  skipCache?: boolean;
}): Promise<{ data: T; cached: boolean; model: string }> {
  const client = getGeminiClient();
  if (!client) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const cacheKey = options.cachePrefix
    ? hashKey(options.cachePrefix, `${options.systemInstruction}::${options.prompt}`)
    : null;

  if (cacheKey && !options.skipCache) {
    const cached = readCache<T>(cacheKey);
    if (cached) return { data: cached.data, cached: true, model: cached.model };

    const existingFlight = inFlightRequests.get(cacheKey);
    if (existingFlight) {
      const res = (await existingFlight) as { data: T; model: string };
      return { data: res.data, cached: true, model: res.model };
    }
  }

  const execute = async (): Promise<{ data: T; model: string }> => {
    enforceCooldown();
    let lastError: unknown;
    for (const model of CANDIDATE_MODELS) {
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
        try {
          const response = await withTimeout(
            client.models.generateContent({
              model,
              contents: options.prompt,
              config: {
                systemInstruction: options.systemInstruction,
                responseMimeType: 'application/json',
                responseSchema: options.responseSchema,

              },
            }),
            REQUEST_TIMEOUT_MS
          );

          const rawText = (response.text ?? '').trim();
          const parsedJson = JSON.parse(rawText);
          const validated = options.validator.parse(parsedJson);
          if (cacheKey && !options.skipCache) {
            writeCache(cacheKey, validated, model);
          }
          return { data: validated, model };
        } catch (err) {
          lastError = err;
          stopOnPrecondition(err);
console.warn('Gemini diagnostic:', model,
  err instanceof Error ? err.name : 'UnknownError',
  (err as {status?: number})?.status,
  classifyGeminiError(err),
  (err instanceof Error ? err.message : '').match(/\b(400|401|403|404|429|500|503|INVALID_ARGUMENT|FAILED_PRECONDITION|API_KEY_INVALID|RESOURCE_EXHAUSTED|PERMISSION_DENIED|UNAVAILABLE)\b/g)
);
          if (isFatalAuthError(err)) {
            throw err;
          }
          // If quota exceeded (429) or model not found (404), advance to next candidate model immediately
          const msg = err instanceof Error ? err.message : String(err);
          const isQuotaOrNotFound = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('404') || msg.includes('NOT_FOUND');
          if (isQuotaOrNotFound || attempt === MAX_RETRIES) {
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 350 * Math.pow(2, attempt)));
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error('All candidate Gemini models failed');
  };

  if (cacheKey && !options.skipCache) {
    const promise = execute().finally(() => {
      inFlightRequests.delete(cacheKey);
    });
    inFlightRequests.set(cacheKey, promise);
    const result = await promise;
    return { data: result.data, cached: false, model: result.model };
  }

  const result = await execute();
  return { data: result.data, cached: false, model: result.model };
}

export interface GroundedSearchChunk {
  uri: string;
  title: string;
}

export async function generateWithGoogleSearch(options: {
  cachePrefix: string;
  systemInstruction: string;
  prompt: string;
}): Promise<{ text: string; chunks: GroundedSearchChunk[] }> {
  const client = getGeminiClient();
  if (!client) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const cacheKey = hashKey(options.cachePrefix, `${options.systemInstruction}::${options.prompt}`);
  const cached = readCache<{ text: string; chunks: GroundedSearchChunk[] }>(cacheKey);
  if (cached) return cached.data;

  const existingFlight = inFlightRequests.get(cacheKey);
  if (existingFlight) {
    return (await existingFlight) as { text: string; chunks: GroundedSearchChunk[] };
  }

  const execute = async (): Promise<{ text: string; chunks: GroundedSearchChunk[] }> => {
    enforceCooldown();
    let lastError: unknown;
    for (const model of CANDIDATE_MODELS) {
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
        try {
          const response = await withTimeout(
            client.models.generateContent({
              model,
              contents: options.prompt,
              config: {
                systemInstruction: options.systemInstruction,
                tools: [{ googleSearch: {} }],
              },
            }),
            REQUEST_TIMEOUT_MS
          );

          const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
          const chunks: GroundedSearchChunk[] = [];
          for (const chunk of rawChunks) {
            const web = (chunk as { web?: { uri?: string; title?: string } }).web;
            if (web?.uri && web.uri.startsWith('https://')) {
              chunks.push({
                uri: web.uri,
                title: web.title || web.uri,
              });
            }
          }

          const result = {
            text: (response.text ?? '').trim(),
            chunks,
          };

          writeCache(cacheKey, result, model);
          return result;
        } catch (err) {
          lastError = err;
          stopOnPrecondition(err);
          if (isFatalAuthError(err)) throw err;
          const msg = err instanceof Error ? err.message : String(err);
          const isQuotaOrNotFound = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('404') || msg.includes('NOT_FOUND');
          if (isQuotaOrNotFound || attempt === MAX_RETRIES) break;
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Grounded search request failed');
  };

  const promise = execute().finally(() => {
    inFlightRequests.delete(cacheKey);
  });
  inFlightRequests.set(cacheKey, promise);
  return promise;
}

/** Return only a category; never expose upstream response bodies or credentials. */
export function classifyGeminiError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/FAILED_PRECONDITION|GEMINI_PRECONDITION_COOLDOWN/i.test(message)) return 'provider_precondition';
  if (/GEMINI_NOT_CONFIGURED/.test(message)) return 'missing_server_key';
  if (/401|403|API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED/i.test(message)) return 'authentication_or_permission';
  if (/429|RESOURCE_EXHAUSTED/i.test(message)) return 'quota_or_rate_limit';
  if (/404|NOT_FOUND/i.test(message)) return 'model_unavailable';
  if (/timeout|timed out|abort/i.test(message)) return 'timeout';
  if (/503|UNAVAILABLE/i.test(message)) return 'service_unavailable';
  return 'upstream_or_response_validation';
}
