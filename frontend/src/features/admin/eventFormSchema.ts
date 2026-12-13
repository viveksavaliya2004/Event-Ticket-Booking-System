import { z } from 'zod';

export const eventFormSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'Event code must be at least 3 characters')
    .max(30, 'Event code must be at most 30 characters')
    .regex(/^[A-Z0-9-]+$/, 'Only letters, numbers, and hyphens allowed'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(150),
  description: z.string().trim().min(1, 'Description is required').max(5000),
  venue: z.string().trim().min(2, 'Venue must be at least 2 characters').max(150),
  category: z.enum(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'OTHER']),
  eventDate: z.string().min(1, 'Date is required'),
  eventTime: z.string().min(1, 'Time is required'),
  ticketPrice: z.coerce
    .number({ invalid_type_error: 'Ticket price must be a number' })
    .min(0, 'Price cannot be negative')
    .max(1_000_000, 'Price is too large')
    .refine(
      (value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6,
      'Ticket price may have at most 2 decimal places',
    ),
  totalSeats: z.coerce
    .number({ invalid_type_error: 'Total seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'At least 1 seat is required')
    .max(1_000_000, 'Seats count is too large'),
  imageUrl: z
    .union([z.string().trim().url('Please enter a valid URL').max(500), z.literal('')])
    .optional(),
});

export const addSeatsFormSchema = z.object({
  seats: z.coerce
    .number({ invalid_type_error: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'Must add at least 1 seat')
    .max(1_000_000, 'Seats count is too large'),
});

export type EventFormValues = z.infer<typeof eventFormSchema>;
export type AddSeatsFormValues = z.infer<typeof addSeatsFormSchema>;
