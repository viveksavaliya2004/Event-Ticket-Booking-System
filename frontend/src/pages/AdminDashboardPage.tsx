import { useQuery } from '@tanstack/react-query';
import {
  Armchair,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Plus,
  Settings,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Pagination } from '../components/Pagination';
import { Select } from '../components/Select';
import { StatCardSkeleton } from '../components/Skeleton';
import { adminApi } from '../services/bookingsApi';
import type { BookingStatus } from '../types/api';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import { formatCurrencyINR, formatEventDateTime } from '../utils/formatters';

export function AdminDashboardPage(): JSX.Element {
  const [statusFilter, setStatusFilter] = useState<'' | BookingStatus>('');
  const [page, setPage] = useState(1);

  const statsQuery = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => adminApi.getStats(),
  });

  const bookingsQuery = useQuery({
    queryKey: ['admin', 'bookings', statusFilter, page],
    queryFn: () =>
      adminApi.listBookings({
        ...(statusFilter ? { status: statusFilter } : {}),
        page,
        limit: 10,
      }),
  });

  const statCards = statsQuery.data
    ? [
        { label: 'Total Events', value: statsQuery.data.totalEvents, icon: Calendar },
        { label: 'Upcoming Events', value: statsQuery.data.upcomingEvents, icon: CalendarClock },
        { label: 'Total Bookings', value: statsQuery.data.totalBookings, icon: Ticket },
        {
          label: 'Confirmed Bookings',
          value: statsQuery.data.confirmedBookings,
          icon: CheckCircle2,
        },
        { label: 'Cancelled Bookings', value: statsQuery.data.cancelledBookings, icon: XCircle },
        { label: 'Available Seats', value: statsQuery.data.totalAvailableSeats, icon: Armchair },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor ticket inventory, event capacity, and customer bookings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/events"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            Manage Events
          </Link>
          <Link
            to="/admin/events/new"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </Link>
        </div>
      </div>

      {statsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      ) : statsQuery.isError ? (
        <ErrorState
          message={getFriendlyErrorMessage(statsQuery.error)}
          onRetry={() => {
            void statsQuery.refetch();
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <p className="text-sm font-medium text-slate-600">{card.label}</p>
                  <p className="mt-1 font-heading text-3xl font-bold text-slate-900">
                    {card.value}
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <section aria-labelledby="recent-bookings-heading" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <h2
            id="recent-bookings-heading"
            className="font-heading text-xl font-bold text-slate-900"
          >
            All Customer Bookings
          </h2>
          <div className="w-full sm:w-52">
            <Select
              label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as '' | BookingStatus);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'CONFIRMED', label: 'Confirmed' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </div>
        </div>

        {bookingsQuery.isLoading ? (
          <StatCardSkeleton />
        ) : bookingsQuery.isError ? (
          <ErrorState
            message={getFriendlyErrorMessage(bookingsQuery.error)}
            onRetry={() => {
              void bookingsQuery.refetch();
            }}
          />
        ) : !bookingsQuery.data || bookingsQuery.data.items.length === 0 ? (
          <EmptyState
            title="No bookings found"
            description="No bookings match the selected status filter."
          />
        ) : (
          <>
            {/* Mobile card list */}
            <div className="space-y-3 md:hidden">
              {bookingsQuery.data.items.map((booking) => (
                <div
                  key={booking.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{booking.event.name}</p>
                      <p className="text-xs text-slate-500">
                        {booking.user.name} ({booking.user.email})
                      </p>
                    </div>
                    <Badge tone={booking.status === 'CONFIRMED' ? 'success' : 'neutral'}>
                      {booking.status}
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-sm text-slate-700">
                    <span>{booking.tickets} ticket(s)</span>
                    <span className="font-semibold">{formatCurrencyINR(booking.totalPrice)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Event</th>
                    <th className="px-4 py-3 font-semibold">Tickets</th>
                    <th className="px-4 py-3 font-semibold">Total</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Booked At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookingsQuery.data.items.map((booking) => (
                    <tr key={booking.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{booking.user.name}</p>
                        <p className="text-xs text-slate-500">{booking.user.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{booking.event.name}</p>
                        <p className="text-xs text-slate-500">{booking.event.eventCode}</p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{booking.tickets}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {formatCurrencyINR(booking.totalPrice)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={booking.status === 'CONFIRMED' ? 'success' : 'neutral'}>
                          {booking.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatEventDateTime(booking.bookedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination meta={bookingsQuery.data.meta} onPageChange={setPage} />
          </>
        )}
      </section>
    </div>
  );
}
