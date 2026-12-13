import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Calendar, Eye, MapPin, Pencil, X } from 'lucide-react';
import { useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Pagination } from '../../components/Pagination';
import { StatCardSkeleton } from '../../components/Skeleton';
import { adminApi } from '../../services/bookingsApi';
import { eventsApi } from '../../services/eventsApi';
import type { AdminBookingItem, AdminStats, BookingStatus, EventItem } from '../../types/api';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import {
  formatCategoryLabel,
  formatCurrencyINR,
  formatEventDateTime,
} from '../../utils/formatters';
import { BookingStatusBadge, EventStatusBadge } from './AdminStatusBadges';

export type AdminKpiKey =
  | 'total-events'
  | 'upcoming-events'
  | 'total-bookings'
  | 'confirmed-bookings'
  | 'cancelled-bookings'
  | 'available-seats';

interface AdminKpiDetailsPanelProps {
  activeKpi: AdminKpiKey;
  stats: AdminStats;
  onClose: () => void;
  onSelectBooking: (booking: AdminBookingItem) => void;
  onFilterBookingsByEvent: (eventId: string, eventName: string) => void;
  onJumpToBookingsTable: () => void;
}

const PANEL_CONFIG: Record<
  AdminKpiKey,
  {
    title: string;
    subtitle: string;
    manageLink: string;
    manageLabel: string;
  }
> = {
  'total-events': {
    title: 'All Events Overview',
    subtitle: 'Full event catalog including upcoming and started events.',
    manageLink: '/admin/events',
    manageLabel: 'Open Manage Events',
  },
  'upcoming-events': {
    title: 'Upcoming Events Schedule',
    subtitle: 'Events open for booking, ordered soonest first.',
    manageLink: '/admin/events?status=upcoming',
    manageLabel: 'Manage Upcoming Events',
  },
  'total-bookings': {
    title: 'All Bookings Breakdown',
    subtitle: 'Confirmed and cancelled customer orders across all events.',
    manageLink: '/admin/events',
    manageLabel: 'Manage Events',
  },
  'confirmed-bookings': {
    title: 'Confirmed Bookings Details',
    subtitle: 'Active ticket reservations contributing to booked seats.',
    manageLink: '/admin/events',
    manageLabel: 'Manage Events',
  },
  'cancelled-bookings': {
    title: 'Cancelled Bookings Details',
    subtitle: 'Cancelled reservations whose seats were restored to event inventory.',
    manageLink: '/admin/events',
    manageLabel: 'Manage Events',
  },
  'available-seats': {
    title: 'Seat Inventory Breakdown',
    subtitle: 'Remaining seat capacity and sold percentage per upcoming event.',
    manageLink: '/admin/events?status=upcoming',
    manageLabel: 'Add / Manage Seats',
  },
};

function getSeatBarColor(event: EventItem): string {
  if (event.isSoldOut) return 'bg-danger-600';
  const pct = event.totalSeats > 0 ? (event.availableSeats / event.totalSeats) * 100 : 0;
  if (event.availableSeats <= 10 || pct <= 20) return 'bg-accent-500';
  return 'bg-success-600';
}

function getSeatAvailabilityPct(event: EventItem): number {
  if (event.totalSeats <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((event.availableSeats / event.totalSeats) * 100)));
}

export function AdminKpiDetailsPanel({
  activeKpi,
  stats,
  onClose,
  onSelectBooking,
  onFilterBookingsByEvent,
  onJumpToBookingsTable,
}: AdminKpiDetailsPanelProps): JSX.Element {
  const [eventsPage, setEventsPage] = useState(1);
  const [bookingsPage, setBookingsPage] = useState(1);

  const isEventsPanel =
    activeKpi === 'total-events' ||
    activeKpi === 'upcoming-events' ||
    activeKpi === 'available-seats';
  const includePastEvents = activeKpi === 'total-events';

  const bookingFilterStatus: BookingStatus | undefined =
    activeKpi === 'confirmed-bookings'
      ? 'CONFIRMED'
      : activeKpi === 'cancelled-bookings'
        ? 'CANCELLED'
        : undefined;

  const eventsQuery = useQuery({
    queryKey: ['admin', 'kpi-events', activeKpi, eventsPage],
    queryFn: () => eventsApi.list(eventsPage, 8, includePastEvents),
    enabled: isEventsPanel,
  });

  const bookingsQuery = useQuery({
    queryKey: ['admin', 'kpi-bookings', activeKpi, bookingsPage],
    queryFn: () =>
      adminApi.listBookings({
        ...(bookingFilterStatus ? { status: bookingFilterStatus } : {}),
        page: bookingsPage,
        limit: 6,
      }),
    enabled: !isEventsPanel,
  });

  const config = PANEL_CONFIG[activeKpi];
  const startedEventsCount = Math.max(0, stats.totalEvents - stats.upcomingEvents);
  const confirmationRate =
    stats.totalBookings > 0 ? Math.round((stats.confirmedBookings / stats.totalBookings) * 100) : 0;

  return (
    <section
      id="kpi-detail-panel"
      aria-labelledby="kpi-detail-heading"
      className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="kpi-detail-heading" className="font-heading text-lg font-bold text-slate-900">
              {config.title}
            </h2>
            <Badge tone="brand">Live Database View</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{config.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isEventsPanel ? (
            <Button variant="secondary" size="sm" onClick={onJumpToBookingsTable}>
              View Full Table
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : (
            <Link
              to={config.manageLink}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 sm:min-h-[36px]"
            >
              {config.manageLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close KPI details">
            <X className="h-4 w-4" aria-hidden="true" />
            Close
          </Button>
        </div>
      </div>

      {/* Contextual summary pills */}
      <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
        {isEventsPanel ? (
          <>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
              Total Events: <strong className="text-slate-900">{stats.totalEvents}</strong>
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">
              Upcoming: <strong>{stats.upcomingEvents}</strong>
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
              Started: <strong className="text-slate-900">{startedEventsCount}</strong>
            </span>
            <span className="rounded-full bg-brand-50 px-3 py-1 text-brand-700">
              Available Seats: <strong>{stats.totalAvailableSeats}</strong>
            </span>
          </>
        ) : (
          <>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
              Total Bookings: <strong className="text-slate-900">{stats.totalBookings}</strong>
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">
              Confirmed: <strong>{stats.confirmedBookings}</strong> ({confirmationRate}%)
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
              Cancelled: <strong className="text-slate-900">{stats.cancelledBookings}</strong>
            </span>
          </>
        )}
      </div>

      <div className="mt-5">
        {isEventsPanel ? (
          eventsQuery.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCardSkeleton />
              <StatCardSkeleton />
            </div>
          ) : eventsQuery.isError ? (
            <ErrorState
              message={getFriendlyErrorMessage(eventsQuery.error)}
              onRetry={() => {
                void eventsQuery.refetch();
              }}
            />
          ) : !eventsQuery.data || eventsQuery.data.items.length === 0 ? (
            <EmptyState
              title="No events to display"
              description={
                activeKpi === 'upcoming-events' || activeKpi === 'available-seats'
                  ? 'There are currently no upcoming events scheduled.'
                  : 'Create an event to populate your catalog.'
              }
            />
          ) : (
            <>
              {/* Mobile event cards */}
              <div className="space-y-3 md:hidden">
                {eventsQuery.data.items.map((ev) => {
                  const pct = getSeatAvailabilityPct(ev);
                  const booked = Math.max(0, ev.totalSeats - ev.availableSeats);
                  return (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500">
                            {ev.eventCode} · {formatCategoryLabel(ev.category)}
                          </p>
                          <p className="mt-0.5 font-semibold text-slate-900">{ev.name}</p>
                        </div>
                        <EventStatusBadge
                          event={ev}
                          showLowSeatWarning={activeKpi === 'available-seats'}
                        />
                      </div>

                      <div className="mt-2 space-y-1 text-xs text-slate-600">
                        <p className="flex items-center gap-1.5">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                          <span className="truncate">{ev.venue}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Calendar
                            className="h-3.5 w-3.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                          <span>{formatEventDateTime(ev.startsAt)}</span>
                        </p>
                      </div>

                      <div className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">
                            {ev.availableSeats} / {ev.totalSeats} seats open ({booked} booked)
                          </span>
                          <span className="font-semibold text-slate-900">
                            {formatCurrencyINR(ev.ticketPrice)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${getSeatBarColor(ev)}`}
                            style={{ width: `${String(pct)}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <Link
                          to={`/admin/events/${ev.id}/edit`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Link>
                        {activeKpi === 'available-seats' && (
                          <Link
                            to={`/admin/events?search=${encodeURIComponent(ev.name)}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-brand-50 px-3 text-xs font-medium text-brand-700 hover:bg-indigo-100"
                          >
                            Add Seats
                          </Link>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            onFilterBookingsByEvent(ev.id, ev.name);
                          }}
                        >
                          Event Bookings
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop event breakdown table */}
              <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Event</th>
                      <th className="px-4 py-3 font-semibold">Date & Venue</th>
                      <th className="px-4 py-3 font-semibold">Price</th>
                      <th className="px-4 py-3 font-semibold">Seat Capacity</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {eventsQuery.data.items.map((ev) => {
                      const pct = getSeatAvailabilityPct(ev);
                      const booked = Math.max(0, ev.totalSeats - ev.availableSeats);
                      return (
                        <tr key={ev.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{ev.name}</p>
                            <p className="text-xs text-slate-500">
                              {ev.eventCode} · {formatCategoryLabel(ev.category)}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-slate-800">{formatEventDateTime(ev.startsAt)}</p>
                            <p className="text-xs text-slate-500">{ev.venue}</p>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {formatCurrencyINR(ev.ticketPrice)}
                          </td>
                          <td className="min-w-[170px] px-4 py-3">
                            <div className="flex items-center justify-between text-xs font-medium text-slate-800">
                              <span>
                                {ev.availableSeats} / {ev.totalSeats} open
                              </span>
                              <span className="text-slate-500">{booked} sold</span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${getSeatBarColor(ev)}`}
                                style={{ width: `${String(pct)}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <EventStatusBadge
                              event={ev}
                              showLowSeatWarning={activeKpi === 'available-seats'}
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  onFilterBookingsByEvent(ev.id, ev.name);
                                }}
                              >
                                Bookings
                              </Button>
                              {activeKpi === 'available-seats' && (
                                <Link
                                  to={`/admin/events?search=${encodeURIComponent(ev.name)}`}
                                  className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-lg border border-indigo-200 bg-brand-50 px-2.5 text-xs font-medium text-brand-700 hover:bg-indigo-100"
                                >
                                  Add Seats
                                </Link>
                              )}
                              <Link
                                to={`/admin/events/${ev.id}/edit`}
                                className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination meta={eventsQuery.data.meta} onPageChange={setEventsPage} />
            </>
          )
        ) : bookingsQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
        ) : bookingsQuery.isError ? (
          <ErrorState
            message={getFriendlyErrorMessage(bookingsQuery.error)}
            onRetry={() => {
              void bookingsQuery.refetch();
            }}
          />
        ) : !bookingsQuery.data || bookingsQuery.data.items.length === 0 ? (
          <EmptyState
            title="No matching bookings"
            description="No customer bookings match this category right now."
          />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {bookingsQuery.data.items.map((booking) => (
                <div
                  key={booking.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {booking.event.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {booking.user.name} · {booking.user.email}
                        </p>
                      </div>
                      <BookingStatusBadge status={booking.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span>
                        {booking.tickets} × {formatCurrencyINR(booking.pricePerTicket)}
                      </span>
                      <span className="font-heading text-sm font-bold text-slate-900">
                        {formatCurrencyINR(booking.totalPrice)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {booking.status === 'CANCELLED' && booking.cancelledAt
                        ? `Cancelled ${formatEventDateTime(booking.cancelledAt)} · ${String(booking.tickets)} seat(s) returned`
                        : `Booked ${formatEventDateTime(booking.bookedAt)}`}
                    </p>
                  </div>
                  <div className="mt-3 flex justify-end border-t border-slate-200/70 pt-2.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        onSelectBooking(booking);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Inspect Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <Pagination meta={bookingsQuery.data.meta} onPageChange={setBookingsPage} />
          </>
        )}
      </div>
    </section>
  );
}
