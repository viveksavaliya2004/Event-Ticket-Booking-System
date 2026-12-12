import { BookingStatus, EventCategory, Prisma, Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { resetDatabase, testPrisma } from '../helpers/testDb.js';

interface BookingPayload {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: string;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    startsAt: string;
    category: EventCategory;
  };
}

interface AdminStatsPayload {
  totalEvents: number;
  upcomingEvents: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalAvailableSeats: number;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  meta?: { page: number; limit: number; total: number; totalPages: number };
  error?: { code: string; message: string };
}

async function createUserToken(
  app: ReturnType<typeof createApp>,
  email: string,
  role: Role = Role.USER,
): Promise<{ userId: string; token: string }> {
  const passwordHash = await bcrypt.hash('Password123', 6);
  const user = await testPrisma.user.create({
    data: { name: email.split('@')[0] ?? 'User', email, passwordHash, role },
  });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'Password123' });
  const token = (res.body as ApiResponse<{ token: string }>).data?.token ?? '';
  return { userId: user.id, token };
}

describe('Bookings & Admin API (Integration)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('books tickets atomically, snapshots price, persists booking, and preserves price after event update', async () => {
    const { token: userToken } = await createUserToken(app, 'asha@example.com');
    const { token: adminToken } = await createUserToken(app, 'admin@example.com', Role.ADMIN);

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'BK-01',
        name: 'Decimal Concert',
        description: 'Live',
        venue: 'Mumbai',
        category: EventCategory.CONCERT,
        startsAt: new Date(Date.now() + 7 * 86_400_000),
        ticketPrice: new Prisma.Decimal('199.99'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    const body = bookRes.body as ApiResponse<BookingPayload>;
    expect(bookRes.status).toBe(201);
    expect(body.data?.tickets).toBe(3);
    expect(body.data?.pricePerTicket).toBe('199.99');
    expect(body.data?.totalPrice).toBe('599.97');
    expect(body.data?.status).toBe(BookingStatus.CONFIRMED);
    expect(body.data?.canCancel).toBe(true);

    const updatedEvent = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(updatedEvent.availableSeats).toBe(7);

    // Update event ticketPrice later and ensure booking snapshot remains 199.99 / 599.97.
    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 999 });

    const getRes = await request(app)
      .get(`/api/bookings/${body.data?.id ?? ''}`)
      .set('Authorization', `Bearer ${userToken}`);
    const fetched = getRes.body as ApiResponse<BookingPayload>;
    expect(getRes.status).toBe(200);
    expect(fetched.data?.pricePerTicket).toBe('199.99');
    expect(fetched.data?.totalPrice).toBe('599.97');
  });

  it('rejects invalid quantities, insufficient seats, and past events without altering available seats', async () => {
    const { token } = await createUserToken(app, 'buyer@example.com');

    const futureEvent = await testPrisma.event.create({
      data: {
        eventCode: 'BK-VAL-1',
        name: 'Future Event',
        description: 'Desc',
        venue: 'Venue',
        category: EventCategory.CONFERENCE,
        startsAt: new Date(Date.now() + 5 * 86_400_000),
        ticketPrice: new Prisma.Decimal('100.00'),
        totalSeats: 4,
        availableSeats: 4,
      },
    });

    const pastEvent = await testPrisma.event.create({
      data: {
        eventCode: 'BK-PAST-1',
        name: 'Past Event',
        description: 'Desc',
        venue: 'Venue',
        category: EventCategory.CONFERENCE,
        startsAt: new Date(Date.now() - 60_000),
        ticketPrice: new Prisma.Decimal('100.00'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    for (const badBody of [
      { tickets: 0 },
      { tickets: -1 },
      { tickets: 1.5 },
      { tickets: '2' },
      {},
    ]) {
      const r = await request(app)
        .post(`/api/events/${futureEvent.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send(badBody);
      expect(r.status).toBe(400);
    }

    const tooMany = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 5 });
    expect(tooMany.status).toBe(409);
    expect((tooMany.body as ApiResponse<never>).error?.code).toBe('INSUFFICIENT_SEATS');

    const pastRes = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    expect(pastRes.status).toBe(409);
    expect((pastRes.body as ApiResponse<never>).error?.code).toBe('EVENT_ALREADY_STARTED');

    const freshFuture = await testPrisma.event.findUniqueOrThrow({ where: { id: futureEvent.id } });
    const freshPast = await testPrisma.event.findUniqueOrThrow({ where: { id: pastEvent.id } });
    expect(freshFuture.availableSeats).toBe(4);
    expect(freshPast.availableSeats).toBe(10);
  });

  it('handles cancellation ownership (404), seat restoration, double cancel (409), and started event (409)', async () => {
    const { token: ownerToken } = await createUserToken(app, 'owner@example.com');
    const { token: otherToken } = await createUserToken(app, 'other@example.com');

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'CN-01',
        name: 'Theatre Show',
        description: 'Play',
        venue: 'Stage',
        category: EventCategory.THEATRE,
        startsAt: new Date(Date.now() + 3 * 86_400_000),
        ticketPrice: new Prisma.Decimal('400.00'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 3 });
    const bookingId = (bookRes.body as ApiResponse<BookingPayload>).data?.id ?? '';

    const otherGet = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherGet.status).toBe(404);

    const otherCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherCancel.status).toBe(404);

    // Concurrent double-cancel race: exactly one 200 and one 409, seats restored once.
    const [c1, c2] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
    ]);
    const statuses = [c1.status, c2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const afterCancelEvent = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(afterCancelEvent.availableSeats).toBe(10);

    // Cannot cancel a booking once the event has started.
    const startedEvent = await testPrisma.event.create({
      data: {
        eventCode: 'CN-PAST',
        name: 'Started Event',
        description: 'Play',
        venue: 'Stage',
        category: EventCategory.THEATRE,
        startsAt: new Date(Date.now() + 86_400_000),
        ticketPrice: new Prisma.Decimal('400.00'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });
    const bookStarted = await request(app)
      .post(`/api/events/${startedEvent.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 2 });
    const startedBookingId = (bookStarted.body as ApiResponse<BookingPayload>).data?.id ?? '';

    await testPrisma.event.update({
      where: { id: startedEvent.id },
      data: { startsAt: new Date(Date.now() - 10_000) },
    });

    const lateCancel = await request(app)
      .post(`/api/bookings/${startedBookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(lateCancel.status).toBe(409);
    expect((lateCancel.body as ApiResponse<never>).error?.code).toBe('EVENT_ALREADY_STARTED');

    const startedEventAfter = await testPrisma.event.findUniqueOrThrow({
      where: { id: startedEvent.id },
    });
    expect(startedEventAfter.availableSeats).toBe(8);
  });

  it('prevents overselling under 50 parallel booking requests for 5 seats', async () => {
    const event = await testPrisma.event.create({
      data: {
        eventCode: 'RACE-50',
        name: 'High Demand Finale',
        description: 'Hot event',
        venue: 'Main Arena',
        category: EventCategory.SPORTS,
        startsAt: new Date(Date.now() + 10 * 86_400_000),
        ticketPrice: new Prisma.Decimal('500.00'),
        totalSeats: 5,
        availableSeats: 5,
      },
    });

    const userTokens = await Promise.all(
      Array.from({ length: 50 }, (_, idx) =>
        createUserToken(app, `racer${String(idx)}@example.com`),
      ),
    );

    const responses = await Promise.all(
      userTokens.map(({ token }) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(5);
    expect(conflicts).toHaveLength(45);
    for (const c of conflicts) {
      expect((c.body as ApiResponse<never>).error?.code).toBe('INSUFFICIENT_SEATS');
    }

    const updated = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
    const bookingCount = await testPrisma.booking.count({ where: { eventId: event.id } });
    expect(updated.availableSeats).toBe(0);
    expect(bookingCount).toBe(5);
  });

  it('returns /api/bookings/me, /api/admin/stats, and /api/admin/bookings with proper RBAC', async () => {
    const { token: userToken } = await createUserToken(app, 'user@example.com', Role.USER);
    const { token: adminToken } = await createUserToken(app, 'admin@example.com', Role.ADMIN);

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'ADM-01',
        name: 'Admin Overview Concert',
        description: 'Desc',
        venue: 'Hall',
        category: EventCategory.CONCERT,
        startsAt: new Date(Date.now() + 7 * 86_400_000),
        ticketPrice: new Prisma.Decimal('250.00'),
        totalSeats: 20,
        availableSeats: 20,
      },
    });

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    const myRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myRes.status).toBe(200);
    expect((myRes.body as ApiResponse<BookingPayload[]>).data).toHaveLength(1);

    const forbiddenStats = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenStats.status).toBe(403);

    const statsRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    const statsBody = statsRes.body as ApiResponse<AdminStatsPayload>;
    expect(statsRes.status).toBe(200);
    expect(statsBody.data?.totalEvents).toBe(1);
    expect(statsBody.data?.confirmedBookings).toBe(1);
    expect(statsBody.data?.totalAvailableSeats).toBe(18);

    const allBookingsRes = await request(app)
      .get('/api/admin/bookings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allBookingsRes.status).toBe(200);
    expect((allBookingsRes.body as ApiResponse<unknown[]>).data).toHaveLength(1);
  });

  it('maintains seat invariant under mixed-quantity parallel bookings and interleaved cancel/add-seats', async () => {
    const { token: adminToken } = await createUserToken(app, 'admin@example.com', Role.ADMIN);
    const event = await testPrisma.event.create({
      data: {
        eventCode: 'MIX-10',
        name: 'Mixed Concurrency',
        description: 'Race',
        venue: 'Arena',
        category: EventCategory.CONCERT,
        startsAt: new Date(Date.now() + 8 * 86_400_000),
        ticketPrice: new Prisma.Decimal('300.00'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const buyers = await Promise.all([
      createUserToken(app, 'm1@example.com'),
      createUserToken(app, 'm2@example.com'),
      createUserToken(app, 'm3@example.com'),
      createUserToken(app, 'm4@example.com'),
    ]);
    const quantities = [3, 4, 5, 6];

    await Promise.all(
      buyers.map(({ token }, i) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: quantities[i] }),
      ),
    );

    const midEvent = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
    const midBookings = await testPrisma.booking.findMany({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
    });
    const confirmedSum = midBookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(confirmedSum).toBeLessThanOrEqual(10);
    expect(midEvent.totalSeats - midEvent.availableSeats).toBe(confirmedSum);

    // Interleave a cancellation + new booking + add-seats
    const firstBooking = midBookings[0];
    const ownerBuyer = firstBooking
      ? buyers.find((b) => b.userId === firstBooking.userId)
      : undefined;
    if (firstBooking && ownerBuyer) {
      await Promise.all([
        request(app)
          .post(`/api/bookings/${firstBooking.id}/cancel`)
          .set('Authorization', `Bearer ${ownerBuyer.token}`),
        request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 5 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${buyers[0].token}`)
          .send({ tickets: 2 }),
      ]);
    }

    const finalEvent = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
    const finalBookings = await testPrisma.booking.findMany({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
    });
    const finalSum = finalBookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(finalEvent.totalSeats - finalEvent.availableSeats).toBe(finalSum);
  });
});
