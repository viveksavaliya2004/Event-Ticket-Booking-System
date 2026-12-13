import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Plus,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useState, type JSX } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorState } from '../components/ErrorState';
import { CardSkeleton } from '../components/Skeleton';
import { useToast } from '../hooks/useToast';
import { bookingsApi } from '../services/bookingsApi';
import { eventsApi } from '../services/eventsApi';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import { formatCategoryLabel, formatCurrencyINR, formatEventDateTime } from '../utils/formatters';

export function EventDetailsPage(): JSX.Element {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [tickets, setTickets] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bookedConfirmationId, setBookedConfirmationId] = useState<string | null>(null);

  const eventQuery = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.getById(id),
    enabled: Boolean(id),
  });

  const bookMutation = useMutation({
    mutationFn: (qty: number) => bookingsApi.book(id, qty),
    onSuccess: (booking) => {
      setConfirmOpen(false);
      setBookedConfirmationId(booking.id);
      setTickets(1);
      showToast(
        `Confirmed ${String(booking.tickets)} ticket(s) for ${booking.event.name}!`,
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['event', id] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (error) => {
      setConfirmOpen(false);
      showToast(getFriendlyErrorMessage(error), 'error');
      void queryClient.invalidateQueries({ queryKey: ['event', id] });
    },
  });

  if (eventQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl">
        <CardSkeleton />
      </div>
    );
  }

  if (eventQuery.isError || !eventQuery.data) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to events
        </Link>
        <ErrorState
          message={getFriendlyErrorMessage(eventQuery.error)}
          onRetry={() => {
            void eventQuery.refetch();
          }}
        />
      </div>
    );
  }

  const event = eventQuery.data;
  const maxTickets = Math.max(1, event.availableSeats);
  const effectiveTickets = Math.min(Math.max(1, tickets), maxTickets);
  const unitPrice = Number.parseFloat(event.ticketPrice);
  const estimatedTotal = (Number.isFinite(unitPrice) ? unitPrice : 0) * effectiveTickets;
  const isDisabled = event.hasStarted || event.isSoldOut;
  const disabledReason = event.hasStarted
    ? 'This event has already started, so booking is closed.'
    : event.isSoldOut
      ? 'This event is sold out.'
      : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to upcoming events
      </Link>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="relative h-64 w-full bg-gradient-to-br from-indigo-600 via-brand-600 to-violet-600 sm:h-80">
              {event.imageUrl ? (
                <img src={event.imageUrl} alt={event.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/80">
                  <Ticket className="h-16 w-16" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="brand">{formatCategoryLabel(event.category)}</Badge>
                <Badge tone="neutral">{event.eventCode}</Badge>
                {event.hasStarted && (
                  <Badge tone="neutral">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Started
                  </Badge>
                )}
                {!event.hasStarted && event.isSoldOut && (
                  <Badge tone="danger">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Sold out
                  </Badge>
                )}
              </div>

              <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
                {event.name}
              </h1>

              <div className="grid gap-3 border-y border-slate-100 py-4 text-sm text-slate-700 sm:grid-cols-2">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>{event.venue}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Calendar className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>{formatEventDateTime(event.startsAt)}</span>
                </div>
              </div>

              <div>
                <h2 className="font-heading text-base font-semibold text-slate-900">
                  About this event
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {event.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        <aside aria-label="Ticket booking panel" className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-slate-600">Ticket price</span>
              <span className="font-heading text-2xl font-bold text-slate-900">
                {formatCurrencyINR(event.ticketPrice)}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-slate-600">Availability</span>
              {event.isSoldOut ? (
                <Badge tone="danger">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Sold out
                </Badge>
              ) : event.availableSeats <= 10 ? (
                <Badge tone="warning">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {event.availableSeats} seats left
                </Badge>
              ) : (
                <Badge tone="success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {event.availableSeats} / {event.totalSeats} available
                </Badge>
              )}
            </div>

            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  event.isSoldOut
                    ? 'bg-danger-600'
                    : event.availableSeats <= 10
                      ? 'bg-accent-500'
                      : 'bg-success-600'
                }`}
                style={{
                  width: `${String(
                    event.totalSeats > 0
                      ? Math.min(
                          100,
                          Math.max(0, Math.round((event.availableSeats / event.totalSeats) * 100)),
                        )
                      : 0,
                  )}%`,
                }}
              />
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <label htmlFor="ticket-qty" className="block text-sm font-medium text-slate-800">
                Number of tickets
              </label>
              <div className="mt-2 flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Decrease ticket quantity"
                  disabled={isDisabled || effectiveTickets <= 1}
                  onClick={() => {
                    setTickets(Math.max(1, effectiveTickets - 1));
                  }}
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </Button>
                <input
                  id="ticket-qty"
                  type="number"
                  min={1}
                  max={maxTickets}
                  disabled={isDisabled}
                  value={effectiveTickets}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    if (Number.isNaN(parsed)) {
                      setTickets(1);
                    } else {
                      setTickets(Math.min(maxTickets, Math.max(1, parsed)));
                    }
                  }}
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 text-center text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600 disabled:bg-slate-100"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Increase ticket quantity"
                  disabled={isDisabled || effectiveTickets >= event.availableSeats}
                  onClick={() => {
                    setTickets(Math.min(event.availableSeats, effectiveTickets + 1));
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>

              {!isDisabled && (
                <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Quick ticket presets">
                  {[1, 2, 4, 6].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={preset > event.availableSeats}
                      onClick={() => {
                        setTickets(preset);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        effectiveTickets === preset
                          ? 'border-brand-600 bg-brand-50 text-brand-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {preset} {preset === 1 ? 'ticket' : 'tickets'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 space-y-1.5 rounded-xl bg-slate-50 px-4 py-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  {effectiveTickets} × {formatCurrencyINR(event.ticketPrice)}
                </span>
                <span>{formatCurrencyINR(estimatedTotal)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200/70 pt-1.5">
                <span className="text-sm font-medium text-slate-700">Total amount</span>
                <span className="font-heading text-xl font-bold text-slate-900">
                  {formatCurrencyINR(estimatedTotal)}
                </span>
              </div>
            </div>

            <Button
              className="mt-5 w-full"
              size="lg"
              disabled={isDisabled}
              isLoading={bookMutation.isPending}
              onClick={() => {
                setConfirmOpen(true);
              }}
            >
              Book Tickets
            </Button>

            {disabledReason && (
              <p className="mt-2.5 text-center text-xs font-medium text-slate-600">
                {disabledReason}
              </p>
            )}

            {bookedConfirmationId && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-success-600" aria-hidden="true" />
                  Booking confirmed!
                </div>
                <Link
                  to="/bookings"
                  className="mt-1.5 inline-block text-xs font-semibold text-emerald-800 underline hover:text-emerald-950"
                >
                  View in My Bookings →
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
        }}
        onConfirm={() => {
          bookMutation.mutate(effectiveTickets);
        }}
        isLoading={bookMutation.isPending}
        title="Confirm your booking"
        confirmLabel="Confirm Booking"
        cancelLabel="Review"
        description={
          <div className="space-y-2">
            <p>
              You are about to book <strong>{effectiveTickets}</strong> ticket(s) for{' '}
              <strong>{event.name}</strong>.
            </p>
            <div className="rounded-lg bg-slate-50 p-3 text-slate-700">
              <div className="flex justify-between">
                <span>Price per ticket</span>
                <span>{formatCurrencyINR(event.ticketPrice)}</span>
              </div>
              <div className="mt-1 flex justify-between font-semibold text-slate-900">
                <span>Total price</span>
                <span>{formatCurrencyINR(estimatedTotal)}</span>
              </div>
            </div>
          </div>
        }
      />
    </div>
  );
}
