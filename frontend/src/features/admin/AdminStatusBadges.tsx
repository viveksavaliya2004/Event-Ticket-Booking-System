import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { JSX } from 'react';
import { Badge } from '../../components/Badge';
import type { BookingStatus, EventItem } from '../../types/api';

export function BookingStatusBadge({ status }: { status: BookingStatus }): JSX.Element {
  if (status === 'CONFIRMED') {
    return (
      <Badge tone="success">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Confirmed
      </Badge>
    );
  }
  return (
    <Badge tone="neutral">
      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
      Cancelled
    </Badge>
  );
}

export function EventStatusBadge({
  event,
  showLowSeatWarning = false,
}: {
  event: EventItem;
  showLowSeatWarning?: boolean;
}): JSX.Element {
  if (event.hasStarted) {
    return (
      <Badge tone="neutral">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        Started
      </Badge>
    );
  }
  if (event.isSoldOut) {
    return (
      <Badge tone="danger">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Sold out
      </Badge>
    );
  }
  if (showLowSeatWarning && event.availableSeats <= 10) {
    return (
      <Badge tone="warning">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Only {event.availableSeats} left
      </Badge>
    );
  }
  return (
    <Badge tone="success">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      Upcoming
    </Badge>
  );
}
