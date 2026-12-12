import { BookingStatus, EventCategory, Prisma, type Booking } from '@prisma/client';
import { prisma } from './prisma.js';

export interface EventSummaryRow {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  startsAt: Date;
  category: EventCategory;
  ticketPrice: Prisma.Decimal;
}

export interface BookingWithEvent extends Booking {
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    startsAt: Date;
    category: EventCategory;
  };
}

export interface AdminBookingWithRelations extends BookingWithEvent {
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface AdminStatsRow {
  totalEvents: number;
  upcomingEvents: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalAvailableSeats: number;
}

export const bookingRepository = {
  async runInTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(fn);
  },

  async decrementSeatsIfAvailable(
    tx: Prisma.TransactionClient,
    eventId: string,
    tickets: number,
  ): Promise<EventSummaryRow | null> {
    // Atomic conditional UPDATE acquires a row-level lock on the event so concurrent buyers serialize safely.
    const rows = await tx.$queryRaw<EventSummaryRow[]>`
      UPDATE events
      SET available_seats = available_seats - ${tickets}, updated_at = now()
      WHERE id = ${eventId}::uuid
        AND available_seats >= ${tickets}
        AND starts_at > now()
      RETURNING
        id,
        event_code AS "eventCode",
        name,
        venue,
        starts_at AS "startsAt",
        category,
        ticket_price AS "ticketPrice"
    `;
    return rows[0] ?? null;
  },

  async findEventSummaryInTx(
    tx: Prisma.TransactionClient,
    eventId: string,
  ): Promise<{ id: string; startsAt: Date; availableSeats: number } | null> {
    return tx.event.findUnique({
      where: { id: eventId },
      select: { id: true, startsAt: true, availableSeats: true },
    });
  },

  async createBookingInTx(
    tx: Prisma.TransactionClient,
    data: {
      userId: string;
      eventId: string;
      tickets: number;
      pricePerTicket: Prisma.Decimal;
      totalPrice: Prisma.Decimal;
    },
  ): Promise<Booking> {
    return tx.booking.create({
      data: {
        userId: data.userId,
        eventId: data.eventId,
        tickets: data.tickets,
        pricePerTicket: data.pricePerTicket,
        totalPrice: data.totalPrice,
        status: BookingStatus.CONFIRMED,
      },
    });
  },

  async cancelBookingIfConfirmed(
    tx: Prisma.TransactionClient,
    bookingId: string,
    userId: string,
  ): Promise<Booking | null> {
    // Conditional status flip prevents double cancellation and double seat restoration under concurrent requests.
    const rows = await tx.$queryRaw<Booking[]>`
      UPDATE bookings
      SET status = 'CANCELLED', cancelled_at = now(), updated_at = now()
      WHERE id = ${bookingId}::uuid
        AND user_id = ${userId}::uuid
        AND status = 'CONFIRMED'
      RETURNING
        id,
        user_id AS "userId",
        event_id AS "eventId",
        tickets,
        price_per_ticket AS "pricePerTicket",
        total_price AS "totalPrice",
        status,
        booked_at AS "bookedAt",
        cancelled_at AS "cancelledAt",
        updated_at AS "updatedAt"
    `;
    return rows[0] ?? null;
  },

  async findBookingByIdInTx(
    tx: Prisma.TransactionClient,
    bookingId: string,
  ): Promise<Booking | null> {
    return tx.booking.findUnique({ where: { id: bookingId } });
  },

  async restoreSeatsIfEventNotStarted(
    tx: Prisma.TransactionClient,
    eventId: string,
    tickets: number,
  ): Promise<Omit<EventSummaryRow, 'ticketPrice'> | null> {
    const rows = await tx.$queryRaw<Array<Omit<EventSummaryRow, 'ticketPrice'>>>`
      UPDATE events
      SET available_seats = available_seats + ${tickets}, updated_at = now()
      WHERE id = ${eventId}::uuid
        AND starts_at > now()
      RETURNING
        id,
        event_code AS "eventCode",
        name,
        venue,
        starts_at AS "startsAt",
        category
    `;
    return rows[0] ?? null;
  },

  async findByIdWithEvent(id: string): Promise<BookingWithEvent | null> {
    return prisma.booking.findUnique({
      where: { id },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            venue: true,
            startsAt: true,
            category: true,
          },
        },
      },
    });
  },

  async findByUser(
    userId: string,
    status: BookingStatus | undefined,
    skip: number,
    take: number,
  ): Promise<{ items: BookingWithEvent[]; total: number }> {
    const where: Prisma.BookingWhereInput = {
      userId,
      ...(status ? { status } : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.booking.findMany({
        where,
        orderBy: { bookedAt: 'desc' },
        skip,
        take,
        include: {
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              venue: true,
              startsAt: true,
              category: true,
            },
          },
        },
      }),
      prisma.booking.count({ where }),
    ]);

    return { items, total };
  },

  async findAllAdmin(
    filters: { status?: BookingStatus; eventId?: string },
    skip: number,
    take: number,
  ): Promise<{ items: AdminBookingWithRelations[]; total: number }> {
    const where: Prisma.BookingWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.eventId ? { eventId: filters.eventId } : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.booking.findMany({
        where,
        orderBy: { bookedAt: 'desc' },
        skip,
        take,
        include: {
          user: { select: { id: true, name: true, email: true } },
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              venue: true,
              startsAt: true,
              category: true,
            },
          },
        },
      }),
      prisma.booking.count({ where }),
    ]);

    return { items, total };
  },

  async getAdminStats(): Promise<AdminStatsRow> {
    const now = new Date();
    const [
      totalEvents,
      upcomingEvents,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      seatAgg,
    ] = await prisma.$transaction([
      prisma.event.count(),
      prisma.event.count({ where: { startsAt: { gt: now } } }),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: BookingStatus.CONFIRMED } }),
      prisma.booking.count({ where: { status: BookingStatus.CANCELLED } }),
      prisma.event.aggregate({ _sum: { availableSeats: true } }),
    ]);

    return {
      totalEvents,
      upcomingEvents,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      totalAvailableSeats: seatAgg._sum.availableSeats ?? 0,
    };
  },
};
