# Database Schema

Event Ticket Booking System · PostgreSQL + Prisma · Version 1.0

## 1. Overview

Four tables: `users`, `events`, `bookings`, `refresh_tokens`. IDs are UUIDs. All timestamps are `timestamptz` stored in UTC. Money is `NUMERIC(10,2)`; the API returns it as a decimal string (for example "1499.00") to avoid floating-point errors.

## 2. Enums

| Enum | Values |
|---|---|
| Role | USER, ADMIN |
| BookingStatus | CONFIRMED, CANCELLED |
| EventCategory | CONCERT, CONFERENCE, SPORTS, THEATRE, OTHER |

## 3. Table: users

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY, default uuid |
| name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(255) | NOT NULL, UNIQUE (stored lowercase) |
| password_hash | VARCHAR(255) | NOT NULL (bcrypt) |
| role | Role | NOT NULL, default USER |
| created_at | TIMESTAMPTZ | NOT NULL, default now() |
| updated_at | TIMESTAMPTZ | NOT NULL |

## 4. Table: events

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| event_code | VARCHAR(30) | NOT NULL, UNIQUE (stored uppercase) |
| name | VARCHAR(150) | NOT NULL |
| description | TEXT | NOT NULL |
| venue | VARCHAR(150) | NOT NULL |
| category | EventCategory | NOT NULL |
| starts_at | TIMESTAMPTZ | NOT NULL (event date and time) |
| ticket_price | NUMERIC(10,2) | NOT NULL, CHECK >= 0 |
| total_seats | INTEGER | NOT NULL, CHECK >= 0 |
| available_seats | INTEGER | NOT NULL, CHECK >= 0 |
| image_url | VARCHAR(500) | NULL (optional visual) |
| created_at | TIMESTAMPTZ | NOT NULL, default now() |
| updated_at | TIMESTAMPTZ | NOT NULL |

Table-level CHECK: `available_seats <= total_seats`.

The assessment's separate date and time are stored in the single `starts_at` instant. The API accepts and returns `startsAt` as an ISO 8601 string, and the UI splits it into a date picker and a time picker.

## 5. Table: bookings

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| user_id | UUID | NOT NULL, FK to users.id, ON DELETE RESTRICT |
| event_id | UUID | NOT NULL, FK to events.id, ON DELETE RESTRICT |
| tickets | INTEGER | NOT NULL, CHECK >= 1 |
| price_per_ticket | NUMERIC(10,2) | NOT NULL, CHECK >= 0 (snapshot at booking time) |
| total_price | NUMERIC(12,2) | NOT NULL, CHECK total_price = price_per_ticket * tickets |
| status | BookingStatus | NOT NULL, default CONFIRMED |
| booked_at | TIMESTAMPTZ | NOT NULL, default now() |
| cancelled_at | TIMESTAMPTZ | NULL; set only when status is CANCELLED |
| updated_at | TIMESTAMPTZ | NOT NULL |

Table-level CHECK: `(status = 'CANCELLED') = (cancelled_at IS NOT NULL)`.

The price snapshot means later price edits to an event never change existing bookings.

## 5.1 Table: refresh_tokens

| Column | Type | Constraints |
|---|---|---|
| id | UUID | PRIMARY KEY |
| user_id | UUID | NOT NULL, FK to users.id, ON DELETE CASCADE |
| token_hash | VARCHAR(64) | NOT NULL, UNIQUE (SHA-256 hex digest) |
| family_id | UUID | NOT NULL (revocation family for reuse detection) |
| expires_at | TIMESTAMPTZ | NOT NULL |
| revoked_at | TIMESTAMPTZ | NULL; set on rotation, logout, or family revocation |
| replaced_by_id | UUID | NULL; points to the rotated successor token |
| created_at | TIMESTAMPTZ | NOT NULL, default now() |

## 6. Relationships

- User 1 : N Booking (a user has many bookings; a booking belongs to exactly one user).
- User 1 : N RefreshToken (a user has many rotating refresh tokens; ON DELETE CASCADE).
- Event 1 : N Booking (an event has many bookings; a booking belongs to exactly one event).
- User and Event are related many-to-many through Booking.
- ON DELETE RESTRICT on both foreign keys: an event with bookings cannot be removed by the database. The service layer checks first and returns 409 EVENT_HAS_BOOKINGS when the event has any booking, confirmed or cancelled, so events that ever had bookings cannot be deleted.

## 7. Keys and Unique Constraints

| Table | Primary key | Unique |
|---|---|---|
| users | id | email |
| events | id | event_code |
| bookings | id | none (a user may legitimately book the same event more than once) |

Duplicate booking prevention is handled through quantity and availability rules and idempotent cancellation, not by uniqueness on (user, event).

## 8. Indexes

| Index | Purpose |
|---|---|
| users(email) unique | Login lookup |
| events(event_code) unique | Duplicate-code rejection |
| events(starts_at) | Upcoming list and date-range filter |
| events(category) | Category filter |
| events(ticket_price) | Price-range filter |
| events(name), events(venue) with pg_trgm GIN (optional) | Case-insensitive partial text search |
| bookings(user_id, booked_at DESC) | My Bookings list |
| bookings(event_id) | Per-event booking checks and admin overview |
| bookings(status) | Dashboard counts |

## 9. Database-Level Safeguards

- CHECK constraints on seats, prices and quantity act as a last line of defence against oversell and negative values.
- Booking uses a conditional atomic UPDATE (`available_seats = available_seats - n WHERE available_seats >= n AND starts_at > now()`), so the database serialises competing writers on the event row.
- Foreign keys guarantee every booking references a real user and event.
- Migrations are managed by Prisma Migrate; the CHECK constraints are added as raw SQL in the migration because Prisma does not model them natively.

## 10. ER Diagram

```
+------------------+        +----------------------+        +----------------------+
|      users       |        |       bookings       |        |        events        |
+------------------+        +----------------------+        +----------------------+
| id (PK)          |1      N| id (PK)              |N      1| id (PK)              |
| name             |--------| user_id (FK)         |--------| event_code (UNIQUE)  |
| email (UNIQUE)   |        | event_id (FK)        |        | name                 |
| password_hash    |        | tickets              |        | description          |
| role             |        | price_per_ticket     |        | venue                |
| created_at       |        | total_price          |        | category             |
| updated_at       |        | status               |        | starts_at            |
+------------------+        | booked_at            |        | ticket_price         |
                            | cancelled_at         |        | total_seats          |
                            | updated_at           |        | available_seats      |
                            +----------------------+        | image_url            |
                                                            | created_at           |
                                                            | updated_at           |
                                                            +----------------------+
```

## 11. Seed Data

The seed script creates one ADMIN (credentials from environment variables), two USER accounts, and about 12 events across all categories (some in the past, one sold out) plus a few sample bookings so every UI state can be demonstrated.
