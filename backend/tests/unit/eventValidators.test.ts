import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { ValidationError } from '../../src/errors/AppError.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import {
  createEventSchema,
  searchEventsQuerySchema,
} from '../../src/validators/eventValidators.js';

describe('eventValidators & errorHandler unit tests', () => {
  it('validates event search date and price ranges', () => {
    expect(
      searchEventsQuerySchema.safeParse({
        query: { dateFrom: '2026-12-20', dateTo: '2026-12-10' },
      }).success,
    ).toBe(false);

    expect(
      searchEventsQuerySchema.safeParse({
        query: { minPrice: '1000', maxPrice: '500' },
      }).success,
    ).toBe(false);

    expect(
      searchEventsQuerySchema.safeParse({
        query: { dateFrom: '2026-12-10', dateTo: '2026-12-20', minPrice: '100', maxPrice: '500' },
      }).success,
    ).toBe(true);
  });

  it('rejects more than 2 decimal places on ticketPrice', () => {
    const res = createEventSchema.safeParse({
      body: {
        eventCode: 'DEC-01',
        name: 'Test Event',
        description: 'Desc',
        venue: 'Venue',
        category: 'CONCERT',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        ticketPrice: 99.999,
        totalSeats: 10,
      },
    });
    expect(res.success).toBe(false);
  });

  it('formats AppError and unknown Error safely without leaking internals', async () => {
    const app = express();
    app.get('/validation', (_req, _res, next) => {
      next(new ValidationError('Bad input', [{ field: 'tickets', message: 'Required' }]));
    });
    app.get('/crash', (_req, _res, next) => {
      next(new Error('secret db string'));
    });
    app.use(errorHandler);

    const valRes = await request(app).get('/validation');
    expect(valRes.status).toBe(400);

    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const crashRes = await request(app).get('/crash');
    expect(crashRes.status).toBe(500);
    expect(crashRes.body).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: [],
      },
    });
    spy.mockRestore();
  });
});
