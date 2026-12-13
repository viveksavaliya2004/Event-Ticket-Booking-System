# System Architecture

Event Ticket Booking System · Version 1.0

## 1. High-Level Architecture

A three-tier web application: a React single-page application talks to a stateless Express REST API over HTTPS and JSON; the API persists everything in PostgreSQL through Prisma. All three run locally via Docker Compose.

```
Browser (React SPA)
   |  HTTPS + JSON, Authorization: Bearer <JWT>
   v
Express API (Node.js + TypeScript)
   |  Prisma Client (parameterised SQL, transactions)
   v
PostgreSQL
```

The API is stateless: no sessions in memory, so it can scale horizontally. All shared state lives in PostgreSQL.

## 2. Frontend Architecture

- **Stack:** React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form + Zod, Axios, Lucide icons.
- **Structure:** `pages/` (route screens), `features/` (auth, events, bookings, admin: each with its components, hooks and API calls), `components/` (shared UI primitives), `layouts/` (public, app and admin shells), `services/` (Axios instance and API modules), `context/` (AuthContext), `hooks/`, `types/`, `utils/`, `routes/`.
- **Server state** lives in TanStack Query (caching, invalidation after booking or cancellation). **Client state** is limited to the auth context and form state.
- **Routing:** public routes (landing, login, register), a ProtectedRoute for authenticated pages and an AdminRoute that also checks role ADMIN. The backend remains the authority; route guards are UX only.
- **Axios interceptors** keep the short-lived access JWT strictly in memory (`inMemoryAccessToken`, never in `localStorage`) and attach it on outgoing requests. Requests use `withCredentials: true` so the `HttpOnly` refresh cookie (`Path=/api/auth`) is sent automatically; on a `401`, the interceptor performs a single-flight `POST /api/auth/refresh` and retries transparently, clearing the session on failure.
- **Forms** use React Hook Form with Zod schemas that mirror backend validators.

## 3. Backend Architecture

Layered, with dependencies pointing inward:

| Layer | Folder | Responsibility |
|---|---|---|
| Routes | `routes/` | URL mapping, attach middleware |
| Middleware | `middleware/` | authenticate, authorize(role), validate(schema), rate limiter, error handler |
| Controllers | `controllers/` | Parse request, call a service, shape the HTTP response |
| Services | `services/` | All business rules and transaction orchestration |
| Repositories | `repositories/` | The only code that touches Prisma / SQL |
| Validators | `validators/` | Zod schemas |
| Errors | `errors/` | AppError subclasses with HTTP status and machine code |
| Config | `config/` | Typed, validated environment configuration |

Controllers never contain business logic; repositories never contain business rules. Services receive a transaction client from the repository layer when atomicity is required.

## 4. Database Architecture

Four tables: `users`, `events`, `bookings`, `refresh_tokens` (see DATABASE_SCHEMA.md). Seat counts are stored on `events.available_seats` and mutated only through conditional atomic UPDATE statements inside transactions. CHECK constraints guarantee `0 <= available_seats <= total_seats` even if application code has a bug. Prisma Migrate manages schema versions.

## 5. Request-Response Lifecycle

1. Client sends request with optional Bearer token.
2. Global middleware: helmet, CORS (allow-list), JSON body parser with size limit, rate limiter, request ID.
3. Route-level middleware: `authenticate` verifies the JWT and loads the user; `authorize('ADMIN')` where required; `validate(schema)` parses params, query and body with Zod.
4. Controller calls the service.
5. Service applies rules, calls repositories (inside a transaction if needed).
6. Controller returns a JSON envelope with the proper status.
7. Any thrown error reaches the central error handler, which maps it to the standard error envelope.

## 6. Authentication Flow

1. **Register:** validate, check email uniqueness, hash with bcrypt (cost 12), create user with role USER, persist a hashed refresh token (`refresh_tokens`), set an `HttpOnly; Secure; SameSite=Strict; Path=/api/auth` refresh cookie, and return the user plus a short-lived access JWT (15 minutes by default).
2. **Login:** find by email, compare hash, issue a short-lived access JWT (payload: sub, role; 15 minutes default, configurable) plus a rotating `HttpOnly` refresh cookie. Failures return the same generic message for unknown email and wrong password.
3. **Refresh (`POST /api/auth/refresh`):** reads the `HttpOnly` refresh cookie, atomically rotates it in a DB transaction (`replaced_by_id`, `revoked_at`), and issues a new access JWT + rotated cookie. Replaying a previously revoked token revokes the entire `family_id` (theft detection) and returns `401`.
4. **Authenticated calls:** `Authorization: Bearer <token>` (stored only in SPA memory). The middleware verifies signature and expiry and loads the user so role changes and deletions take effect.
5. **Logout (`POST /api/auth/logout`):** revokes the refresh token in PostgreSQL, clears the `HttpOnly` cookie, and the client clears the in-memory token and query cache.
6. **Authorization:** `authorize('ADMIN')` runs after `authenticate`; ownership checks for bookings run in the service layer.

## 7. Booking Workflow

**Book** (single transaction):
1. Validate the body: `tickets` is an integer ≥ 1.
2. Run one conditional update: decrement `available_seats` by N where the event id matches, `available_seats >= N` and `starts_at > now()`, returning the event row.
3. If no row was updated, read the event to determine why and throw the right error: 404 not found, 409 EVENT_ALREADY_STARTED, or 409 INSUFFICIENT_SEATS. Nothing has changed.
4. Insert the booking with the event's current price snapshot and `total = price × N`, status CONFIRMED.
5. Commit and return 201 with the booking.

**Cancel** (single transaction):
1. Conditionally update the booking from CONFIRMED to CANCELLED where id and user match, setting `cancelled_at`.
2. If no row updated, read the booking: 404 if missing or owned by someone else, 409 BOOKING_ALREADY_CANCELLED if already cancelled.
3. Check the event has not started; if it has, roll back with 409 EVENT_ALREADY_STARTED.
4. Increment the event's `available_seats` by the booking quantity.
5. Commit and return the cancelled booking.

Row-level locks taken by the atomic UPDATEs serialise concurrent requests for the same event, so the last seats cannot be oversold.

## 8. Error-Handling Architecture

- Domain failures throw `AppError` subclasses (ValidationError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError) carrying a status code and a stable machine code.
- A central error middleware converts them into the standard envelope; unknown errors become 500 with a generic message and are logged with a request ID (never leaking stack traces or secrets to clients).
- Prisma errors are translated in repositories (for example unique violation P2002 becomes DUPLICATE_EVENT_CODE or EMAIL_TAKEN).
- The frontend maps error codes to friendly toasts and inline form errors.

Error envelope: `{ "success": false, "error": { "code": "INSUFFICIENT_SEATS", "message": "...", "details": [] } }`

## 9. Deployment Architecture

- **Local:** Docker Compose with `postgres`, `backend` and `frontend` services; environment from `.env`.
- **Production (target):** frontend as a static build on Vercel or Netlify; backend container on Render, Railway or AWS; managed PostgreSQL. `prisma migrate deploy` runs on release.
- **CI (GitHub Actions):** install, lint, type-check, run backend tests against a PostgreSQL service container, run frontend tests, build both apps.
- **Configuration:** CORS origin, JWT secret, database URL and token expiry come from environment variables validated at startup; the app refuses to boot with missing secrets.
