import { useQuery } from '@tanstack/react-query';
import {
  Armchair,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Plus,
  Settings,
  Ticket,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Pagination } from '../components/Pagination';
import { Select } from '../components/Select';
import { StatCardSkeleton } from '../components/Skeleton';
import { AdminBookingDetailModal } from '../features/admin/AdminBookingDetailModal';
import { AdminKpiDetailsPanel, type AdminKpiKey } from '../features/admin/AdminKpiDetailsPanel';
import { BookingStatusBadge } from '../features/admin/AdminStatusBadges';
import { adminApi } from '../services/bookingsApi';
import type { AdminBookingItem, BookingStatus } from '../types/api';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import { formatCurrencyINR, formatEventDateTime } from '../utils/formatters';

interface StatCardItem {
  key: AdminKpiKey;
  label: string;
  value: number;
  hint: string;
  icon: LucideIcon;
  iconToneClass: string;
}

export function AdminDashboardPage(): JSX.Element {
  const [statusFilter, setStatusFilter] = useState<'' | BookingStatus>('');
  const [eventFilter, setEventFilter] = useState<{ id: string; name: string } | null>(null);
  const [page, setPage] = useState(1);
  const [activeKpi, setActiveKpi] = useState<AdminKpiKey | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<AdminBookingItem | null>(null);
  const bookingsSectionRef = useRef<HTMLElement>(null);

  const statsQuery = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => adminApi.getStats(),
  });

  const bookingsQuery = useQuery({
    queryKey: ['admin', 'bookings', statusFilter, eventFilter?.id ?? '', page],
    queryFn: () =>
      adminApi.listBookings({
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(eventFilter ? { eventId: eventFilter.id } : {}),
        page,
        limit: 10,
      }),
  });

  useEffect(() => {
    if (!activeKpi) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !selectedBooking) {
        setActiveKpi(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeKpi, selectedBooking]);

  const statCards: StatCardItem[] = statsQuery.data
    ? [
        {
          key: 'total-events',
          label: 'Total Events',
          value: statsQuery.data.totalEvents,
          hint: 'Inspect full event catalog',
          icon: Calendar,
          iconToneClass: 'bg-brand-50 text-brand-600',
        },
        {
          key: 'upcoming-events',
          label: 'Upcoming Events',
          value: statsQuery.data.upcomingEvents,
          hint: 'View open schedule',
          icon: CalendarClock,
          iconToneClass: 'bg-sky-50 text-sky-600',
        },
        {
          key: 'total-bookings',
          label: 'Total Bookings',
          value: statsQuery.data.totalBookings,
          hint: 'Show all customer orders',
          icon: Ticket,
          iconToneClass: 'bg-indigo-50 text-brand-600',
        },
        {
          key: 'confirmed-bookings',
          label: 'Confirmed Bookings',
          value: statsQuery.data.confirmedBookings,
          hint: 'Filter confirmed tickets',
          icon: CheckCircle2,
          iconToneClass: 'bg-emerald-50 text-success-600',
        },
        {
          key: 'cancelled-bookings',
          label: 'Cancelled Bookings',
          value: statsQuery.data.cancelledBookings,
          hint: 'Inspect cancelled orders',
          icon: XCircle,
          iconToneClass: 'bg-slate-100 text-slate-600',
        },
        {
          key: 'available-seats',
          label: 'Available Seats',
          value: statsQuery.data.totalAvailableSeats,
          hint: 'View capacity per event',
          icon: Armchair,
          iconToneClass: 'bg-amber-50 text-amber-600',
        },
      ]
    : [];

  const handleCardClick = (key: AdminKpiKey): void => {
    const nextActive = activeKpi === key ? null : key;
    setActiveKpi(nextActive);

    if (nextActive === 'total-bookings') {
      setStatusFilter('');
      setEventFilter(null);
      setPage(1);
    } else if (nextActive === 'confirmed-bookings') {
      setStatusFilter('CONFIRMED');
      setEventFilter(null);
      setPage(1);
    } else if (nextActive === 'cancelled-bookings') {
      setStatusFilter('CANCELLED');
      setEventFilter(null);
      setPage(1);
    }
  };

  const scrollToBookingsTable = (): void => {
    bookingsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFilterBookingsByEvent = (eventId: string, eventName: string): void => {
    setEventFilter({ id: eventId, name: eventName });
    setPage(1);
    scrollToBookingsTable();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor ticket inventory, event capacity, and customer bookings. Click any card below to
            inspect live details.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/events"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm transition hover:bg-slate-50"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            Manage Events
          </Link>
          <Link
            to="/admin/events/new"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </Link>
        </div>
      </div>

      {statsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {statCards.map((card) => {
            const Icon = card.icon;
            const isSelected = activeKpi === card.key;
            return (
              <button
                key={card.key}
                type="button"
                aria-pressed={isSelected}
                aria-expanded={isSelected}
                aria-controls="kpi-detail-panel"
                onClick={() => {
                  handleCardClick(card.key);
                }}
                className={`group flex min-h-[112px] w-full flex-col justify-between rounded-2xl border p-5 text-left shadow-sm transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 ${
                  isSelected
                    ? 'border-brand-600 bg-brand-50/40 ring-2 ring-brand-600/20 shadow-md'
                    : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md'
                }`}
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-600">{card.label}</p>
                    <p className="mt-1 font-heading text-3xl font-bold text-slate-900">
                      {card.value}
                    </p>
                  </div>
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${card.iconToneClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-3 flex w-full items-center justify-between text-xs font-medium">
                  <span
                    className={
                      isSelected
                        ? 'text-brand-700'
                        : 'text-slate-500 transition group-hover:text-brand-600'
                    }
                  >
                    {isSelected ? 'Viewing details' : card.hint}
                  </span>
                  {isSelected ? (
                    <ChevronUp className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  ) : (
                    <ChevronDown
                      className="h-4 w-4 text-slate-400 transition group-hover:text-brand-600"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {activeKpi && statsQuery.data && (
        <AdminKpiDetailsPanel
          key={activeKpi}
          activeKpi={activeKpi}
          stats={statsQuery.data}
          onClose={() => {
            setActiveKpi(null);
          }}
          onSelectBooking={(booking) => {
            setSelectedBooking(booking);
          }}
          onFilterBookingsByEvent={handleFilterBookingsByEvent}
          onJumpToBookingsTable={scrollToBookingsTable}
        />
      )}

      <section
        ref={bookingsSectionRef}
        aria-labelledby="recent-bookings-heading"
        className="space-y-4 scroll-mt-24"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2
              id="recent-bookings-heading"
              className="font-heading text-xl font-bold text-slate-900"
            >
              All Customer Bookings
            </h2>
            {eventFilter && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <Badge tone="brand">Event: {eventFilter.name}</Badge>
                <button
                  type="button"
                  onClick={() => {
                    setEventFilter(null);
                    setPage(1);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:min-h-[32px]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear event filter
                </button>
              </div>
            )}
          </div>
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
            description="No bookings match the selected filters."
            action={
              statusFilter || eventFilter ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setStatusFilter('');
                    setEventFilter(null);
                    setPage(1);
                  }}
                >
                  Reset filters
                </Button>
              ) : undefined
            }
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
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500">
                        {booking.event.eventCode}
                      </p>
                      <p className="font-semibold text-slate-900">{booking.event.name}</p>
                      <p className="truncate text-xs text-slate-600">
                        {booking.user.name} ({booking.user.email})
                      </p>
                    </div>
                    <BookingStatusBadge status={booking.status} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-sm text-slate-700">
                    <span>
                      {booking.tickets} ticket(s) × {formatCurrencyINR(booking.pricePerTicket)}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrencyINR(booking.totalPrice)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                    <span>Booked {formatEventDateTime(booking.bookedAt)}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedBooking(booking);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Details
                    </Button>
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
                    <th className="px-4 py-3 text-right font-semibold">Details</th>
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
                        <BookingStatusBadge status={booking.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatEventDateTime(booking.bookedAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedBooking(booking);
                          }}
                          aria-label={`Inspect booking details for ${booking.user.name}`}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Details
                        </Button>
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

      <AdminBookingDetailModal
        booking={selectedBooking}
        onClose={() => {
          setSelectedBooking(null);
        }}
        onFilterByEvent={handleFilterBookingsByEvent}
      />
    </div>
  );
}
