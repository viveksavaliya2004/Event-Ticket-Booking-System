import { Prisma, type Event, type EventCategory } from '@prisma/client';
import { ConflictError } from '../errors/AppError.js';
import { prisma } from './prisma.js';

export interface CreateEventRecord {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPrice: Prisma.Decimal;
  totalSeats: number;
  availableSeats: number;
  imageUrl: string | null;
}

export interface EventSearchCriteria {
  includePast: boolean;
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date;
  dateTo?: Date;
  minPrice?: Prisma.Decimal;
  maxPrice?: Prisma.Decimal;
  sort: 'startsAt' | 'price' | 'name';
  order: 'asc' | 'desc';
  skip: number;
  take: number;
}

function mapUniqueViolation(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new ConflictError('DUPLICATE_EVENT_CODE', 'An event with this code already exists');
  }
  throw error;
}

function buildWhereClause(
  criteria: Omit<EventSearchCriteria, 'sort' | 'order' | 'skip' | 'take'>,
): Prisma.EventWhereInput {
  const startsAtFilter: Prisma.DateTimeFilter = {};
  if (!criteria.includePast) {
    startsAtFilter.gt = new Date();
  }
  if (criteria.dateFrom) {
    startsAtFilter.gte =
      startsAtFilter.gt && startsAtFilter.gt > criteria.dateFrom
        ? startsAtFilter.gt
        : criteria.dateFrom;
  }
  if (criteria.dateTo) {
    startsAtFilter.lte = criteria.dateTo;
  }

  const ticketPriceFilter: Prisma.DecimalFilter = {};
  if (criteria.minPrice !== undefined) {
    ticketPriceFilter.gte = criteria.minPrice;
  }
  if (criteria.maxPrice !== undefined) {
    ticketPriceFilter.lte = criteria.maxPrice;
  }

  return {
    ...(Object.keys(startsAtFilter).length > 0 ? { startsAt: startsAtFilter } : {}),
    ...(criteria.name ? { name: { contains: criteria.name, mode: 'insensitive' } } : {}),
    ...(criteria.venue ? { venue: { contains: criteria.venue, mode: 'insensitive' } } : {}),
    ...(criteria.category ? { category: criteria.category } : {}),
    ...(Object.keys(ticketPriceFilter).length > 0 ? { ticketPrice: ticketPriceFilter } : {}),
  };
}

export const eventRepository = {
  async create(data: CreateEventRecord): Promise<Event> {
    try {
      return await prisma.event.create({ data });
    } catch (error) {
      mapUniqueViolation(error);
    }
  },

  async findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  },

  async findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { eventCode } });
  },

  async findMany(criteria: EventSearchCriteria): Promise<{ items: Event[]; total: number }> {
    const where = buildWhereClause(criteria);
    const orderBy: Prisma.EventOrderByWithRelationInput =
      criteria.sort === 'price'
        ? { ticketPrice: criteria.order }
        : criteria.sort === 'name'
          ? { name: criteria.order }
          : { startsAt: criteria.order };

    const [items, total] = await prisma.$transaction([
      prisma.event.findMany({
        where,
        orderBy,
        skip: criteria.skip,
        take: criteria.take,
      }),
      prisma.event.count({ where }),
    ]);

    return { items, total };
  },

  async runInTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(fn);
  },

  async findByIdForUpdate(tx: Prisma.TransactionClient, id: string): Promise<Event | null> {
    const rows = await tx.$queryRaw<Event[]>`
      SELECT
        id,
        event_code AS "eventCode",
        name,
        description,
        venue,
        category,
        starts_at AS "startsAt",
        ticket_price AS "ticketPrice",
        total_seats AS "totalSeats",
        available_seats AS "availableSeats",
        image_url AS "imageUrl",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM events
      WHERE id = ${id}::uuid
      FOR UPDATE
    `;
    return rows[0] ?? null;
  },

  async updateInTransaction(
    tx: Prisma.TransactionClient,
    id: string,
    data: Prisma.EventUpdateInput,
  ): Promise<Event> {
    try {
      return await tx.event.update({ where: { id }, data });
    } catch (error) {
      mapUniqueViolation(error);
    }
  },

  async countBookings(eventId: string): Promise<number> {
    return prisma.booking.count({ where: { eventId } });
  },

  async deleteById(id: string): Promise<Event | null> {
    try {
      return await prisma.event.delete({ where: { id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  },

  async addSeatsAtomic(id: string, seats: number): Promise<Event | null> {
    try {
      return await prisma.event.update({
        where: { id },
        data: {
          totalSeats: { increment: seats },
          availableSeats: { increment: seats },
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  },
};
