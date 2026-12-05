import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthUser } from '@/types/domain';
import { httpClient } from '@/services/httpClient';
import { authService } from '@/services/authService';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identity: string, password: string, rememberMe: boolean) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Memory-only auth session holder (never persists JWTs in localStorage).
 * In production with Node/Express, initial load checks /auth/me via HttpOnly cookie.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    httpClient.setAccessToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    httpClient.setUnauthorizedHandler(clearSession);
    let mounted = true;
    authService
      .restoreSession()
      .then((restored) => {
        if (mounted) setUser(restored);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [clearSession]);

  const login = useCallback(async (identity: string, password: string, rememberMe: boolean) => {
    const result = await authService.login({ identity, password, rememberMe });
    if (result.accessToken) {
      httpClient.setAccessToken(result.accessToken);
    }
    setUser(result.user);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    clearSession();
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
