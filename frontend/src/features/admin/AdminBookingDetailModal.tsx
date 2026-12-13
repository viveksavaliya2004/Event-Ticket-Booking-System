import { Calendar, ExternalLink, Filter, Mail, MapPin, Ticket, User } from 'lucide-react';
import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import type { AdminBookingItem } from '../../types/api';
import {
  formatCategoryLabel,
  formatCurrencyINR,
  formatEventDateTime,
} from '../../utils/formatters';
import { BookingStatusBadge } from './AdminStatusBadges';

interface AdminBookingDetailModalProps {
  booking: AdminBookingItem | null;
  onClose: () => void;
  onFilterByEvent?: (eventId: string, eventName: string) => void;
}

export function AdminBookingDetailModal({
  booking,
  onClose,
  onFilterByEvent,
}: AdminBookingDetailModalProps): JSX.Element | null {
  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={onClose}
      title={booking ? `Booking Details · ${booking.event.eventCode}` : 'Booking Details'}
      size="lg"
    >
      {booking && (
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Booking Reference
              </p>
              <p className="mt-0.5 break-all font-mono text-xs text-slate-800">{booking.id}</p>
            </div>
            <BookingStatusBadge status={booking.status} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <User className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                Customer
              </p>
              <p className="mt-2 font-semibold text-slate-900">{booking.user.name}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span className="break-all">{booking.user.email}</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Ticket className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                  Event
                </p>
                <Badge tone="brand">{formatCategoryLabel(booking.event.category)}</Badge>
              </div>
              <p className="mt-2 font-semibold text-slate-900">{booking.event.name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span>{booking.event.venue}</span>
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span>{formatEventDateTime(booking.event.startsAt)}</span>
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Tickets</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{booking.tickets}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Price per Ticket</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {formatCurrencyINR(booking.pricePerTicket)}
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-xs text-slate-500">Total Amount</dt>
              <dd className="mt-0.5 font-heading text-base font-bold text-slate-900">
                {formatCurrencyINR(booking.totalPrice)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Booked At</dt>
              <dd className="mt-0.5 text-xs font-medium text-slate-800">
                {formatEventDateTime(booking.bookedAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Cancelled At</dt>
              <dd className="mt-0.5 text-xs font-medium text-slate-800">
                {booking.cancelledAt ? formatEventDateTime(booking.cancelledAt) : 'Not cancelled'}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/events/${booking.eventId}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 sm:min-h-[36px]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                View Event
              </Link>
              {onFilterByEvent && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onFilterByEvent(booking.eventId, booking.event.name);
                    onClose();
                  }}
                >
                  <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                  Event Bookings
                </Button>
              )}
            </div>
            <Button variant="primary" size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
