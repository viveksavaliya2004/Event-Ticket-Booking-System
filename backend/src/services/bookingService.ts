import { BookingStatus, EventCategory, Prisma, Role, type Booking } from '@prisma/client';
import { ConflictError, NotFoundError } from '../errors/AppError.js';
import { bookingRepository, type AdminStatsRow } from '../repositories/bookingRepository.js';
import { buildPaginationMeta, type PaginationMeta } from '../utils/pagination.js';
import type { AdminBookingsQuery, MyBookingsQuery } from '../validators/bookingValidators.js';

export interface BookingEventSummaryDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  startsAt: string;
  category: EventCategory;
}

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: string;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: BookingEventSummaryDto;
  canCancel: boolean;
}

export interface AdminBookingDto extends BookingDto {
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface PaginatedBookings<T = BookingDto> {
  items: T[];
  meta: PaginationMeta;
}

function toIso(date: Date | string): string {
  return (date instanceof Date ? date : new Date(date)).toISOString();
}

export function calculateTotalPrice(
  pricePerTicket: Prisma.Decimal,
  tickets: number,
): Prisma.Decimal {
  return pricePerTicket.mul(tickets);
}

export function toBookingDto(
  booking: Booking,
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    startsAt: Date | string;
    category: EventCategory;
  },
): BookingDto {
  const eventStartsAt = event.startsAt instanceof Date ? event.startsAt : new Date(event.startsAt);
  const canCancel =
    booking.status === BookingStatus.CONFIRMED && eventStartsAt.getTime() > Date.now();

  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    pricePerTicket: Number(booking.pricePerTicket).toFixed(2),
    totalPrice: Number(booking.totalPrice).toFixed(2),
    status: booking.status,
    bookedAt: toIso(booking.bookedAt),
    cancelledAt: booking.cancelledAt ? toIso(booking.cancelledAt) : null,
    event: {
      id: event.id,
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      startsAt: eventStartsAt.toISOString(),
      category: event.category,
    },
    canCancel,
  };
}

export const bookingService = {
  async bookTickets(userId: string, eventId: string, tickets: number): Promise<BookingDto> {
    return bookingRepository.runInTransaction(async (tx) => {
      const reservedEvent = await bookingRepository.decrementSeatsIfAvailable(tx, eventId, tickets);
      if (!reservedEvent) {
        const existing = await bookingRepository.findEventSummaryInTx(tx, eventId);
        if (!existing) {
          throw new NotFoundError('Event not found');
        }
        if (existing.startsAt.getTime() <= Date.now()) {
          throw new ConflictError(
            'EVENT_ALREADY_STARTED',
            'Cannot book tickets for an event that has already started',
          );
        }
        throw new ConflictError(
          'INSUFFICIENT_SEATS',
          existing.availableSeats === 0
            ? 'This event is sold out'
            : `Only ${String(existing.availableSeats)} seats are left`,
        );
      }

      const pricePerTicket = new Prisma.Decimal(reservedEvent.ticketPrice);
      const totalPrice = calculateTotalPrice(pricePerTicket, tickets);

      const booking = await bookingRepository.createBookingInTx(tx, {
        userId,
        eventId: reservedEvent.id,
        tickets,
        pricePerTicket,
        totalPrice,
      });

      return toBookingDto(booking, reservedEvent);
    });
  },

  async listMyBookings(userId: string, query: MyBookingsQuery): Promise<PaginatedBookings> {
    const skip = (query.page - 1) * query.limit;
    const { items, total } = await bookingRepository.findByUser(
      userId,
      query.status,
      skip,
      query.limit,
    );

    return {
      items: items.map((item) => toBookingDto(item, item.event)),
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async getBookingById(
    bookingId: string,
    requesterId: string,
    requesterRole: Role,
  ): Promise<BookingDto> {
    const booking = await bookingRepository.findByIdWithEvent(bookingId);
    // Return 404 (not 403) when a user requests another user's booking to avoid leaking existence.
    if (!booking || (requesterRole !== Role.ADMIN && booking.userId !== requesterId)) {
      throw new NotFoundError('Booking not found');
    }
    return toBookingDto(booking, booking.event);
  },

  async cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
    return bookingRepository.runInTransaction(async (tx) => {
      // Lock/flip booking first, then event row in fixed order to prevent deadlocks and double-cancels.
      const cancelledBooking = await bookingRepository.cancelBookingIfConfirmed(
        tx,
        bookingId,
        userId,
      );
      if (!cancelledBooking) {
        const existing = await bookingRepository.findBookingByIdInTx(tx, bookingId);
        if (!existing || existing.userId !== userId) {
          throw new NotFoundError('Booking not found');
        }
        throw new ConflictError('BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled');
      }

      const restoredEvent = await bookingRepository.restoreSeatsIfEventNotStarted(
        tx,
        cancelledBooking.eventId,
        cancelledBooking.tickets,
      );
      if (!restoredEvent) {
        // Throwing inside the transaction rolls back the booking status flip automatically.
        throw new ConflictError(
          'EVENT_ALREADY_STARTED',
          'Cannot cancel a booking after the event has started',
        );
      }

      return toBookingDto(cancelledBooking, restoredEvent);
    });
  },

  async getAdminStats(): Promise<AdminStatsRow> {
    return bookingRepository.getAdminStats();
  },

  async listAdminBookings(query: AdminBookingsQuery): Promise<PaginatedBookings<AdminBookingDto>> {
    const skip = (query.page - 1) * query.limit;
    const { items, total } = await bookingRepository.findAllAdmin(
      {
        ...(query.status ? { status: query.status } : {}),
        ...(query.eventId ? { eventId: query.eventId } : {}),
      },
      skip,
      query.limit,
    );

    return {
      items: items.map((item) => ({
        ...toBookingDto(item, item.event),
        user: item.user,
      })),
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },
};
