/**
 * Node/Express-ready HTTP client.
 * - Uses `credentials: 'include'` for HttpOnly cookie sessions (zero localStorage tokens).
 * - Holds optional short-lived access token strictly in memory.
 * - Supports automatic refresh callback on HTTP 401.
 */

export interface HttpClientConfig {
  baseUrl: string;
  onUnauthorized?: () => void;
}

class HttpClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private onUnauthorized?: () => void;

  constructor(config: HttpClientConfig) {
    this.baseUrl = config.baseUrl;
    this.onUnauthorized = config.onUnauthorized;
  }

  public setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  public setUnauthorizedHandler(handler: () => void): void {
    this.onUnauthorized = handler;
  }

  public async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.accessToken) {
      headers.set('Authorization', `Bearer ${this.accessToken}`);
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });

    if (res.status === 401) {
      this.accessToken = null;
      this.onUnauthorized?.();
      throw new Error('Session expired. Please sign in again.');
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(text || `Request failed (${res.status})`);
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }
}

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
export const USE_MOCK_ADAPTER = import.meta.env.VITE_USE_MOCK !== 'false';

export const httpClient = new HttpClient({
  baseUrl: API_BASE_URL,
});
