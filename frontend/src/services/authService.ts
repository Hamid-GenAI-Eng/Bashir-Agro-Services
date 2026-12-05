import { AuthUser } from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export interface LoginPayload {
  identity: string;
  password: string;
  rememberMe: boolean;
}

export interface LoginResponse {
  user: AuthUser;
  accessToken?: string;
}

const DEMO_USER: AuthUser = {
  id: 'usr-owner-1',
  name: 'Hamid Mahmood',
  identity: 'hamid@agricommerce.pk',
  role: 'Owner',
  avatarUrl:
    'https://lh3.googleusercontent.com/aida/ALJJyrBHIXllqGF0PsB0q-ptjmJEMZXcEsLJIGeaM_UJS3Ryx3mfMar_Efmvw6PfWu-3wNvQRa_7PYiq6BxlTyn1kmOQkFM4zzzxojmAlHvAmXlG8FK6sgal49LFbDSvYP1RRcVYBzlc7SJnqbS6XSKM896Nkw864OuKvsm2y2_zhTnFg2PZjjlDc7RuZQwzwkowYmzRixWxiL5Mfong0hNdqwzkWIM7SjhmYgcsiloTpdFwi9jIrnbDAg',
  branchName: 'Main Mandi Branch — Okara',
};

let inMemoryMockSession: AuthUser | null = null;

export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    if (USE_MOCK_ADAPTER) {
      const displayName =
        payload.identity.toLowerCase().includes('hamid') || payload.identity.includes('@')
          ? 'Hamid Mahmood'
          : payload.identity;
      const user: AuthUser = {
        ...DEMO_USER,
        name: displayName,
        identity: payload.identity,
      };
      inMemoryMockSession = user;
      return { user };
    }
    return httpClient.request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async restoreSession(): Promise<AuthUser | null> {
    if (USE_MOCK_ADAPTER) {
      return inMemoryMockSession;
    }
    try {
      return await httpClient.request<AuthUser>('/auth/me');
    } catch {
      return null;
    }
  },

  async logout(): Promise<void> {
    if (USE_MOCK_ADAPTER) {
      inMemoryMockSession = null;
      return;
    }
    await httpClient.request<void>('/auth/logout', { method: 'POST' });
  },
};
