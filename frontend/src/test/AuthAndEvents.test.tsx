import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from '../components/Header';
import { Pagination } from '../components/Pagination';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import { ToastProvider } from '../context/ToastContext';
import { EventsPage } from '../pages/EventsPage';
import { LoginPage } from '../pages/LoginPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { eventsApi } from '../services/eventsApi';
import { bookingsApi } from '../services/bookingsApi';
import type { EventItem } from '../types/api';
import { ApiRequestError, getFriendlyErrorMessage } from '../utils/errorMessages';
import {
  combineLocalDateAndTimeToIso,
  formatCategoryLabel,
  formatCurrencyINR,
  toLocalDateInput,
  toLocalTimeInput,
} from '../utils/formatters';

function createAuthMock(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    token: null,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  };
}

function renderWithAuth(ui: React.ReactElement, auth: AuthContextValue, initialEntry = '/'): void {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthContext.Provider value={auth}>
          <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Auth pages, EventsPage, Header, Pagination, and Utils', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates LoginPage inputs and displays friendly server error on invalid credentials', async () => {
    const loginMock = vi
      .fn()
      .mockRejectedValue(new ApiRequestError(401, 'INVALID_CREDENTIALS', 'Invalid'));
    const user = userEvent.setup();

    renderWithAuth(<LoginPage />, createAuthMock({ login: loginMock }), '/login');

    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Please enter a valid email address')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'asha@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'WrongPass1');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
  });

  it('submits RegisterPage and navigates on success', async () => {
    const registerMock = vi.fn().mockResolvedValue({
      id: 'u1',
      name: 'Asha',
      email: 'asha@example.com',
      role: 'USER',
      createdAt: new Date().toISOString(),
    });
    const user = userEvent.setup();

    renderWithAuth(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/events" element={<h1>Events Destination</h1>} />
      </Routes>,
      createAuthMock({ register: registerMock }),
      '/register',
    );

    await user.type(screen.getByLabelText(/full name/i), 'Asha Patel');
    await user.type(screen.getByLabelText(/email address/i), 'asha@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'StrongPass1');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByRole('heading', { name: 'Events Destination' })).toBeInTheDocument();
  });

  it('renders EventsPage empty state, error retry, and search filtering', async () => {
    const sampleEvent: EventItem = {
      id: 'e1',
      eventCode: 'CON-1',
      name: 'Jazz Evening',
      description: 'Live jazz',
      venue: 'Pune',
      category: 'CONCERT',
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: '799.00',
      totalSeats: 50,
      availableSeats: 20,
      imageUrl: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      hasStarted: false,
      isSoldOut: false,
    };

    const listSpy = vi.spyOn(eventsApi, 'list').mockRejectedValueOnce(new Error('Network down'));
    listSpy.mockResolvedValueOnce({
      items: [sampleEvent],
      meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    const searchSpy = vi.spyOn(eventsApi, 'search').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 1 },
    });

    const user = userEvent.setup();
    renderWithAuth(
      <EventsPage />,
      createAuthMock({
        user: {
          id: 'u1',
          name: 'Asha',
          email: 'asha@example.com',
          role: 'USER',
          createdAt: new Date().toISOString(),
        },
        token: 'tok',
      }),
      '/events',
    );

    await screen.findByText('Network down');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Jazz Evening');
    expect(screen.getByText('1 event found')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Concerts' }));
    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(expect.objectContaining({ category: 'CONCERT' }));
    });

    await user.click(screen.getByRole('button', { name: /^filters$/i }));
    await user.type(screen.getByLabelText(/venue or city/i), 'Mumbai');
    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(expect.objectContaining({ venue: 'Mumbai' }));
    });

    await user.type(screen.getByLabelText(/search by event name/i), 'rock');
    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalled();
    });
    await screen.findByText('No events match your filters');
  });

  it('renders Header mobile drawer, ProfilePage, Pagination, and utility formatters', async () => {
    vi.spyOn(bookingsApi, 'listMine').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 50, total: 3, totalPages: 1 },
    });
    const logoutMock = vi.fn();
    const user = userEvent.setup();
    const auth = createAuthMock({
      user: {
        id: 'u1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'ADMIN',
        createdAt: new Date().toISOString(),
      },
      token: 'tok',
      logout: logoutMock,
    });

    renderWithAuth(
      <>
        <Header />
        <ProfilePage />
        <Pagination
          meta={{ page: 2, limit: 12, total: 30, totalPages: 3 }}
          onPageChange={vi.fn()}
        />
      </>,
      auth,
    );

    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Administrator')).toBeInTheDocument();
    expect(await screen.findByText('3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy account ID' }));
    expect(screen.getByText('Copied')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(screen.getByRole('dialog', { name: 'Mobile navigation' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close navigation menu' }));

    expect(formatCurrencyINR('1499.00')).toContain('1,499.00');
    expect(formatCategoryLabel('THEATRE')).toBe('Theatre');
    expect(getFriendlyErrorMessage(new ApiRequestError(409, 'EVENT_HAS_BOOKINGS', 'raw'))).toBe(
      'Events with existing bookings cannot be deleted.',
    );

    const iso = combineLocalDateAndTimeToIso('2026-12-25', '18:30');
    expect(toLocalDateInput(iso)).toBe('2026-12-25');
    expect(toLocalTimeInput(iso)).toBe('18:30');
  });
});
