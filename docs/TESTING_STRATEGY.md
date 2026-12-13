# Testing Strategy

Event Ticket Booking System · Version 1.0

## 1. Principles

- **Strict TDD for backend business logic:** RED (write a failing test, commit `test:`), GREEN (minimum code to pass, commit `feat:` or `fix:`), REFACTOR (clean up with tests green, commit `refactor:`). The Git history must show this pattern.
- Tests run against a real PostgreSQL database (a dedicated test database, reset between suites); no in-memory database, because concurrency and constraint behaviour must be real.
- Test results are never faked; the test report is generated from actual runs.
- Every business rule in BUSINESS_LOGIC.md maps to at least one automated test.

## 2. Test Pyramid and Tools

| Level | Scope | Tools |
|---|---|---|
| Unit | Services with mocked repositories, validators, utilities, price calculation | Vitest |
| Integration / API | HTTP to Express to real PostgreSQL via Prisma | Vitest + Supertest |
| Frontend component | Forms, event card, booking panel, route guards | Vitest + React Testing Library (MSW for API mocks) |
| End-to-end | Full stack through the browser | Playwright |

## 3. Unit Testing

- Auth service: password hashing and comparison, short-lived access token creation and verification, refresh token SHA-256 hashing, rotation, replay-family revocation, and logout revocation.
- Event service: event-code normalisation, date and range validation, seat-delta logic on update.
- Booking service: quantity validation, total price calculation (decimal-safe), error mapping when the conditional update affects zero rows (not found, started, insufficient seats).
- Cancellation service: ownership, already-cancelled, started-event decisions.
- Validators: every Zod schema with valid, invalid and boundary inputs.

## 3.1 Integration and API Testing

Each endpoint in API_DOCUMENTATION.md is tested for its success path, every documented error status, and its authorization row in the matrix. Assertions cover the response envelope, status code, error code and the resulting database state (especially seat counts).

## 4. Negative Test Cases

| Area | Cases |
|---|---|
| Registration | Duplicate email, weak password, invalid email, attempt to send role ADMIN |
| Login | Wrong password, unknown email (same message), missing fields |
| Tokens | Missing, malformed, expired, wrong signature, user deleted |
| Authorization | USER calls every ADMIN endpoint (403); anonymous calls every protected endpoint (401) |
| Events | Duplicate code on create and update (including different case), negative price, zero seats, past date, unknown id, invalid UUID |
| Booking | tickets = 0, -1, 1.5, "2", null, missing, more than available, past event, unknown event |
| Cancellation | Another user's booking, already cancelled, started event, unknown id |
| Seats | Add seats with 0, negative, decimal; reduce total below sold seats |
| Delete | Event with bookings returns 409 |

After every rejected booking request the test asserts that `available_seats` is unchanged.

## 5. Boundary Conditions

- Quantity 1, exactly available seats, available + 1.
- Event starting exactly now, one second from now, one second ago.
- Last seat remaining; zero seats remaining.
- Price 0.00 and price with two decimals (for example 199.99 times 3 equals 599.97).
- Date-range filters with inclusive start and end days; min price equal to max price.
- Pagination: page 1, last page, page beyond the end, limit 1 and limit above the maximum.
- Name and event code at maximum and minimum allowed lengths.

## 6. Concurrent Booking Tests

1. **Last seats:** an event has 5 seats; 50 parallel requests from different users each book 1 ticket. Expect exactly 5 successes (201), 45 failures (409 INSUFFICIENT_SEATS), `available_seats = 0`, and exactly 5 booking rows.
2. **Mixed quantities:** 10 seats; parallel requests of 3, 4, 5 and 6 tickets. Total confirmed tickets never exceed 10 and the invariant `total - available = confirmed tickets` holds.
3. **Double cancel race:** two simultaneous cancels of one booking. Exactly one returns 200, the other 409; seats restored exactly once.
4. **Book and cancel interleaving:** parallel bookings and cancellations on one event; final seat count equals total minus confirmed tickets.
5. **Add seats during booking:** concurrent add-seats and bookings keep the invariant.

## 7. Frontend Testing

- Forms: validation messages, disabled submit while pending, error from API shown.
- Event card: Book button disabled and explained for sold-out and started events; seat indicator states.
- Booking panel: quantity bounds, live total, confirm dialog, success and failure toasts.
- My Bookings: Cancel visible only when allowed; confirmation dialog; list refresh after cancel.
- Route guards: anonymous redirected to login; USER redirected from admin pages.
- Accessibility checks with jest-axe on key screens.

## 8. End-to-End Tests (Playwright)

1. Register, log in, browse events, search and filter.
2. Book tickets and see updated seat count and the new booking in My Bookings.
3. Cancel a booking; seats return; cancel button disappears.
4. Admin logs in, creates, edits and deletes an event, and adds seats.
5. USER cannot open admin pages.
6. Responsive smoke test at 375, 768 and 1280 px widths.

## 9. Coverage Targets

| Area | Target |
|---|---|
| Backend services | 90% lines and branches |
| Backend overall | 85% lines |
| Frontend components and hooks | 75% lines |
| Critical paths (booking, cancellation, auth, authorization) | 100% of defined scenarios |

Coverage is a signal, not the goal; meaningful assertions take priority.

## 10. CI and Reporting

GitHub Actions runs on every push and pull request: install, ESLint, TypeScript checks, backend tests against a PostgreSQL service container, frontend tests, build. Vitest produces JSON and HTML reports with coverage, and Playwright produces an HTML report; a summarised TEST_REPORT.md is committed from real run output for submission.
