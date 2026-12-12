import { BookingStatus, EventCategory, Prisma, Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { resetDatabase, testPrisma } from '../helpers/testDb.js';

interface EventPayload {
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
  hasStarted: boolean;
  isSoldOut: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  meta?: { page: number; limit: number; total: number; totalPages: number };
  error?: { code: string; message: string; details: Array<{ field?: string; message: string }> };
}

async function createUserAndLogin(
  app: ReturnType<typeof createApp>,
  email: string,
  role: Role,
): Promise<{ token: string; userId: string }> {
  const passwordHash = await bcrypt.hash('Password123', 10);
  const user = await testPrisma.user.create({
    data: { name: role === Role.ADMIN ? 'Admin' : 'User', email, passwordHash, role },
  });
  const loginRes = await request(app).post('/api/auth/login').send({
    email,
    password: 'Password123',
  });
  const token = (loginRes.body as ApiResponse<{ token: string }>).data?.token ?? '';
  return { token, userId: user.id };
}

describe('Events API (Integration)', () => {
  const app = createApp();
  const futureDate = (days: number): string =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('rejects unauthenticated requests with 401 and USER admin mutations with 403', async () => {
    const anon = await request(app).get('/api/events');
    expect(anon.status).toBe(401);

    const { token: userToken } = await createUserAndLogin(app, 'user@example.com', Role.USER);
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'EVT-101',
        name: 'Forbidden Event',
        description: 'Desc',
        venue: 'Venue',
        category: 'CONCERT',
        startsAt: futureDate(5),
        ticketPrice: 500,
        totalSeats: 100,
      });

    expect(createRes.status).toBe(403);
  });

  it('allows ADMIN to create event with uppercased code and rejects duplicates regardless of case', async () => {
    const { token: adminToken } = await createUserAndLogin(app, 'admin@example.com', Role.ADMIN);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: '  con-2026  ',
        name: 'Rock Night',
        description: 'Live rock concert',
        venue: 'Mumbai Arena',
        category: 'CONCERT',
        startsAt: futureDate(10),
        ticketPrice: 1499.5,
        totalSeats: 100,
      });

    const body = res.body as ApiResponse<EventPayload>;
    expect(res.status).toBe(201);
    expect(body.success).toBe(true);
    expect(body.data?.eventCode).toBe('CON-2026');
    expect(body.data?.ticketPrice).toBe('1499.50');
    expect(body.data?.availableSeats).toBe(100);
    expect(body.data?.hasStarted).toBe(false);
    expect(body.data?.isSoldOut).toBe(false);

    const dup = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CON-2026',
        name: 'Duplicate',
        description: 'Desc',
        venue: 'Venue',
        category: 'CONCERT',
        startsAt: futureDate(12),
        ticketPrice: 100,
        totalSeats: 20,
      });

    const dupBody = dup.body as ApiResponse<never>;
    expect(dup.status).toBe(409);
    expect(dupBody.error?.code).toBe('DUPLICATE_EVENT_CODE');
  });

  it('rejects past dates, negative prices, and zero seats on create', async () => {
    const { token: adminToken } = await createUserAndLogin(app, 'admin@example.com', Role.ADMIN);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BAD-01',
        name: 'Past Event',
        description: 'Desc',
        venue: 'Venue',
        category: 'CONCERT',
        startsAt: futureDate(-2),
        ticketPrice: -10,
        totalSeats: 0,
      });

    expect(res.status).toBe(400);
    expect((res.body as ApiResponse<never>).error?.code).toBe('VALIDATION_ERROR');
  });

  it('lists upcoming events paginated, searches and filters by name, venue, category, date range, and price range', async () => {
    const { token: userToken } = await createUserAndLogin(app, 'user@example.com', Role.USER);
    const { token: adminToken } = await createUserAndLogin(app, 'admin@example.com', Role.ADMIN);

    await testPrisma.event.createMany({
      data: [
        {
          eventCode: 'PAST-01',
          name: 'Past Jazz',
          description: 'Old',
          venue: 'Mumbai',
          category: EventCategory.CONCERT,
          startsAt: new Date(Date.now() - 86_400_000),
          ticketPrice: new Prisma.Decimal('500.00'),
          totalSeats: 50,
          availableSeats: 50,
        },
        {
          eventCode: 'UP-01',
          name: 'Indie Rock Mumbai',
          description: 'Rock',
          venue: 'Mumbai Arena',
          category: EventCategory.CONCERT,
          startsAt: new Date(Date.now() + 3 * 86_400_000),
          ticketPrice: new Prisma.Decimal('1000.00'),
          totalSeats: 50,
          availableSeats: 50,
        },
        {
          eventCode: 'UP-02',
          name: 'Tech Conf Bengaluru',
          description: 'Conf',
          venue: 'Bengaluru Hall',
          category: EventCategory.CONFERENCE,
          startsAt: new Date(Date.now() + 10 * 86_400_000),
          ticketPrice: new Prisma.Decimal('2500.00'),
          totalSeats: 50,
          availableSeats: 50,
        },
      ],
    });

    const listRes = await request(app)
      .get('/api/events?page=1&limit=10')
      .set('Authorization', `Bearer ${userToken}`);
    const listBody = listRes.body as ApiResponse<EventPayload[]>;
    expect(listRes.status).toBe(200);
    expect(listBody.data).toHaveLength(2);
    expect(listBody.data?.[0]?.eventCode).toBe('UP-01');
    expect(listBody.meta?.total).toBe(2);

    const adminPastRes = await request(app)
      .get('/api/events?includePast=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect((adminPastRes.body as ApiResponse<EventPayload[]>).data).toHaveLength(3);

    const searchRes = await request(app)
      .get('/api/events/search?name=rock&venue=mumbai&category=CONCERT&minPrice=500&maxPrice=1500')
      .set('Authorization', `Bearer ${userToken}`);
    const searchBody = searchRes.body as ApiResponse<EventPayload[]>;
    expect(searchRes.status).toBe(200);
    expect(searchBody.data).toHaveLength(1);
    expect(searchBody.data?.[0]?.eventCode).toBe('UP-01');

    const badRange = await request(app)
      .get('/api/events/search?minPrice=2000&maxPrice=500')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badRange.status).toBe(400);
  });

  it('supports GET /:id, PUT /:id seat delta & SEATS_BELOW_BOOKED, add-seats, and DELETE protection', async () => {
    const { token: adminToken, userId: adminId } = await createUserAndLogin(
      app,
      'admin@example.com',
      Role.ADMIN,
    );

    const created = await testPrisma.event.create({
      data: {
        eventCode: 'UPD-01',
        name: 'Stage Play',
        description: 'Drama',
        venue: 'Prithvi',
        category: EventCategory.THEATRE,
        startsAt: new Date(Date.now() + 7 * 86_400_000),
        ticketPrice: new Prisma.Decimal('800.00'),
        totalSeats: 20,
        availableSeats: 5,
      },
    });

    const getRes = await request(app)
      .get(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.status).toBe(200);

    const badDelta = await request(app)
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 10 });
    expect(badDelta.status).toBe(409);
    expect((badDelta.body as ApiResponse<never>).error?.code).toBe('SEATS_BELOW_BOOKED');

    const goodUpdate = await request(app)
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 30, ticketPrice: 950 });
    const updBody = goodUpdate.body as ApiResponse<EventPayload>;
    expect(goodUpdate.status).toBe(200);
    expect(updBody.data?.totalSeats).toBe(30);
    expect(updBody.data?.availableSeats).toBe(15);
    expect(updBody.data?.ticketPrice).toBe('950.00');

    const addSeats = await request(app)
      .post(`/api/events/${created.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 25 });
    expect(addSeats.status).toBe(200);
    expect((addSeats.body as ApiResponse<EventPayload>).data?.totalSeats).toBe(55);
    expect((addSeats.body as ApiResponse<EventPayload>).data?.availableSeats).toBe(40);

    await testPrisma.booking.create({
      data: {
        userId: adminId,
        eventId: created.id,
        tickets: 1,
        pricePerTicket: new Prisma.Decimal('950.00'),
        totalPrice: new Prisma.Decimal('950.00'),
        status: BookingStatus.CONFIRMED,
      },
    });

    const blockedDelete = await request(app)
      .delete(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blockedDelete.status).toBe(409);
    expect((blockedDelete.body as ApiResponse<never>).error?.code).toBe('EVENT_HAS_BOOKINGS');

    const cleanEvent = await testPrisma.event.create({
      data: {
        eventCode: 'DEL-01',
        name: 'Deletable Event',
        description: 'None',
        venue: 'Hall',
        category: EventCategory.OTHER,
        startsAt: new Date(Date.now() + 7 * 86_400_000),
        ticketPrice: new Prisma.Decimal('100.00'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });
    const deleted = await request(app)
      .delete(`/api/events/${cleanEvent.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(200);
    expect((deleted.body as ApiResponse<{ id: string }>).data?.id).toBe(cleanEvent.id);
  });
});
