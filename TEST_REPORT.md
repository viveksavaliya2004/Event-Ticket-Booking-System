# Test Report — Event Ticket Booking System

Generated from actual automated test and verification runs on **2026-12-13**.

## 1. Summary

| Suite                                      | Command                                      | Files | Passed | Failed | Skipped | Coverage                                                               |
| ------------------------------------------ | -------------------------------------------- | ----- | ------ | ------ | ------- | ---------------------------------------------------------------------- |
| Backend (Unit + Integration + Concurrency) | `npm --workspace=backend run test:coverage`  | 11    | 38     | 0      | 0       | 93.71% lines, 82.84% branches, 100% functions (Services: 98.10% lines) |
| Frontend (Component + Route Guard RTL)     | `npm --workspace=frontend run test:coverage` | 6     | 18     | 0      | 0       | 86.34% lines, 73.33% branches (Components: 90.74%, Admin: 93.20%)      |
| End-to-End (Playwright Chromium)           | `npx --workspace=frontend playwright test`   | 1     | 2      | 0      | 0       | Full-stack live browser flows + HttpOnly cookie reload & logout checks |
| Lint                                       | `npm run lint`                               | —     | Pass   | 0      | —       | 0 errors, 0 warnings                                                   |
| Formatting                                 | `npm run format:check`                       | —     | Pass   | 0      | —       | All matched files pass Prettier                                        |
| TypeScript (`strict: true`)                | `npm run typecheck`                          | —     | Pass   | 0      | —       | Backend + Frontend `tsc --noEmit` clean                                |
| Production Build                           | `npm run build`                              | —     | Pass   | 0      | —       | Backend `tsc` + Frontend `vite build` clean                            |

## 2. Backend Test Breakdown (Real PostgreSQL Test Database)

All integration tests execute against a dedicated PostgreSQL 17 database (`event_ticket_booking_test`) with real migrations, CHECK constraints, foreign keys, and row-level locking.

### Integration Suites

- `tests/integration/database.constraints.test.ts` (3 tests):
  - Unique `users.email` and `events.event_code` enforcement
  - PostgreSQL CHECK constraints (`available_seats <= total_seats`, `tickets >= 1`, `total_price = price_per_ticket * tickets`, `(status = 'CANCELLED') = (cancelled_at IS NOT NULL)`) and `ON DELETE RESTRICT`
  - Idempotent seed script verification (3 users, 12 events across all 5 categories, booking/seat invariant verified)
- `tests/integration/auth.api.test.ts` (7 tests):
  - `POST /api/auth/register`: email trim/lowercase, bcrypt cost 12 (`$2b$12$`), forced `USER` role even if `role: "ADMIN"` is supplied, duplicate email `409 EMAIL_TAKEN`, validation `400`
  - `POST /api/auth/login`: valid login + generic identical `401 INVALID_CREDENTIALS` for unknown email and wrong password
  - `GET /api/auth/me`: valid Bearer token, missing/malformed/wrong-signature/expired/deleted-user tokens rejected with `401`
- `tests/integration/auth.refresh.test.ts` (4 tests):
  - `HttpOnly; SameSite=Strict; Path=/api/auth` refresh cookie issued on register/login; SHA-256 hash stored in `refresh_tokens`
  - `POST /api/auth/refresh`: issues fresh short-lived access JWT + rotates refresh cookie (`revokedAt` & `replacedById` set)
  - Replay attack detection: reusing a rotated refresh token triggers family-wide revocation (`401` for both old and newer tokens)
  - `POST /api/auth/logout`: revokes DB token, clears cookie, and rejects subsequent refresh attempts
  - Missing, malformed, and expired refresh cookies rejected with `401`
- `tests/integration/events.api.test.ts` (5 tests) & `tests/integration/events.edge.test.ts` (1 test):
  - `401` unauthenticated & `403` non-admin mutation checks
  - Uppercased `eventCode` normalization & case-insensitive duplicate `409 DUPLICATE_EVENT_CODE`
  - Past dates, negative prices, and zero seats rejected with `400 VALIDATION_ERROR`
  - Upcoming-only listing (`includePast=true` restricted to `ADMIN`), combinable search filters (`name`, `venue`, `category`, date/price ranges, sorting, pagination)
  - `PUT /api/events/:id` seat delta adjustment & `409 SEATS_BELOW_BOOKED`
  - `POST /api/events/:id/add-seats` atomic increment
  - `DELETE /api/events/:id` blocked with `409 EVENT_HAS_BOOKINGS` when bookings exist
  - `404` handling for unknown event UUIDs across `GET`, `PUT`, `DELETE`, `add-seats`
- `tests/integration/bookings.api.test.ts` (6 tests):
  - Atomic booking, exact decimal price snapshot preserved even after subsequent event price updates
  - Invalid ticket quantities (`0`, `-1`, `1.5`, `"2"`, missing), insufficient seats (`409 INSUFFICIENT_SEATS`), and past events (`409 EVENT_ALREADY_STARTED`) leave `available_seats` unchanged
  - Owner-only `404` isolation on `GET /api/bookings/:id` and `POST /api/bookings/:id/cancel`
  - Concurrent double-cancel race: two parallel cancels return `[200, 409]`, restoring seats once
  - Started-event cancel rejected with `409 EVENT_ALREADY_STARTED` and transaction rolled back
  - **50-parallel concurrency race for 5 seats**: 50 concurrent booking requests result in exactly `5` HTTP `201` responses, `45` HTTP `409 INSUFFICIENT_SEATS` responses, `available_seats = 0`, and 5 booking rows
  - Mixed-quantity parallel bookings (`3, 4, 5, 6` for `10` seats) + interleaved cancel, `add-seats`, and book preserve `total_seats - available_seats = sum(confirmed tickets)`
  - `GET /api/bookings/me`, `GET /api/admin/stats`, `GET /api/admin/bookings` with RBAC

### Unit Suites

- `tests/unit/appError.test.ts` (1 test): `AppError` hierarchy and status/code mapping
- `tests/unit/authMiddleware.test.ts` (3 tests): `authorize(Role.ADMIN)` for `USER` (`403`), missing user (`401`), and `ADMIN` (`200`)
- `tests/unit/bookingLogic.test.ts` (3 tests): Decimal-safe `calculateTotalPrice`, `canCancel` invariant, positive integer ticket schema validation
- `tests/unit/eventValidators.test.ts` (3 tests): Date/price search range validation, 2-decimal price check, `errorHandler` safe formatting without secret/stack leakage
- `tests/unit/cookies.test.ts` (2 tests): Cookie header parsing and `HttpOnly; SameSite=Strict` cookie options

## 3. Frontend Test Breakdown (Vitest + React Testing Library)

- `src/App.test.tsx` (1 test): App shell, header navigation, `ApnaBooking` landing sections
- `src/test/AuthRefresh.test.tsx` (2 tests): Zero-`localStorage` session restore via `bootstrapSession`, DB logout revocation, and single-flight `refreshAccessTokenSingleFlight` deduplication across concurrent `401`s
- `src/test/EventCard.test.tsx` (3 tests): Low-seat warning badge (`<= 10`), availability progress bar, disabled `Book Tickets` button when sold out or started
- `src/test/BookingFlow.test.tsx` (3 tests): Quantity stepper, quick ticket presets, live INR total + confirmation dialog submission, `BookingsPage` cancel button visibility (`canCancel`), `ProtectedRoute` and `AdminRoute` redirects
- `src/test/AuthAndEvents.test.tsx` (4 tests): `LoginPage` validation & error mapping, `RegisterPage` navigation, `EventsPage` error retry + quick category chips + collapsible filter drawer + empty state, `Header` mobile drawer, `ProfilePage` activity summary & Copy ID, `Pagination`, and formatter utilities
- `src/test/AdminPages.test.tsx` (5 tests): `AdminDashboardPage` stats & bookings table, all 6 clickable KPI detail panels & booking detail modal, `AdminEventsPage` schedule filters + Add Seats capacity preview & Delete dialog, `AdminEventFormPage` client-side date & booked-seat checks, `Modal` focus trap (`Tab` / `Escape`), `NotFoundPage`

## 4. End-to-End Verification (Playwright Chromium)

Executed against production builds (`node backend/dist/server.js` + `vite preview`) backed by PostgreSQL 17:

1. **User Journey (`e2e/app.spec.ts`):** Register -> Browse Upcoming Events -> Search (`Arijit`) -> Open Event Details -> Select 2 tickets -> Confirm Booking -> Verify in My Bookings -> Cancel Booking & verify seat restoration -> Verify `USER` cannot access `/admin` -> Responsive viewport verification at `375px`, `768px`, and `1280px`.
2. **Admin Journey (`e2e/app.spec.ts`):** Admin login -> Click and verify all 6 Dashboard KPI detail panels across desktop (`1280px`) and mobile (`360px`) -> Navigate to Manage Events -> Create new event -> Search created event -> Add 20 seats -> Delete event.
