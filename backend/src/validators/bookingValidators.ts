import { BookingStatus } from '@prisma/client';
import { z } from 'zod';

export const bookEventSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid event ID'),
  }),
  body: z
    .object({
      tickets: z
        .number({ invalid_type_error: 'Tickets must be a number' })
        .int('Tickets must be a whole number')
        .min(1, 'Must book at least 1 ticket')
        .max(1_000_000, 'Ticket count is too large'),
    })
    .strict(),
});

export const bookingIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid booking ID'),
  }),
});

export const myBookingsQuerySchema = z.object({
  query: z.object({
    status: z.nativeEnum(BookingStatus).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  }),
});

export const adminBookingsQuerySchema = z.object({
  query: z.object({
    status: z.nativeEnum(BookingStatus).optional(),
    eventId: z.string().uuid('Invalid event ID').optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  }),
});

export type BookEventInput = z.infer<typeof bookEventSchema>['body'];
export type MyBookingsQuery = z.infer<typeof myBookingsQuerySchema>['query'];
export type AdminBookingsQuery = z.infer<typeof adminBookingsQuerySchema>['query'];
