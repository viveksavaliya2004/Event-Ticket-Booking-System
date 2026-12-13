import type { ApiSuccessResponse, User } from '../types/api';
import { apiClient, setAccessToken } from './apiClient';

export interface AuthResponseData {
  user: User;
  token: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

let bootstrapPromise: Promise<AuthResponseData | null> | null = null;

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthResponseData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
      '/auth/register',
      payload,
    );
    setAccessToken(res.data.data.token);
    return res.data.data;
  },

  async login(payload: LoginPayload): Promise<AuthResponseData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponseData>>('/auth/login', payload);
    setAccessToken(res.data.data.token);
    return res.data.data;
  },

  async refresh(): Promise<AuthResponseData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponseData>>('/auth/refresh');
    setAccessToken(res.data.data.token);
    return res.data.data;
  },

  async bootstrapSession(): Promise<AuthResponseData | null> {
    // Coalesce mount calls so React StrictMode double-invocation never triggers refresh token replay.
    if (!bootstrapPromise) {
      bootstrapPromise = this.refresh()
        .catch(() => {
          setAccessToken(null);
          return null;
        })
        .finally(() => {
          window.setTimeout(() => {
            bootstrapPromise = null;
          }, 50);
        });
    }
    return bootstrapPromise;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setAccessToken(null);
      bootstrapPromise = null;
    }
  },

  async me(): Promise<User> {
    const res = await apiClient.get<ApiSuccessResponse<{ user: User }>>('/auth/me');
    return res.data.data.user;
  },
};
