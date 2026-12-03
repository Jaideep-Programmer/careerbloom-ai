import { getAuthBearerToken } from '../lib/authTokenBridge.ts';

export async function postApi<TResponse>(endpoint: string, body: unknown): Promise<TResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const token = await getAuthBearerToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        typeof data?.error === 'string'
          ? data.error
          : `Request failed with status ${res.status}`;
      throw new Error(msg);
    }
    return data as TResponse;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err instanceof Error ? err : new Error('Network error occurred');
  } finally {
    clearTimeout(timeout);
  }
}

export async function getApiHealth(): Promise<{ ok: boolean; aiConfigured: boolean; model: string }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, aiConfigured: false, model: 'gemini-flash-latest' };
    return (await res.json()) as { ok: boolean; aiConfigured: boolean; model: string };
  } catch {
    return { ok: false, aiConfigured: false, model: 'gemini-flash-latest' };
  }
}
