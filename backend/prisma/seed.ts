import path from 'node:path';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { BookingStatus, EventCategory, Prisma, PrismaClient, Role } from '@prisma/client';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const BCRYPT_COST = 12;

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  const adminName = process.env.ADMIN_NAME ?? 'System Admin';
  const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@example.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'AdminLocalDev123!';

  const [adminHash, userOneHash, userTwoHash] = await Promise.all([
    bcrypt.hash(adminPassword, BCRYPT_COST),
    bcrypt.hash('UserPass123!', BCRYPT_COST),
    bcrypt.hash('UserPass123!', BCRYPT_COST),
  ]);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, role: Role.ADMIN },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash: adminHash,
      role: Role.ADMIN,
    },
  });

  const asha = await prisma.user.upsert({
    where: { email: 'asha@example.com' },
    update: { name: 'Asha Patel' },
    create: {
      name: 'Asha Patel',
      email: 'asha@example.com',
      passwordHash: userOneHash,
      role: Role.USER,
    },
  });

  const rohan = await prisma.user.upsert({
    where: { email: 'rohan@example.com' },
    update: { name: 'Rohan Mehta' },
    create: {
      name: 'Rohan Mehta',
      email: 'rohan@example.com',
      passwordHash: userTwoHash,
      role: Role.USER,
    },
  });

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const seedEvents = [
    {
      eventCode: 'CON-ARJ-01',
      name: 'Arijit Singh Live in Concert',
      description: 'An unforgettable evening of soulful melodies and orchestral hits.',
      venue: 'DY Patil Stadium, Navi Mumbai',
      category: EventCategory.CONCERT,
      startsAt: new Date(now + 10 * dayMs),
      ticketPrice: new Prisma.Decimal('2499.00'),
      totalSeats: 200,
      availableSeats: 196,
      imageUrl: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=900',
    },
    {
      eventCode: 'CONF-TS-02',
      name: 'TypeScript & Distributed Systems Summit',
      description: 'Deep-dive architecture talks, live workshops, and engineering networking.',
      venue: 'Bengaluru International Exhibition Centre',
      category: EventCategory.CONFERENCE,
      startsAt: new Date(now + 14 * dayMs),
      ticketPrice: new Prisma.Decimal('1499.00'),
      totalSeats: 150,
      availableSeats: 150,
      imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=900',
    },
    {
      eventCode: 'SPR-IPL-03',
      name: 'Premier T20 Championship Night',
      description: 'Floodlit stadium thriller featuring top domestic and international stars.',
      venue: 'M. Chinnaswamy Stadium, Bengaluru',
      category: EventCategory.SPORTS,
      startsAt: new Date(now + 7 * dayMs),
      ticketPrice: new Prisma.Decimal('1800.00'),
      totalSeats: 50,
      availableSeats: 8,
      imageUrl: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?w=900',
    },
    {
      eventCode: 'THR-SHK-04',
      name: 'Hamlet: Modern Stage Adaptation',
      description: 'Critically acclaimed contemporary theatre production with live score.',
      venue: 'Prithvi Theatre, Mumbai',
      category: EventCategory.THEATRE,
      startsAt: new Date(now + 20 * dayMs),
      ticketPrice: new Prisma.Decimal('750.00'),
      totalSeats: 80,
      availableSeats: 80,
      imageUrl: 'https://images.unsplash.com/photo-1503095396549-807759245b35?w=900',
    },
    {
      eventCode: 'CON-IND-05',
      name: 'Indie Electronica & Synth Night',
      description: 'Late-night electronic showcase with visual projections.',
      venue: 'JLN Stadium Grounds, New Delhi',
      category: EventCategory.CONCERT,
      startsAt: new Date(now + 5 * dayMs),
      ticketPrice: new Prisma.Decimal('999.00'),
      totalSeats: 10,
      availableSeats: 0,
      imageUrl: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=900',
    },
    {
      eventCode: 'OTH-FD-06',
      name: 'Artisan Coffee & Street Food Festival',
      description: 'Weekend culinary market with tasting sessions and acoustic sets.',
      venue: 'Jio World Garden, Mumbai',
      category: EventCategory.OTHER,
      startsAt: new Date(now + 12 * dayMs),
      ticketPrice: new Prisma.Decimal('350.00'),
      totalSeats: 300,
      availableSeats: 298,
      imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=900',
    },
    {
      eventCode: 'CONF-AI-07',
      name: 'Applied AI Engineering Forum',
      description: 'Practical talks on LLM evaluation, retrieval, and production reliability.',
      venue: 'HITEX Exhibition Center, Hyderabad',
      category: EventCategory.CONFERENCE,
      startsAt: new Date(now + 25 * dayMs),
      ticketPrice: new Prisma.Decimal('2999.00'),
      totalSeats: 120,
      availableSeats: 120,
      imageUrl: 'https://images.unsplash.com/photo-1591115765373-5207764f72e7?w=900',
    },
    {
      eventCode: 'SPR-RUN-08',
      name: 'Sunrise Coastal Half Marathon',
      description: 'Timed 21K and 10K community race along the waterfront.',
      venue: 'Marine Drive Promenade, Kochi',
      category: EventCategory.SPORTS,
      startsAt: new Date(now + 30 * dayMs),
      ticketPrice: new Prisma.Decimal('650.00'),
      totalSeats: 400,
      availableSeats: 400,
      imageUrl: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=900',
    },
    {
      eventCode: 'THR-COM-09',
      name: 'Improv Comedy All-Stars',
      description: 'Unscripted audience-driven comedy evening with five headliners.',
      venue: 'Canvas Laugh Club, Pune',
      category: EventCategory.THEATRE,
      startsAt: new Date(now + 3 * dayMs),
      ticketPrice: new Prisma.Decimal('599.00'),
      totalSeats: 60,
      availableSeats: 60,
      imageUrl: 'https://images.unsplash.com/photo-1585699324551-f6c309eedeca?w=900',
    },
    {
      eventCode: 'OTH-STG-10',
      name: 'Night Sky Astronomy Camp',
      description: 'Guided telescope viewing and astrophotography workshop.',
      venue: 'Nandi Hills Observatory Deck',
      category: EventCategory.OTHER,
      startsAt: new Date(now + 18 * dayMs),
      ticketPrice: new Prisma.Decimal('1200.00'),
      totalSeats: 40,
      availableSeats: 40,
      imageUrl: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=900',
    },
    {
      eventCode: 'CON-PST-11',
      name: 'Classic Jazz Quartet (Past Event)',
      description: 'Past acoustic jazz showcase for historical booking verification.',
      venue: 'Blue Frog Lounge, Pune',
      category: EventCategory.CONCERT,
      startsAt: new Date(now - 5 * dayMs),
      ticketPrice: new Prisma.Decimal('850.00'),
      totalSeats: 50,
      availableSeats: 48,
      imageUrl: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=900',
    },
    {
      eventCode: 'CONF-PST-12',
      name: 'Clean Code Workshop (Past Event)',
      description: 'Completed hands-on TDD and refactoring bootcamp.',
      venue: 'Incubyte Campus, Ahmedabad',
      category: EventCategory.CONFERENCE,
      startsAt: new Date(now - 10 * dayMs),
      ticketPrice: new Prisma.Decimal('0.00'),
      totalSeats: 40,
      availableSeats: 40,
      imageUrl: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=900',
    },
  ];

  const eventMap = new Map<string, string>();
  for (const ev of seedEvents) {
    const upserted = await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {},
      create: ev,
    });
    eventMap.set(ev.eventCode, upserted.id);
  }

  // Create sample bookings only if none exist yet so seed remains idempotent.
  const existingBookings = await prisma.booking.count();
  if (existingBookings === 0) {
    const concertId = eventMap.get('CON-ARJ-01');
    const sportsId = eventMap.get('SPR-IPL-03');
    const soldOutId = eventMap.get('CON-IND-05');
    const foodFestId = eventMap.get('OTH-FD-06');
    const pastConcertId = eventMap.get('CON-PST-11');

    if (concertId && sportsId && soldOutId && foodFestId && pastConcertId) {
      await prisma.booking.createMany({
        data: [
          {
            userId: asha.id,
            eventId: concertId,
            tickets: 4,
            pricePerTicket: new Prisma.Decimal('2499.00'),
            totalPrice: new Prisma.Decimal('9996.00'),
            status: BookingStatus.CONFIRMED,
          },
          {
            userId: asha.id,
            eventId: sportsId,
            tickets: 42,
            pricePerTicket: new Prisma.Decimal('1800.00'),
            totalPrice: new Prisma.Decimal('75600.00'),
            status: BookingStatus.CONFIRMED,
          },
          {
            userId: rohan.id,
            eventId: soldOutId,
            tickets: 10,
            pricePerTicket: new Prisma.Decimal('999.00'),
            totalPrice: new Prisma.Decimal('9990.00'),
            status: BookingStatus.CONFIRMED,
          },
          {
            userId: rohan.id,
            eventId: foodFestId,
            tickets: 2,
            pricePerTicket: new Prisma.Decimal('350.00'),
            totalPrice: new Prisma.Decimal('700.00'),
            status: BookingStatus.CONFIRMED,
          },
          {
            userId: asha.id,
            eventId: foodFestId,
            tickets: 3,
            pricePerTicket: new Prisma.Decimal('350.00'),
            totalPrice: new Prisma.Decimal('1050.00'),
            status: BookingStatus.CANCELLED,
            cancelledAt: new Date(),
          },
          {
            userId: rohan.id,
            eventId: pastConcertId,
            tickets: 2,
            pricePerTicket: new Prisma.Decimal('850.00'),
            totalPrice: new Prisma.Decimal('1700.00'),
            status: BookingStatus.CONFIRMED,
          },
        ],
      });
    }
  }

  console.info(`Seed complete (admin: ${admin.email})`);
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await seedDatabase(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

const isCliEntry = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isCliEntry) {
  main().catch((err: unknown) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
