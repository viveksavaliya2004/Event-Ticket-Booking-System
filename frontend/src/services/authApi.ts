import type { ApiSuccessResponse, User } from '../types/api';
import { apiClient } from './apiClient';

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

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthResponseData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
      '/auth/register',
      payload,
    );
    return res.data.data;
  },

  async login(payload: LoginPayload): Promise<AuthResponseData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponseData>>('/auth/login', payload);
    return res.data.data;
  },

  async me(): Promise<User> {
    const res = await apiClient.get<ApiSuccessResponse<{ user: User }>>('/auth/me');
    return res.data.data.user;
  },
};
