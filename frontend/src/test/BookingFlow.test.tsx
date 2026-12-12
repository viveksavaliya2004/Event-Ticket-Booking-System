import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import { ToastProvider } from '../context/ToastContext';
import { BookingsPage } from '../pages/BookingsPage';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { AdminRoute } from '../routes/AdminRoute';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { bookingsApi } from '../services/bookingsApi';
import { eventsApi } from '../services/eventsApi';
import type { BookingItem, EventItem } from '../types/api';

function makeAuthValue(role: 'USER' | 'ADMIN' | null): AuthContextValue {
  return {
    user: role
      ? {
          id: 'u1',
          name: 'Asha Patel',
          email: 'asha@example.com',
          role,
          createdAt: new Date().toISOString(),
        }
      : null,
    token: role ? 'token' : null,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  };
}

function renderWithProviders(
  ui: React.ReactElement,
  initialEntry: string,
  role: 'USER' | 'ADMIN' | null = 'USER',
): void {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthContext.Provider value={makeAuthValue(role)}>
          <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Booking flows and route guards', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calculates live total in EventDetailsPage and opens confirmation dialog', async () => {
    const mockEvent: EventItem = {
      id: 'e1',
      eventCode: 'EVT-1',
      name: 'Tech Summit',
      description: 'Annual conference',
      venue: 'Bengaluru',
      category: 'CONFERENCE',
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: '500.00',
      totalSeats: 20,
      availableSeats: 5,
      imageUrl: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      hasStarted: false,
      isSoldOut: false,
    };

    vi.spyOn(eventsApi, 'getById').mockResolvedValue(mockEvent);
    const bookSpy = vi.spyOn(bookingsApi, 'book').mockResolvedValue({
      id: 'b1',
      userId: 'u1',
      eventId: 'e1',
      tickets: 2,
      pricePerTicket: '500.00',
      totalPrice: '1000.00',
      status: 'CONFIRMED',
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
      canCancel: true,
      event: {
        id: 'e1',
        eventCode: 'EVT-1',
        name: 'Tech Summit',
        venue: 'Bengaluru',
        startsAt: mockEvent.startsAt,
        category: 'CONFERENCE',
      },
    });

    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
      </Routes>,
      '/events/e1',
    );

    await screen.findByRole('heading', { name: 'Tech Summit' });
    await user.click(screen.getByRole('button', { name: 'Increase ticket quantity' }));
    expect(screen.getAllByText('₹1,000.00').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: '4 tickets' }));
    expect(screen.getAllByText('₹2,000.00').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: '2 tickets' }));
    await user.click(screen.getByRole('button', { name: 'Book Tickets' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm Booking' }));
    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith('e1', 2);
    });
  });

  it('shows Cancel button only for cancellable bookings in BookingsPage', async () => {
    const futureBooking: BookingItem = {
      id: 'b1',
      userId: 'u1',
      eventId: 'e1',
      tickets: 2,
      pricePerTicket: '500.00',
      totalPrice: '1000.00',
      status: 'CONFIRMED',
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
      canCancel: true,
      event: {
        id: 'e1',
        eventCode: 'EVT-1',
        name: 'Cancellable Show',
        venue: 'Mumbai',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        category: 'CONCERT',
      },
    };
    const pastBooking: BookingItem = {
      ...futureBooking,
      id: 'b2',
      canCancel: false,
      status: 'CANCELLED',
      cancelledAt: new Date().toISOString(),
      event: { ...futureBooking.event, id: 'e2', name: 'Already Cancelled Show' },
    };

    vi.spyOn(bookingsApi, 'listMine').mockResolvedValue({
      items: [futureBooking, pastBooking],
      meta: { page: 1, limit: 12, total: 2, totalPages: 1 },
    });

    renderWithProviders(
      <Routes>
        <Route path="/bookings" element={<BookingsPage />} />
      </Routes>,
      '/bookings',
    );

    await screen.findByText('Cancellable Show');
    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel Booking' });
    expect(cancelButtons).toHaveLength(1);
  });

  it('redirects anonymous users to /login and non-ADMIN users away from /admin', () => {
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<h1>Login Screen</h1>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/events" element={<h1>Events Screen</h1>} />
        </Route>
      </Routes>,
      '/events',
      null,
    );
    expect(screen.getByRole('heading', { name: 'Login Screen' })).toBeInTheDocument();

    renderWithProviders(
      <Routes>
        <Route path="/events" element={<h1>Events Screen</h1>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<h1>Admin Screen</h1>} />
        </Route>
      </Routes>,
      '/admin',
      'USER',
    );
    expect(screen.getByRole('heading', { name: 'Events Screen' })).toBeInTheDocument();
  });
});
