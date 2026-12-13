import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { useAuth } from '../hooks/useAuth';
import {
  apiClient,
  getAccessToken,
  refreshAccessTokenSingleFlight,
  setAccessToken,
} from '../services/apiClient';
import { authApi } from '../services/authApi';

function AuthStatusProbe(): React.JSX.Element {
  const { user, token, isLoading, logout } = useAuth();
  if (isLoading) return <span>loading</span>;
  return (
    <div>
      <span data-testid="email">{user?.email ?? 'anonymous'}</span>
      <span data-testid="token">{token ?? 'none'}</span>
      <button
        type="button"
        onClick={() => {
          void logout();
        }}
      >
        Logout
      </button>
    </div>
  );
}

describe('In-memory access token & HttpOnly refresh lifecycle', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setAccessToken(null);
    window.localStorage.clear();
  });

  it('restores session via bootstrapSession without storing JWT in localStorage and revokes on logout', async () => {
    const refreshSpy = vi.spyOn(authApi, 'bootstrapSession').mockResolvedValue({
      user: {
        id: 'u1',
        name: 'Asha Patel',
        email: 'asha@example.com',
        role: 'USER',
        createdAt: new Date().toISOString(),
      },
      token: 'short-lived-jwt-in-memory',
    });
    const logoutSpy = vi.spyOn(authApi, 'logout').mockImplementation(async () => {
      setAccessToken(null);
      return Promise.resolve();
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <AuthStatusProbe />
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId('email')).toHaveTextContent('asha@example.com');
    expect(screen.getByTestId('token')).toHaveTextContent('short-lived-jwt-in-memory');
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(window.localStorage.length).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Logout' }));
    await waitFor(() => {
      expect(screen.getByTestId('email')).toHaveTextContent('anonymous');
    });
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  it('coalesces concurrent 401 refresh calls via single-flight refreshAccessTokenSingleFlight', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        success: true,
        data: {
          user: {
            id: 'u1',
            name: 'Asha',
            email: 'asha@example.com',
            role: 'USER',
            createdAt: new Date().toISOString(),
          },
          token: 'rotated-access-token',
        },
      },
    });

    const [t1, t2, t3] = await Promise.all([
      refreshAccessTokenSingleFlight(),
      refreshAccessTokenSingleFlight(),
      refreshAccessTokenSingleFlight(),
    ]);

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith('/auth/refresh');
    expect(t1).toBe('rotated-access-token');
    expect(t2).toBe('rotated-access-token');
    expect(t3).toBe('rotated-access-token');
    expect(getAccessToken()).toBe('rotated-access-token');
  });
});
