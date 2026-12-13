import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, MapPin, Ticket, XCircle } from 'lucide-react';
import { useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Pagination } from '../components/Pagination';
import { CardSkeleton } from '../components/Skeleton';
import { useToast } from '../hooks/useToast';
import { bookingsApi } from '../services/bookingsApi';
import type { BookingItem, BookingStatus } from '../types/api';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import { formatCategoryLabel, formatCurrencyINR, formatEventDateTime } from '../utils/formatters';

type StatusTab = 'ALL' | BookingStatus;

export function BookingsPage(): JSX.Element {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<BookingItem | null>(null);

  const bookingsQuery = useQuery({
    queryKey: ['bookings', 'me', statusTab, page],
    queryFn: () => bookingsApi.listMine(statusTab === 'ALL' ? undefined : statusTab, page, 12),
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId),
    onSuccess: (updated) => {
      setCancelTarget(null);
      showToast(
        `Cancelled ${String(updated.tickets)} ticket(s) for ${updated.event.name}. Seats restored.`,
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['event', updated.eventId] });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (error) => {
      setCancelTarget(null);
      showToast(getFriendlyErrorMessage(error), 'error');
    },
  });

  const tabs: Array<{ value: StatusTab; label: string }> = [
    { value: 'ALL', label: 'All Bookings' },
    { value: 'CONFIRMED', label: 'Confirmed' },
    { value: 'CANCELLED', label: 'Cancelled' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your confirmed tickets and cancel upcoming bookings if plans change.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter bookings by status"
          className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1"
        >
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={statusTab === tab.value}
              onClick={() => {
                setStatusTab(tab.value);
                setPage(1);
              }}
              className={`min-h-[44px] rounded-lg px-3 py-1.5 text-sm font-medium transition sm:min-h-[36px] ${
                statusTab === tab.value
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {bookingsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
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
          icon={<Ticket className="h-6 w-6" aria-hidden="true" />}
          title="No bookings yet"
          description={
            statusTab === 'ALL'
              ? 'When you book tickets for an event, your bookings will appear here.'
              : `You have no ${statusTab.toLowerCase()} bookings.`
          }
          action={
            <Link
              to="/events"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
            >
              Browse events
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {bookingsQuery.data.items.map((booking) => (
              <article
                key={booking.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="brand">{formatCategoryLabel(booking.event.category)}</Badge>
                      <span className="text-xs font-medium text-slate-500">
                        {booking.event.eventCode}
                      </span>
                    </div>
                    {booking.status === 'CONFIRMED' ? (
                      <Badge tone="success">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Confirmed
                      </Badge>
                    ) : (
                      <Badge tone="neutral">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancelled
                      </Badge>
                    )}
                  </div>

                  <h2 className="mt-3 font-heading text-lg font-semibold text-slate-900">
                    <Link to={`/events/${booking.event.id}`} className="hover:text-brand-600">
                      {booking.event.name}
                    </Link>
                  </h2>

                  <div className="mt-2 space-y-1 text-sm text-slate-600">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>{booking.event.venue}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>{formatEventDateTime(booking.event.startsAt)}</span>
                    </p>
                  </div>

                  <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Tickets</dt>
                      <dd className="font-semibold text-slate-900">{booking.tickets}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Price each</dt>
                      <dd className="font-semibold text-slate-900">
                        {formatCurrencyINR(booking.pricePerTicket)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Total paid</dt>
                      <dd className="font-semibold text-slate-900">
                        {formatCurrencyINR(booking.totalPrice)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>Booked {formatEventDateTime(booking.bookedAt)}</span>
                  {booking.canCancel && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setCancelTarget(booking);
                      }}
                    >
                      Cancel Booking
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>

          <Pagination meta={bookingsQuery.data.meta} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => {
          setCancelTarget(null);
        }}
        onConfirm={() => {
          if (cancelTarget) {
            cancelMutation.mutate(cancelTarget.id);
          }
        }}
        isLoading={cancelMutation.isPending}
        variant="danger"
        title="Cancel this booking?"
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Booking"
        description={
          cancelTarget ? (
            <p>
              Are you sure you want to cancel your <strong>{cancelTarget.tickets}</strong> ticket(s)
              for <strong>{cancelTarget.event.name}</strong>? Those seats will be released
              immediately.
            </p>
          ) : null
        }
      />
    </div>
  );
}
