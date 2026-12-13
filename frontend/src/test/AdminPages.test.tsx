import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Modal } from '../components/Modal';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import { ToastProvider } from '../context/ToastContext';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { AdminEventFormPage } from '../pages/AdminEventFormPage';
import { AdminEventsPage } from '../pages/AdminEventsPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { adminApi } from '../services/bookingsApi';
import { eventsApi } from '../services/eventsApi';
import type { AdminBookingItem, EventItem } from '../types/api';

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

describe('Admin pages, interactive KPI cards, and NotFoundPage', () => {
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

  const startedEvent: EventItem = {
    ...sampleEvent,
    id: 'e2',
    eventCode: 'OLD-102',
    name: 'Archived Expo',
    category: 'CONFERENCE',
    startsAt: new Date(Date.now() - 86_400_000).toISOString(),
    hasStarted: true,
    availableSeats: 20,
    totalSeats: 50,
  };

  const confirmedBooking: AdminBookingItem = {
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
  };

  const cancelledBooking: AdminBookingItem = {
    ...confirmedBooking,
    id: 'b2',
    userId: 'u2',
    tickets: 1,
    totalPrice: '1500.00',
    status: 'CANCELLED',
    cancelledAt: new Date().toISOString(),
    canCancel: false,
    user: { id: 'u2', name: 'Rohan Mehta', email: 'rohan@example.com' },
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
      items: [confirmedBooking],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    renderAdmin(<AdminDashboardPage />, '/admin');

    expect(await screen.findByText('1200')).toBeInTheDocument();
    expect(screen.getAllByText('Asha Patel').length).toBeGreaterThanOrEqual(1);
  });

  it('opens detail views for all 6 clickable KPI boxes and booking modal', async () => {
    vi.spyOn(adminApi, 'getStats').mockResolvedValue({
      totalEvents: 2,
      upcomingEvents: 1,
      totalBookings: 2,
      confirmedBookings: 1,
      cancelledBookings: 1,
      totalAvailableSeats: 90,
    });

    const listEventsSpy = vi
      .spyOn(eventsApi, 'list')
      .mockImplementation((_page, _limit, includePast) =>
        Promise.resolve({
          items: includePast ? [sampleEvent, startedEvent] : [sampleEvent],
          meta: { page: 1, limit: 8, total: includePast ? 2 : 1, totalPages: 1 },
        }),
      );

    const listBookingsSpy = vi
      .spyOn(adminApi, 'listBookings')
      .mockImplementation(({ status } = {}) => {
        const items =
          status === 'CONFIRMED'
            ? [confirmedBooking]
            : status === 'CANCELLED'
              ? [cancelledBooking]
              : [confirmedBooking, cancelledBooking];
        return Promise.resolve({
          items,
          meta: { page: 1, limit: 10, total: items.length, totalPages: 1 },
        });
      });

    const user = userEvent.setup();
    renderAdmin(<AdminDashboardPage />, '/admin');

    await screen.findByRole('button', { name: /Total Events/i });

    // 1. Total Events
    await user.click(screen.getByRole('button', { name: /Total Events/i }));
    const detailPanel = await screen.findByRole('region', { name: 'All Events Overview' });
    expect(within(detailPanel).getAllByText('Archived Expo').length).toBeGreaterThanOrEqual(1);
    expect(listEventsSpy).toHaveBeenCalledWith(1, 8, true);

    // 2. Upcoming Events
    await user.click(screen.getByRole('button', { name: /Upcoming Events/i }));
    expect(
      await screen.findByRole('region', { name: 'Upcoming Events Schedule' }),
    ).toBeInTheDocument();
    expect(listEventsSpy).toHaveBeenCalledWith(1, 8, false);

    // 3. Total Bookings
    await user.click(screen.getByRole('button', { name: /Total Bookings/i }));
    const totalPanel = await screen.findByRole('region', { name: 'All Bookings Breakdown' });
    expect(within(totalPanel).getByText(/Total Bookings:/i)).toBeInTheDocument();
    expect(within(totalPanel).getByText(/50%/i)).toBeInTheDocument();

    // 4. Confirmed Bookings -> syncs status filter & opens breakdown
    await user.click(screen.getByRole('button', { name: /Confirmed Bookings/i }));
    expect(
      await screen.findByRole('region', { name: 'Confirmed Bookings Details' }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(listBookingsSpy).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'CONFIRMED' }),
      );
    });

    // 5. Cancelled Bookings -> opens cancelled breakdown & opens detail modal
    await user.click(screen.getByRole('button', { name: /Cancelled Bookings/i }));
    const cancelledPanel = await screen.findByRole('region', {
      name: 'Cancelled Bookings Details',
    });
    const inspectBtn = await within(cancelledPanel).findByRole('button', {
      name: /Inspect Details/i,
    });
    await user.click(inspectBtn);

    const bookingModal = await screen.findByRole('dialog');
    expect(within(bookingModal).getByText(/Rohan Mehta/)).toBeInTheDocument();
    expect(within(bookingModal).getByText(/Booking Reference/)).toBeInTheDocument();
    await user.click(within(bookingModal).getByRole('button', { name: 'Done' }));

    // 6. Available Seats -> opens seat inventory panel & closes cleanly
    await user.click(screen.getByRole('button', { name: /Available Seats/i }));
    const seatsPanel = await screen.findByRole('region', { name: 'Seat Inventory Breakdown' });
    expect(within(seatsPanel).getAllByText(/90 \/ 100 open/i).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Close KPI details' }));
    expect(
      screen.queryByRole('region', { name: 'Seat Inventory Breakdown' }),
    ).not.toBeInTheDocument();
  });

  it('renders AdminEventsPage filters, Add Seats preview, and Delete dialog', async () => {
    const listSpy = vi.spyOn(eventsApi, 'list').mockResolvedValue({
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

    await user.click(screen.getByRole('tab', { name: 'Upcoming Only' }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(1, 12, false);
    });

    const addSeatsButtons = screen.getAllByRole('button', { name: 'Add Seats' });
    const firstAddBtn = addSeatsButtons[0];
    expect(firstAddBtn).toBeDefined();
    if (firstAddBtn) await user.click(firstAddBtn);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/90 available \/ 100 total/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/100 available \/ 110 total/i)).toBeInTheDocument();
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

  it('validates future dates and booked seats on AdminEventFormPage and renders NotFoundPage', async () => {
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
    await user.type(screen.getByLabelText(/event date/i), '2020-01-01');
    await user.click(screen.getByRole('button', { name: 'Create Event' }));

    expect(
      await screen.findByText('Event date and time must be in the future'),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/event date/i));
    await user.type(screen.getByLabelText(/event date/i), '2027-07-01');
    await user.click(screen.getByRole('button', { name: 'Create Event' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalled();
    });

    // Edit mode prevents reducing totalSeats below already booked seats (10 booked)
    vi.spyOn(eventsApi, 'getById').mockResolvedValue(sampleEvent);
    const updateSpy = vi.spyOn(eventsApi, 'update').mockResolvedValue(sampleEvent);
    renderAdmin(
      <Routes>
        <Route path="/admin/events/:id/edit" element={<AdminEventFormPage />} />
      </Routes>,
      '/admin/events/e1/edit',
    );
    const seatsInput = await screen.findByLabelText(/total seats/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '5');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(
      await screen.findByText(/cannot be lower than already booked seats \(10\)/i),
    ).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();

    renderAdmin(<NotFoundPage />, '/missing');
    expect(screen.getByText('Page not found')).toBeInTheDocument();
  });

  it('traps Tab focus inside Modal and closes on Escape', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <Modal isOpen onClose={onClose} title="Trap Test">
        <div>
          <button type="button">First action</button>
          <button type="button">Last action</button>
        </div>
      </Modal>,
    );

    const closeBtn = screen.getByRole('button', { name: 'Close dialog' });
    const firstAction = screen.getByRole('button', { name: 'First action' });
    const lastAction = screen.getByRole('button', { name: 'Last action' });

    expect(closeBtn).toHaveFocus();
    await user.tab();
    expect(firstAction).toHaveFocus();
    await user.tab();
    expect(lastAction).toHaveFocus();
    await user.tab();
    expect(closeBtn).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
