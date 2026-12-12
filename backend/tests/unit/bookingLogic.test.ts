import { BookingStatus, EventCategory, Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { calculateTotalPrice, toBookingDto } from '../../src/services/bookingService.js';
import { bookEventSchema } from '../../src/validators/bookingValidators.js';

describe('booking logic unit tests', () => {
  it('computes decimal-exact total price without floating point drift', () => {
    const price = new Prisma.Decimal('199.99');
    expect(calculateTotalPrice(price, 3).toFixed(2)).toBe('599.97');
    expect(calculateTotalPrice(new Prisma.Decimal('0.00'), 5).toFixed(2)).toBe('0.00');
  });

  it('sets canCancel true only for CONFIRMED bookings of future events', () => {
    const baseBooking = {
      id: 'b1',
      userId: 'u1',
      eventId: 'e1',
      tickets: 2,
      pricePerTicket: new Prisma.Decimal('100.00'),
      totalPrice: new Prisma.Decimal('200.00'),
      status: BookingStatus.CONFIRMED,
      bookedAt: new Date(),
      cancelledAt: null,
      updatedAt: new Date(),
    };
    const futureEvent = {
      id: 'e1',
      eventCode: 'FUT-1',
      name: 'Future',
      venue: 'Hall',
      startsAt: new Date(Date.now() + 60_000),
      category: EventCategory.CONCERT,
    };
    const pastEvent = {
      ...futureEvent,
      startsAt: new Date(Date.now() - 60_000),
    };

    expect(toBookingDto(baseBooking, futureEvent).canCancel).toBe(true);
    expect(toBookingDto(baseBooking, pastEvent).canCancel).toBe(false);
    expect(
      toBookingDto(
        { ...baseBooking, status: BookingStatus.CANCELLED, cancelledAt: new Date() },
        futureEvent,
      ).canCancel,
    ).toBe(false);
  });

  it('validates booking ticket quantity strictly as positive integer', () => {
    const validId = '00000000-0000-4000-8000-000000000001';
    expect(
      bookEventSchema.safeParse({ params: { id: validId }, body: { tickets: 1 } }).success,
    ).toBe(true);
    expect(
      bookEventSchema.safeParse({ params: { id: validId }, body: { tickets: 0 } }).success,
    ).toBe(false);
    expect(
      bookEventSchema.safeParse({ params: { id: validId }, body: { tickets: 1.5 } }).success,
    ).toBe(false);
    expect(
      bookEventSchema.safeParse({ params: { id: validId }, body: { tickets: '2' } }).success,
    ).toBe(false);
  });
});
