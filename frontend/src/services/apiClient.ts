import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorEnvelope, ApiSuccessResponse, User } from '../types/api';
import { ApiRequestError } from '../utils/errorMessages';

const baseURL = import.meta.env.VITE_API_URL?.trim() || 'http://localhost:4000/api';

export const apiClient = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15_000,
});

// Keep short-lived access JWT strictly in memory (never in localStorage) to harden against XSS.
let inMemoryAccessToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

async function performTokenRefresh(): Promise<string | null> {
  try {
    const res =
      await apiClient.post<ApiSuccessResponse<{ user: User; token: string }>>('/auth/refresh');
    const nextToken = res.data.data.token;
    setAccessToken(nextToken);
    return nextToken;
  } catch {
    setAccessToken(null);
    return null;
  }
}

export function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (!inFlightRefresh) {
    inFlightRefresh = performTokenRefresh().finally(() => {
      inFlightRefresh = null;
    });
  }
  return inFlightRefresh;
}

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (error instanceof AxiosError && error.response) {
      const status = error.response.status;
      const originalRequest = error.config as RetryableRequestConfig | undefined;
      const requestUrl = originalRequest?.url ?? '';

      const isAuthLifecycleCall =
        requestUrl.includes('/auth/login') ||
        requestUrl.includes('/auth/register') ||
        requestUrl.includes('/auth/refresh') ||
        requestUrl.includes('/auth/logout');

      if (status === 401 && originalRequest && !originalRequest._retry && !isAuthLifecycleCall) {
        originalRequest._retry = true;
        const nextToken = await refreshAccessTokenSingleFlight();
        if (nextToken) {
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
          return apiClient(originalRequest);
        }
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
      }

      const body = error.response.data as Partial<ApiErrorEnvelope> | undefined;
      const code = body?.error?.code ?? 'INTERNAL_ERROR';
      const message = body?.error?.message ?? 'Request failed';
      const details = body?.error?.details ?? [];

      return Promise.reject(new ApiRequestError(status, code, message, details));
    }

    return Promise.reject(
      new ApiRequestError(0, 'NETWORK_ERROR', 'Unable to reach the server. Check your connection.'),
    );
  },
);
