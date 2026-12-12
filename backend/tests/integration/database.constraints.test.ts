import { BookingStatus, EventCategory, Prisma } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seedDatabase } from '../../prisma/seed.js';
import { resetDatabase, testPrisma } from '../helpers/testDb.js';

describe('Database schema, constraints, and seed', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('enforces unique email and unique event_code constraints', async () => {
    await testPrisma.user.create({
      data: {
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: 'hash',
      },
    });

    await expect(
      testPrisma.user.create({
        data: {
          name: 'Alice Two',
          email: 'alice@example.com',
          passwordHash: 'hash2',
        },
      }),
    ).rejects.toThrow();

    await testPrisma.event.create({
      data: {
        eventCode: 'EVT-001',
        name: 'Concert',
        description: 'Desc',
        venue: 'Venue',
        category: EventCategory.CONCERT,
        startsAt: new Date(Date.now() + 86_400_000),
        ticketPrice: new Prisma.Decimal('100.00'),
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    await expect(
      testPrisma.event.create({
        data: {
          eventCode: 'EVT-001',
          name: 'Duplicate',
          description: 'Desc',
          venue: 'Venue',
          category: EventCategory.CONCERT,
          startsAt: new Date(Date.now() + 86_400_000),
          ticketPrice: new Prisma.Decimal('100.00'),
          totalSeats: 10,
          availableSeats: 10,
        },
      }),
    ).rejects.toThrow();
  });

  it('enforces CHECK constraints on events and bookings and ON DELETE RESTRICT', async () => {
    const user = await testPrisma.user.create({
      data: { name: 'Bob', email: 'bob@example.com', passwordHash: 'hash' },
    });

    await expect(
      testPrisma.event.create({
        data: {
          eventCode: 'BAD-SEATS',
          name: 'Bad',
          description: 'Desc',
          venue: 'Venue',
          category: EventCategory.OTHER,
          startsAt: new Date(Date.now() + 86_400_000),
          ticketPrice: new Prisma.Decimal('50.00'),
          totalSeats: 5,
          availableSeats: 6,
        },
      }),
    ).rejects.toThrow();

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'VALID-1',
        name: 'Valid Event',
        description: 'Desc',
        venue: 'Venue',
        category: EventCategory.CONFERENCE,
        startsAt: new Date(Date.now() + 86_400_000),
        ticketPrice: new Prisma.Decimal('200.00'),
        totalSeats: 10,
        availableSeats: 8,
      },
    });

    await expect(
      testPrisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 0,
          pricePerTicket: new Prisma.Decimal('200.00'),
          totalPrice: new Prisma.Decimal('0.00'),
        },
      }),
    ).rejects.toThrow();

    await expect(
      testPrisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 2,
          pricePerTicket: new Prisma.Decimal('200.00'),
          totalPrice: new Prisma.Decimal('300.00'),
        },
      }),
    ).rejects.toThrow();

    await expect(
      testPrisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 2,
          pricePerTicket: new Prisma.Decimal('200.00'),
          totalPrice: new Prisma.Decimal('400.00'),
          status: BookingStatus.CANCELLED,
          cancelledAt: null,
        },
      }),
    ).rejects.toThrow();

    await testPrisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        pricePerTicket: new Prisma.Decimal('200.00'),
        totalPrice: new Prisma.Decimal('400.00'),
        status: BookingStatus.CONFIRMED,
      },
    });

    await expect(testPrisma.event.delete({ where: { id: event.id } })).rejects.toThrow();
  });

  it('seeds users, 12 events across all categories, and consistent bookings idempotently', async () => {
    await seedDatabase(testPrisma);
    await seedDatabase(testPrisma);

    const userCount = await testPrisma.user.count();
    const events = await testPrisma.event.findMany({ include: { bookings: true } });

    expect(userCount).toBe(3);
    expect(events).toHaveLength(12);

    for (const ev of events) {
      const confirmedSold = ev.bookings
        .filter((b) => b.status === BookingStatus.CONFIRMED)
        .reduce((sum, b) => sum + b.tickets, 0);
      expect(ev.totalSeats - ev.availableSeats).toBe(confirmedSold);
    }
  });
});
