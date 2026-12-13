import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type JSX, type ReactNode } from 'react';
import { registerUnauthorizedHandler, setAccessToken } from '../services/apiClient';
import { authApi, type LoginPayload, type RegisterPayload } from '../services/authApi';
import type { User } from '../types/api';
import { AuthContext } from './authContextStore';

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearClientSession = useCallback(() => {
    setAccessToken(null);
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
    } finally {
      clearClientSession();
    }
  }, [clearClientSession]);

  useEffect(() => {
    registerUnauthorizedHandler(clearClientSession);
  }, [clearClientSession]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    void authApi
      .bootstrapSession()
      .then((session) => {
        if (!cancelled && session) {
          setToken(session.token);
          setUser(session.user);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const res = await authApi.login(payload);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<User> => {
    const res = await authApi.register(payload);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const value = useMemo(
    () => ({ user, token, isLoading, login, register, logout }),
    [user, token, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
