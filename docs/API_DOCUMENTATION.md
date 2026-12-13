# API Documentation

Event Ticket Booking System · REST API · Base path `/api` · Version 1.0

Interactive Swagger UI is served at `/api/docs` (OpenAPI JSON at `/api/docs.json`).

## 1. Conventions

- Content type: `application/json`.
- Authentication: `Authorization: Bearer <JWT>`.
- Money values are decimal strings ("1499.00"). Dates are ISO 8601 UTC strings.
- IDs are UUIDs.

**Success envelope**
```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 12, "total": 40, "totalPages": 4 } }
```
`meta` appears only on paginated lists.

**Error envelope**
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Invalid request", "details": [ { "field": "tickets", "message": "Must be an integer of at least 1" } ] } }
```

## 2. Status Codes and Error Codes

| Status | Meaning | Error codes |
|---|---|---|
| 200 | OK | |
| 201 | Created | |
| 400 | Validation failed | VALIDATION_ERROR |
| 401 | Missing, invalid or expired token; bad login | UNAUTHENTICATED, INVALID_CREDENTIALS |
| 403 | Authenticated but not allowed | FORBIDDEN |
| 404 | Resource missing (also used when a booking belongs to someone else) | NOT_FOUND |
| 409 | State conflict | EMAIL_TAKEN, DUPLICATE_EVENT_CODE, INSUFFICIENT_SEATS, EVENT_ALREADY_STARTED, BOOKING_ALREADY_CANCELLED, EVENT_HAS_BOOKINGS, SEATS_BELOW_BOOKED |
| 429 | Rate limit exceeded | RATE_LIMITED |
| 500 | Unexpected error | INTERNAL_ERROR |

## 3. Authentication Endpoints

### POST /api/auth/register (public)
Body: `{ "name": "Asha Patel", "email": "asha@example.com", "password": "Str0ng!Pass" }`
Rules: name 2 to 100 chars; valid email; password at least 8 chars with a letter and a number. Any `role` field is ignored or rejected; role is always USER.
Responses: 201 `{ user, token }` + `Set-Cookie: etb_refresh_token=...; HttpOnly; SameSite=Strict; Path=/api/auth`; 400 validation; 409 EMAIL_TAKEN.

### POST /api/auth/login (public)
Body: `{ "email": "...", "password": "..." }`
Responses: 200 `{ user, token }` + `Set-Cookie: etb_refresh_token=...; HttpOnly; SameSite=Strict; Path=/api/auth`; 401 INVALID_CREDENTIALS (same message for unknown email and wrong password).

### POST /api/auth/refresh (public with refresh cookie)
Reads `etb_refresh_token` cookie, rotates it in PostgreSQL, and issues a new short-lived access token + rotated cookie. Reusing a revoked token revokes its entire token family.
Responses: 200 `{ user, token }`; 401 UNAUTHENTICATED.

### POST /api/auth/logout (public with optional refresh cookie)
Revokes the `etb_refresh_token` in PostgreSQL if present and clears the `HttpOnly` cookie.
Responses: 200 `{ loggedOut: true }`.

### GET /api/auth/me (authenticated)
Responses: 200 `{ user }` (id, name, email, role, createdAt); 401.

## 4. Event Endpoints

Event object: `id, eventCode, name, description, venue, category, startsAt, ticketPrice, totalSeats, availableSeats, imageUrl, createdAt, updatedAt`.

### POST /api/events (ADMIN)
Body: `eventCode, name, description, venue, category (CONCERT|CONFERENCE|SPORTS|THEATRE|OTHER), startsAt (future), ticketPrice (>= 0, 2 decimals), totalSeats (integer >= 1), imageUrl (optional)`. `availableSeats` is set equal to `totalSeats`.
Responses: 201 event; 400; 401; 403; 409 DUPLICATE_EVENT_CODE.

### GET /api/events (authenticated)
Upcoming events (`startsAt > now`), ordered by soonest first.
Query: `page` (default 1), `limit` (default 12, max 50). ADMIN only: `includePast=true` returns past events too.
Responses: 200 list with `meta`; 401.

### GET /api/events/search (authenticated)
Query (all optional, combinable): `name`, `venue` (case-insensitive partial match), `category`, `dateFrom`, `dateTo` (inclusive, ISO dates), `minPrice`, `maxPrice`, `sort` (startsAt | price | name, default startsAt), `order` (asc | desc), `page`, `limit`. Results are upcoming events only (ADMIN may add `includePast=true`). Rejects `dateFrom > dateTo` and `minPrice > maxPrice` with 400.
Responses: 200 list with `meta`; 400; 401.
Route order: `/search` is registered before `/:id`.

### GET /api/events/:id (authenticated)
Responses: 200 event (includes computed `hasStarted` and `isSoldOut`); 404.

### PUT /api/events/:id (ADMIN)
Body: any subset of the creation fields except `availableSeats`. Changing `totalSeats` shifts `availableSeats` by the same delta; if the result would be below zero the request fails with 409 SEATS_BELOW_BOOKED. Changing `ticketPrice` does not affect existing bookings.
Responses: 200 event; 400; 401; 403; 404; 409 DUPLICATE_EVENT_CODE or SEATS_BELOW_BOOKED.

### DELETE /api/events/:id (ADMIN)
Responses: 200 `{ id }`; 401; 403; 404; 409 EVENT_HAS_BOOKINGS (any booking, confirmed or cancelled, blocks deletion).

### POST /api/events/:id/add-seats (ADMIN)
Body: `{ "seats": 50 }` (integer >= 1). Atomically increments both `totalSeats` and `availableSeats`.
Responses: 200 updated event; 400; 401; 403; 404.

## 5. Booking Endpoints

Booking object: `id, userId, eventId, tickets, pricePerTicket, totalPrice, status, bookedAt, cancelledAt, event (summary: id, eventCode, name, venue, startsAt, category), canCancel`.

### POST /api/events/:id/book (authenticated)
Body: `{ "tickets": 2 }`. Atomic and transactional.
Responses: 201 booking; 400 (not an integer or < 1); 401; 404 event; 409 INSUFFICIENT_SEATS; 409 EVENT_ALREADY_STARTED. On every error seats are unchanged.

### GET /api/bookings/me (authenticated)
Query: `status` (CONFIRMED | CANCELLED, optional), `page`, `limit`. Newest first, only the caller's bookings.
Responses: 200 list with `meta`; 401.

### GET /api/bookings/:id (authenticated)
Booking details. Owner only; ADMIN may read any.
Responses: 200 booking; 401; 404.

### POST /api/bookings/:id/cancel (authenticated, owner only)
No body. Atomic: marks CANCELLED and returns seats.
Responses: 200 booking; 401; 404 (missing or not yours); 409 BOOKING_ALREADY_CANCELLED; 409 EVENT_ALREADY_STARTED.

## 6. Admin Endpoints

### GET /api/admin/stats (ADMIN)
Response data: `{ totalEvents, upcomingEvents, totalBookings, confirmedBookings, cancelledBookings, totalAvailableSeats }`, each computed by database aggregate queries.

### GET /api/admin/bookings (ADMIN)
Query: `status`, `eventId`, `page`, `limit`. Returns bookings with user (name, email) and event summary.

## 7. Authorization Matrix

| Endpoint | Public | USER | ADMIN |
|---|---|---|---|
| POST /auth/register, /auth/login, /auth/refresh, /auth/logout | Yes | Yes | Yes |
| GET /auth/me | No | Yes | Yes |
| GET /events, /events/search, /events/:id | No | Yes | Yes |
| POST, PUT, DELETE /events, POST /events/:id/add-seats | No | No (403) | Yes |
| POST /events/:id/book | No | Yes | Yes |
| GET /bookings/me, POST /bookings/:id/cancel | No | Own only | Own only |
| GET /bookings/:id | No | Own only | Any |
| GET /admin/* | No | No (403) | Yes |

## 8. Rate Limiting

Auth endpoints: 10 requests per 15 minutes per IP. All other endpoints: 100 requests per minute per IP. Exceeding returns 429 with code RATE_LIMITED.
