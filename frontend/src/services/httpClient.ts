/**
 * Production Express API HTTP client.
 * - Uses `credentials: 'include'` for HttpOnly cookie sessions (zero localStorage tokens).
 * - Holds short-lived access token strictly in memory.
 * - Performs single-flight POST /auth/refresh rotation + retry on HTTP 401.
 * - Attaches Idempotency-Key UUID headers automatically on state-changing mutations.
 */

export interface HttpClientConfig {
  baseUrl: string;
  onUnauthorized?: () => void;
}

function parseErrorMessage(rawText: string, status: number): string {
  if (!rawText) {
    return `Request failed (${status})`;
  }
  try {
    const parsed = JSON.parse(rawText) as {
      error?: { message?: string };
      message?: string;
    };
    return parsed.error?.message || parsed.message || rawText;
  } catch {
    return rawText;
  }
}

class HttpClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private onUnauthorized?: () => void;
  private refreshInFlight: Promise<string | null> | null = null;

  constructor(config: HttpClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.onUnauthorized = config.onUnauthorized;
  }

  public setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  public setUnauthorizedHandler(handler: () => void): void {
    this.onUnauthorized = handler;
  }

  private async tryRefreshAccessToken(): Promise<string | null> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = (async () => {
      try {
        const refreshRes = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        if (!refreshRes.ok) {
          return null;
        }
        const data = (await refreshRes.json()) as { accessToken?: string };
        const nextToken = data.accessToken ?? null;
        this.accessToken = nextToken;
        return nextToken;
      } catch {
        return null;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  public async request<T>(
    path: string,
    init: RequestInit = {},
    allowRefreshRetry = true,
  ): Promise<T> {
    const headers = new Headers(init.headers);
    const method = (init.method ?? 'GET').toUpperCase();

    if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.accessToken) {
      headers.set('Authorization', `Bearer ${this.accessToken}`);
    }
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
      !path.startsWith('/auth/') &&
      !headers.has('Idempotency-Key') &&
      typeof crypto !== 'undefined' &&
      typeof crypto.randomUUID === 'function'
    ) {
      headers.set('Idempotency-Key', crypto.randomUUID());
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });

    if (res.status === 401) {
      const isAuthLifecycleEndpoint =
        path.startsWith('/auth/login') ||
        path.startsWith('/auth/refresh') ||
        path.startsWith('/auth/logout');

      if (allowRefreshRetry && !isAuthLifecycleEndpoint) {
        const refreshedToken = await this.tryRefreshAccessToken();
        if (refreshedToken) {
          return this.request<T>(path, init, false);
        }
      }

      const rawText = await res.text().catch(() => '');
      const errMsg = parseErrorMessage(rawText, res.status);
      this.accessToken = null;
      if (!isAuthLifecycleEndpoint) {
        this.onUnauthorized?.();
      }
      throw new Error(errMsg || 'Session expired. Please sign in again.');
    }

    if (!res.ok) {
      const rawText = await res.text().catch(() => '');
      throw new Error(parseErrorMessage(rawText, res.status));
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }
}

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
export const USE_MOCK_ADAPTER = import.meta.env.VITE_USE_MOCK === 'true';

export const httpClient = new HttpClient({
  baseUrl: API_BASE_URL,
});
