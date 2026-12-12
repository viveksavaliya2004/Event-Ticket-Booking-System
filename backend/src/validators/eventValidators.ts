import { EventCategory } from '@prisma/client';
import { z } from 'zod';

const eventCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, 'Event code must be at least 3 characters')
  .max(30, 'Event code must be at most 30 characters')
  .regex(/^[A-Z0-9-]+$/, 'Event code may only contain letters, numbers, and hyphens');

const ticketPriceSchema = z
  .number({ invalid_type_error: 'Ticket price must be a number' })
  .finite('Ticket price must be finite')
  .min(0, 'Ticket price cannot be negative')
  .max(1_000_000, 'Ticket price is too large')
  .refine(
    (value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6,
    'Ticket price may have at most 2 decimal places',
  );

const imageUrlValueSchema = z.union([
  z.string().trim().url('Image URL must be a valid URL').max(500),
  z.literal(''),
  z.null(),
]);

const createImageUrlSchema = imageUrlValueSchema
  .optional()
  .transform((val) => (val === '' || val === undefined ? null : val));

const updateImageUrlSchema = imageUrlValueSchema
  .optional()
  .transform((val) => (val === '' ? null : val));

function parseDateParam(raw: string, endOfDayIfDateOnly: boolean): Date | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const suffix = endOfDayIfDateOnly ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    const d = new Date(`${trimmed}${suffix}`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const eventIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid event ID'),
  }),
});

export const createEventSchema = z.object({
  body: z
    .object({
      eventCode: eventCodeSchema,
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(150),
      description: z.string().trim().min(1, 'Description is required').max(5000),
      venue: z.string().trim().min(2, 'Venue must be at least 2 characters').max(150),
      category: z.nativeEnum(EventCategory),
      startsAt: z
        .string()
        .datetime({ message: 'startsAt must be a valid ISO 8601 datetime' })
        .refine((val) => new Date(val).getTime() > Date.now(), 'Event date must be in the future'),
      ticketPrice: ticketPriceSchema,
      totalSeats: z.number().int('Total seats must be an integer').min(1).max(1_000_000),
      imageUrl: createImageUrlSchema,
    })
    .strict(),
});

export const updateEventSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid event ID'),
  }),
  body: z
    .object({
      eventCode: eventCodeSchema.optional(),
      name: z.string().trim().min(2).max(150).optional(),
      description: z.string().trim().min(1).max(5000).optional(),
      venue: z.string().trim().min(2).max(150).optional(),
      category: z.nativeEnum(EventCategory).optional(),
      startsAt: z
        .string()
        .datetime({ message: 'startsAt must be a valid ISO 8601 datetime' })
        .optional(),
      ticketPrice: ticketPriceSchema.optional(),
      totalSeats: z.number().int('Total seats must be an integer').min(1).max(1_000_000).optional(),
      imageUrl: updateImageUrlSchema,
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided'),
});

export const addSeatsSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid event ID'),
  }),
  body: z
    .object({
      seats: z
        .number({ invalid_type_error: 'Seats must be a number' })
        .int('Seats must be an integer')
        .min(1, 'Seats to add must be at least 1')
        .max(1_000_000, 'Seats count is too large'),
    })
    .strict(),
});

export const listEventsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    includePast: z.enum(['true', 'false']).optional(),
  }),
});

export const searchEventsQuerySchema = z.object({
  query: z
    .object({
      name: z.string().trim().min(1).max(150).optional(),
      venue: z.string().trim().min(1).max(150).optional(),
      category: z.nativeEnum(EventCategory).optional(),
      dateFrom: z.string().trim().optional(),
      dateTo: z.string().trim().optional(),
      minPrice: z.coerce.number().finite().min(0).optional(),
      maxPrice: z.coerce.number().finite().min(0).optional(),
      sort: z.enum(['startsAt', 'price', 'name']).default('startsAt'),
      order: z.enum(['asc', 'desc']).default('asc'),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(12),
      includePast: z.enum(['true', 'false']).optional(),
    })
    .superRefine((q, ctx) => {
      const from = q.dateFrom ? parseDateParam(q.dateFrom, false) : null;
      const to = q.dateTo ? parseDateParam(q.dateTo, true) : null;

      if (q.dateFrom && !from) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dateFrom'],
          message: 'dateFrom must be a valid ISO date',
        });
      }
      if (q.dateTo && !to) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dateTo'],
          message: 'dateTo must be a valid ISO date',
        });
      }
      if (from && to && from.getTime() > to.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dateFrom'],
          message: 'dateFrom cannot be after dateTo',
        });
      }
      if (q.minPrice !== undefined && q.maxPrice !== undefined && q.minPrice > q.maxPrice) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['minPrice'],
          message: 'minPrice cannot exceed maxPrice',
        });
      }
    }),
});

export type CreateEventInput = z.infer<typeof createEventSchema>['body'];
export type UpdateEventInput = z.infer<typeof updateEventSchema>['body'];
export type AddSeatsInput = z.infer<typeof addSeatsSchema>['body'];
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>['query'];
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>['query'];
export { parseDateParam };
