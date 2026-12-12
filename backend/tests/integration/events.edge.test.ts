import { EventCategory, Prisma, Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { resetDatabase, testPrisma } from '../helpers/testDb.js';

describe('Events API Edge Cases (Integration)', () => {
  const app = createApp();
  const missingUuid = '00000000-0000-4000-8000-000000000099';

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('returns 404 on missing event for GET, PUT, DELETE, and add-seats, and rejects duplicate code on PUT', async () => {
    const passwordHash = await bcrypt.hash('Password123', 6);
    await testPrisma.user.create({
      data: { name: 'Admin', email: 'admin@example.com', passwordHash, role: Role.ADMIN },
    });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'Password123' });
    const token = (loginRes.body as { data: { token: string } }).data.token;

    expect(
      (await request(app).get(`/api/events/${missingUuid}`).set('Authorization', `Bearer ${token}`))
        .status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .put(`/api/events/${missingUuid}`)
          .set('Authorization', `Bearer ${token}`)
          .send({ name: 'Nope' })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/events/${missingUuid}`)
          .set('Authorization', `Bearer ${token}`)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(`/api/events/${missingUuid}/add-seats`)
          .set('Authorization', `Bearer ${token}`)
          .send({ seats: 5 })
      ).status,
    ).toBe(404);

    const e1 = await testPrisma.event.create({
      data: {
        eventCode: 'ONE-01',
        name: 'First',
        description: 'D1',
        venue: 'V1',
        category: EventCategory.CONCERT,
        startsAt: new Date(Date.now() + 5 * 86_400_000),
        ticketPrice: new Prisma.Decimal('100.00'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });
    const e2 = await testPrisma.event.create({
      data: {
        eventCode: 'TWO-02',
        name: 'Second',
        description: 'D2',
        venue: 'V2',
        category: EventCategory.SPORTS,
        startsAt: new Date(Date.now() + 8 * 86_400_000),
        ticketPrice: new Prisma.Decimal('500.00'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const dupPut = await request(app)
      .put(`/api/events/${e2.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ eventCode: 'one-01' });
    expect(dupPut.status).toBe(409);

    const fullPut = await request(app)
      .put(`/api/events/${e1.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventCode: 'ONE-UPDATED',
        name: 'First Updated',
        description: 'Updated',
        venue: 'New Venue',
        category: 'THEATRE',
        startsAt: new Date(Date.now() + 9 * 86_400_000).toISOString(),
        imageUrl: 'https://example.com/poster.jpg',
      });
    expect(fullPut.status).toBe(200);

    const sortedByPriceDesc = await request(app)
      .get('/api/events/search?sort=price&order=desc')
      .set('Authorization', `Bearer ${token}`);
    expect(sortedByPriceDesc.status).toBe(200);
    const items = (sortedByPriceDesc.body as { data: Array<{ eventCode: string }> }).data;
    expect(items[0]?.eventCode).toBe('TWO-02');
  });
});
