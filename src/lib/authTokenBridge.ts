type TokenProvider = () => Promise<string | null>;

let activeTokenProvider: TokenProvider | null = null;

export function registerAuthTokenProvider(provider: TokenProvider | null): void {
  activeTokenProvider = provider;
}

export async function getAuthBearerToken(): Promise<string | null> {
  if (!activeTokenProvider) return null;
  try {
    return await activeTokenProvider();
  } catch {
    return null;
  }
}
