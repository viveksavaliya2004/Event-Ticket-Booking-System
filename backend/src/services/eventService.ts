import { Prisma, Role, type Event, type EventCategory } from '@prisma/client';
import { ConflictError, NotFoundError } from '../errors/AppError.js';
import { eventRepository } from '../repositories/eventRepository.js';
import {
  parseDateParam,
  type CreateEventInput,
  type ListEventsQuery,
  type SearchEventsQuery,
  type UpdateEventInput,
} from '../validators/eventValidators.js';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  hasStarted: boolean;
  isSoldOut: boolean;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedEvents {
  items: EventDto[];
  meta: PaginationMeta;
}

export function toEventDto(event: Event): EventDto {
  const startsAtDate = event.startsAt instanceof Date ? event.startsAt : new Date(event.startsAt);
  const createdAtDate =
    event.createdAt instanceof Date ? event.createdAt : new Date(event.createdAt);
  const updatedAtDate =
    event.updatedAt instanceof Date ? event.updatedAt : new Date(event.updatedAt);

  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    startsAt: startsAtDate.toISOString(),
    ticketPrice: Number(event.ticketPrice).toFixed(2),
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    imageUrl: event.imageUrl,
    createdAt: createdAtDate.toISOString(),
    updatedAt: updatedAtDate.toISOString(),
    hasStarted: startsAtDate.getTime() <= Date.now(),
    isSoldOut: event.availableSeats === 0,
  };
}

function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export const eventService = {
  async createEvent(input: CreateEventInput): Promise<EventDto> {
    const existing = await eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new ConflictError('DUPLICATE_EVENT_CODE', 'An event with this code already exists');
    }

    const created = await eventRepository.create({
      eventCode: input.eventCode,
      name: input.name,
      description: input.description,
      venue: input.venue,
      category: input.category,
      startsAt: new Date(input.startsAt),
      ticketPrice: new Prisma.Decimal(input.ticketPrice.toFixed(2)),
      totalSeats: input.totalSeats,
      availableSeats: input.totalSeats,
      imageUrl: input.imageUrl ?? null,
    });

    return toEventDto(created);
  },

  async listEvents(query: ListEventsQuery, requesterRole: Role): Promise<PaginatedEvents> {
    const includePast = requesterRole === Role.ADMIN && query.includePast === 'true';
    const skip = (query.page - 1) * query.limit;

    const { items, total } = await eventRepository.findMany({
      includePast,
      sort: 'startsAt',
      order: 'asc',
      skip,
      take: query.limit,
    });

    return {
      items: items.map(toEventDto),
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async searchEvents(query: SearchEventsQuery, requesterRole: Role): Promise<PaginatedEvents> {
    const includePast = requesterRole === Role.ADMIN && query.includePast === 'true';
    const skip = (query.page - 1) * query.limit;
    const dateFrom = query.dateFrom
      ? (parseDateParam(query.dateFrom, false) ?? undefined)
      : undefined;
    const dateTo = query.dateTo ? (parseDateParam(query.dateTo, true) ?? undefined) : undefined;

    const { items, total } = await eventRepository.findMany({
      includePast,
      ...(query.name ? { name: query.name } : {}),
      ...(query.venue ? { venue: query.venue } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(dateFrom ? { dateFrom } : {}),
      ...(dateTo ? { dateTo } : {}),
      ...(query.minPrice !== undefined
        ? { minPrice: new Prisma.Decimal(query.minPrice.toFixed(2)) }
        : {}),
      ...(query.maxPrice !== undefined
        ? { maxPrice: new Prisma.Decimal(query.maxPrice.toFixed(2)) }
        : {}),
      sort: query.sort,
      order: query.order,
      skip,
      take: query.limit,
    });

    return {
      items: items.map(toEventDto),
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async getEventById(id: string): Promise<EventDto> {
    const event = await eventRepository.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    return toEventDto(event);
  },

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const updated = await eventRepository.runInTransaction(async (tx) => {
      // Lock the event row so concurrent seat bookings/edits cannot produce inconsistent availableSeats.
      const current = await eventRepository.findByIdForUpdate(tx, id);
      if (!current) {
        throw new NotFoundError('Event not found');
      }

      const updateData: Prisma.EventUpdateInput = {};

      if (input.eventCode !== undefined) {
        updateData.eventCode = input.eventCode;
      }
      if (input.name !== undefined) {
        updateData.name = input.name;
      }
      if (input.description !== undefined) {
        updateData.description = input.description;
      }
      if (input.venue !== undefined) {
        updateData.venue = input.venue;
      }
      if (input.category !== undefined) {
        updateData.category = input.category;
      }
      if (input.startsAt !== undefined) {
        updateData.startsAt = new Date(input.startsAt);
      }
      if (input.ticketPrice !== undefined) {
        updateData.ticketPrice = new Prisma.Decimal(input.ticketPrice.toFixed(2));
      }
      if (input.imageUrl !== undefined) {
        updateData.imageUrl = input.imageUrl;
      }
      if (input.totalSeats !== undefined) {
        const delta = input.totalSeats - current.totalSeats;
        const nextAvailable = current.availableSeats + delta;
        if (nextAvailable < 0) {
          throw new ConflictError(
            'SEATS_BELOW_BOOKED',
            'Cannot reduce total seats below the number of already booked seats',
          );
        }
        updateData.totalSeats = input.totalSeats;
        updateData.availableSeats = nextAvailable;
      }

      return eventRepository.updateInTransaction(tx, id, updateData);
    });

    return toEventDto(updated);
  },

  async deleteEvent(id: string): Promise<{ id: string }> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const bookingCount = await eventRepository.countBookings(id);
    if (bookingCount > 0) {
      throw new ConflictError(
        'EVENT_HAS_BOOKINGS',
        'Events with existing or cancelled bookings cannot be deleted',
      );
    }

    const deleted = await eventRepository.deleteById(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
    return { id: deleted.id };
  },

  async addSeats(id: string, seats: number): Promise<EventDto> {
    const updated = await eventRepository.addSeatsAtomic(id, seats);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return toEventDto(updated);
  },
};
