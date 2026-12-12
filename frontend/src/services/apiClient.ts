import axios, { AxiosError } from 'axios';
import type { ApiErrorEnvelope } from '../types/api';
import { ApiRequestError } from '../utils/errorMessages';

export const TOKEN_STORAGE_KEY = 'etb_auth_token';

const baseURL = import.meta.env.VITE_API_URL?.trim() || 'http://localhost:4000/api';

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15_000,
});

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (error instanceof AxiosError && error.response) {
      const status = error.response.status;
      const body = error.response.data as Partial<ApiErrorEnvelope> | undefined;
      const code = body?.error?.code ?? 'INTERNAL_ERROR';
      const message = body?.error?.message ?? 'Request failed';
      const details = body?.error?.details ?? [];

      const requestUrl = error.config?.url ?? '';
      const isAuthCredentialCall =
        requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

      if (status === 401 && !isAuthCredentialCall && unauthorizedHandler) {
        unauthorizedHandler();
      }

      return Promise.reject(new ApiRequestError(status, code, message, details));
    }

    return Promise.reject(
      new ApiRequestError(0, 'NETWORK_ERROR', 'Unable to reach the server. Check your connection.'),
    );
  },
);
