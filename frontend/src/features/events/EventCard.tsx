import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Ticket,
  XCircle,
} from 'lucide-react';
import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/Badge';
import type { EventCategory, EventItem } from '../../types/api';
import {
  formatCategoryLabel,
  formatCurrencyINR,
  formatEventDateTime,
} from '../../utils/formatters';

interface EventCardProps {
  event: EventItem;
}

const CATEGORY_GRADIENTS: Record<EventCategory, string> = {
  CONCERT: 'from-indigo-600 via-brand-600 to-violet-600',
  CONFERENCE: 'from-sky-600 via-blue-600 to-indigo-600',
  SPORTS: 'from-emerald-600 via-teal-600 to-cyan-600',
  THEATRE: 'from-rose-600 via-pink-600 to-amber-500',
  OTHER: 'from-slate-700 via-indigo-700 to-slate-900',
};

export function EventCard({ event }: EventCardProps): JSX.Element {
  const isBookDisabled = event.hasStarted || event.isSoldOut;
  const disabledReason = event.hasStarted
    ? 'Booking closed — event has already started'
    : event.isSoldOut
      ? 'Sold out — no seats available'
      : undefined;

  const availabilityPct =
    event.totalSeats > 0
      ? Math.min(100, Math.max(0, Math.round((event.availableSeats / event.totalSeats) * 100)))
      : 0;

  const barColor = event.isSoldOut
    ? 'bg-danger-600'
    : event.availableSeats <= 10 || availabilityPct <= 20
      ? 'bg-accent-500'
      : 'bg-success-600';

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div
        className={`relative h-44 w-full overflow-hidden bg-gradient-to-br ${CATEGORY_GRADIENTS[event.category]}`}
      >
        {event.imageUrl ? (
          <img
            src={event.imageUrl}
            alt={event.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-white/85">
            <Ticket className="h-12 w-12" aria-hidden="true" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone="brand" className="bg-white/95 shadow-xs backdrop-blur">
            {formatCategoryLabel(event.category)}
          </Badge>
          {event.hasStarted && (
            <Badge tone="neutral">
              <Clock className="h-3 w-3" aria-hidden="true" />
              Started
            </Badge>
          )}
          {!event.hasStarted && event.isSoldOut && (
            <Badge tone="danger">
              <XCircle className="h-3 w-3" aria-hidden="true" />
              Sold out
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {event.eventCode}
        </p>
        <h2 className="mt-1 line-clamp-2 font-heading text-lg font-semibold text-slate-900">
          {event.name}
        </h2>

        <div className="mt-3 space-y-1.5 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>{formatEventDateTime(event.startsAt)}</span>
          </p>
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Price per ticket</p>
              <p className="font-heading text-lg font-bold text-slate-900">
                {formatCurrencyINR(event.ticketPrice)}
              </p>
            </div>
            <div className="text-right">
              {event.isSoldOut ? (
                <Badge tone="danger">
                  <XCircle className="h-3 w-3" aria-hidden="true" />0 seats left
                </Badge>
              ) : event.availableSeats <= 10 ? (
                <Badge tone="warning">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Only {event.availableSeats} left
                </Badge>
              ) : (
                <Badge tone="success">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  {event.availableSeats} seats left
                </Badge>
              )}
            </div>
          </div>

          <div
            role="progressbar"
            aria-label={`Seat availability: ${String(event.availableSeats)} of ${String(event.totalSeats)} remaining`}
            aria-valuenow={event.availableSeats}
            aria-valuemin={0}
            aria-valuemax={event.totalSeats}
            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${String(availabilityPct)}%` }}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Link
            to={`/events/${event.id}`}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50"
          >
            View Details
          </Link>
          {isBookDisabled ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              title={disabledReason}
              aria-label={`Book Tickets (${disabledReason ?? 'unavailable'})`}
              className="inline-flex min-h-[44px] cursor-not-allowed items-center justify-center rounded-lg bg-slate-200 px-3 py-2 text-sm font-medium text-slate-500"
            >
              Book Tickets
            </button>
          ) : (
            <Link
              to={`/events/${event.id}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700"
            >
              Book Tickets
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
