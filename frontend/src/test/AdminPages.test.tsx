import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import { ToastProvider } from '../context/ToastContext';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { AdminEventFormPage } from '../pages/AdminEventFormPage';
import { AdminEventsPage } from '../pages/AdminEventsPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { adminApi } from '../services/bookingsApi';
import { eventsApi } from '../services/eventsApi';
import type { EventItem } from '../types/api';

const adminAuth: AuthContextValue = {
  user: {
    id: 'admin-1',
    name: 'System Admin',
    email: 'admin@example.com',
    role: 'ADMIN',
    createdAt: new Date().toISOString(),
  },
  token: 'admin-token',
  isLoading: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
};

function renderAdmin(ui: React.ReactElement, initialEntry: string): void {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthContext.Provider value={adminAuth}>
          <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Admin pages and NotFoundPage', () => {
  const sampleEvent: EventItem = {
    id: 'e1',
    eventCode: 'ADM-101',
    name: 'Admin Gala',
    description: 'Annual gala',
    venue: 'Mumbai',
    category: 'CONCERT',
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    ticketPrice: '1500.00',
    totalSeats: 100,
    availableSeats: 90,
    imageUrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    hasStarted: false,
    isSoldOut: false,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders AdminDashboardPage stats and bookings table', async () => {
    vi.spyOn(adminApi, 'getStats').mockResolvedValue({
      totalEvents: 12,
      upcomingEvents: 10,
      totalBookings: 6,
      confirmedBookings: 5,
      cancelledBookings: 1,
      totalAvailableSeats: 1200,
    });
    vi.spyOn(adminApi, 'listBookings').mockResolvedValue({
      items: [
        {
          id: 'b1',
          userId: 'u1',
          eventId: 'e1',
          tickets: 2,
          pricePerTicket: '1500.00',
          totalPrice: '3000.00',
          status: 'CONFIRMED',
          bookedAt: new Date().toISOString(),
          cancelledAt: null,
          canCancel: true,
          user: { id: 'u1', name: 'Asha Patel', email: 'asha@example.com' },
          event: {
            id: 'e1',
            eventCode: 'ADM-101',
            name: 'Admin Gala',
            venue: 'Mumbai',
            startsAt: sampleEvent.startsAt,
            category: 'CONCERT',
          },
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    renderAdmin(<AdminDashboardPage />, '/admin');

    expect(await screen.findByText('1200')).toBeInTheDocument();
    expect(screen.getAllByText('Asha Patel').length).toBeGreaterThanOrEqual(1);
  });

  it('renders AdminEventsPage with Add Seats and Delete dialogs', async () => {
    vi.spyOn(eventsApi, 'list').mockResolvedValue({
      items: [sampleEvent],
      meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    const addSeatsSpy = vi
      .spyOn(eventsApi, 'addSeats')
      .mockResolvedValue({ ...sampleEvent, totalSeats: 120, availableSeats: 110 });
    const deleteSpy = vi.spyOn(eventsApi, 'remove').mockResolvedValue({ id: 'e1' });

    const user = userEvent.setup();
    renderAdmin(<AdminEventsPage />, '/admin/events');

    await screen.findAllByText('Admin Gala');

    const addSeatsButtons = screen.getAllByRole('button', { name: 'Add Seats' });
    const firstAddBtn = addSeatsButtons[0];
    expect(firstAddBtn).toBeDefined();
    if (firstAddBtn) await user.click(firstAddBtn);

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Add Seats' }));
    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith('e1', 10);
    });

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    const firstDeleteBtn = deleteButtons[0];
    expect(firstDeleteBtn).toBeDefined();
    if (firstDeleteBtn) await user.click(firstDeleteBtn);
    await user.click(screen.getByRole('button', { name: 'Delete Event' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('e1');
    });
  });

  it('submits AdminEventFormPage to create an event and renders NotFoundPage', async () => {
    const createSpy = vi.spyOn(eventsApi, 'create').mockResolvedValue(sampleEvent);
    const user = userEvent.setup();

    renderAdmin(
      <Routes>
        <Route path="/admin/events/new" element={<AdminEventFormPage />} />
        <Route path="/admin/events" element={<h1>Events Table</h1>} />
      </Routes>,
      '/admin/events/new',
    );

    await user.type(screen.getByLabelText(/event code/i), 'NEW-2027');
    await user.type(screen.getByLabelText(/event name/i), 'New Summit');
    await user.type(screen.getByLabelText(/venue/i), 'Delhi Hall');
    await user.type(screen.getByLabelText(/description/i), 'Conference description');
    await user.type(screen.getByLabelText(/event date/i), '2027-07-01');
    await user.click(screen.getByRole('button', { name: 'Create Event' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalled();
    });

    renderAdmin(<NotFoundPage />, '/missing');
    expect(screen.getByText('Page not found')).toBeInTheDocument();
  });
});
