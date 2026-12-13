# Business Logic

Event Ticket Booking System · Version 1.0

All rules below are enforced in the backend service layer (and, where noted, by database constraints). The frontend mirrors them only for usability.

## 1. Registration and Login

- Email is trimmed, lowercased and must be unique (409 EMAIL_TAKEN otherwise).
- Password: at least 8 characters, containing a letter and a number; hashed with bcrypt (cost 12); never returned or logged.
- Public registration always creates role USER. A `role` in the request body is ignored or rejected, so privilege escalation is impossible.
- Login returns a short-lived access JWT (payload: user id and role; 15-minute expiry by default) in the response body (kept strictly in memory on the SPA, never in `localStorage`) and sets a rotating opaque refresh token in an `HttpOnly; Secure; SameSite=Strict; Path=/api/auth` cookie backed by SHA-256 hashes in `refresh_tokens`. Unknown email and wrong password produce the same 401 INVALID_CREDENTIALS response.
- Refresh rotates the cookie inside a database transaction (`revoked_at`, `replaced_by_id`). Replaying an already-rotated token revokes its entire `family_id` and returns 401.
- Logout (`POST /api/auth/logout`) revokes the refresh token in the database, clears the `HttpOnly` cookie, and discards the in-memory token and cached query data.
- The first ADMIN is created by the seed script using credentials from environment variables.

## 2. Role-Based Permissions

| Action | USER | ADMIN |
|---|---|---|
| View, list and search events | Yes | Yes |
| Book tickets | Yes | Yes |
| View and cancel own bookings | Yes | Yes |
| Create, update, delete events; add seats | No | Yes |
| View all bookings and dashboard statistics | No | Yes |

Authentication failures return 401; insufficient role returns 403. The role is read from the database on each request, not trusted blindly from the token.

## 3. Event Management

- **Create:** event code is trimmed and uppercased (3 to 30 characters, letters, digits, hyphen). A duplicate returns 409 DUPLICATE_EVENT_CODE. `startsAt` must be in the future. `ticketPrice >= 0`; `totalSeats >= 1`. `availableSeats` starts equal to `totalSeats`.
- **Update:** duplicate-code check excludes the event itself. Changing `totalSeats` changes `availableSeats` by the same delta; if that would make available seats negative, the update is rejected (409 SEATS_BELOW_BOOKED). Price changes never affect existing bookings.
- **Delete:** allowed only when the event has no bookings at all; otherwise 409 EVENT_HAS_BOOKINGS (protecting booking history and the foreign key).
- **Add seats:** `seats` must be an integer >= 1; `total_seats` and `available_seats` are both incremented in one atomic UPDATE.
- **Listing and search:** only upcoming events (`startsAt > now`) unless an admin passes `includePast=true`. Name and venue match case-insensitively on partial text; category exact; date range inclusive on `startsAt`; price range inclusive. All filters combine with AND. Invalid ranges (from after to, min above max) return 400.

## 4. Ticket Booking

Input: `{ "tickets": N }` for event `:id`, authenticated user.

1. **Validate quantity:** N must be a JSON number that is an integer >= 1. Strings, decimals, zero, negatives, null and missing values return 400 VALIDATION_ERROR.
2. **Atomic reservation:** inside one transaction run a single conditional UPDATE that decrements `available_seats` by N only when `id` matches, `available_seats >= N` and `starts_at > now()`.
3. **If zero rows updated:** look the event up to explain why: not found is 404; started is 409 EVENT_ALREADY_STARTED; otherwise 409 INSUFFICIENT_SEATS. No data has changed, satisfying rule 12.
4. **Create the booking** with `price_per_ticket` copied from the event row returned by the update, `total_price = price_per_ticket * N` (decimal arithmetic), status CONFIRMED, and `booked_at` set by the database.
5. **Commit** and return 201 with the booking and event summary.

Any failure after step 2 rolls the transaction back, so seats are restored automatically.

## 5. Seat Availability

- `available_seats` is the single source of truth, changed only by: booking (decrement), cancellation (increment), add-seats (increment) and admin total-seat edits (delta).
- Invariant: `0 <= available_seats <= total_seats`, enforced by CHECK constraints.
- Consistency check used in tests: `total_seats - available_seats` equals the sum of tickets in CONFIRMED bookings for the event.
- An event is sold out when `available_seats = 0`; it has started when `starts_at <= now()`. Both flags are computed by the server and returned on event responses.

## 6. Booking Cancellation

Input: `POST /api/bookings/:id/cancel` by an authenticated user.

1. Inside one transaction, run a conditional UPDATE on the booking: set status CANCELLED and `cancelled_at = now()` where `id` matches, `user_id` is the caller and status is CONFIRMED.
2. **If zero rows updated:** read the booking. Missing or owned by another user returns 404 (existence is not revealed); already cancelled returns 409 BOOKING_ALREADY_CANCELLED.
3. **Check timing:** if the event's `starts_at <= now()` roll back and return 409 EVENT_ALREADY_STARTED.
4. **Restore seats:** increment the event's `available_seats` by the booking's tickets.
5. Commit and return the updated booking.

Because the status flip is conditional, two simultaneous cancel requests cannot both succeed, so seats are never restored twice.

## 7. Duplicate Booking Prevention

The assessment does not forbid a user booking the same event more than once, so multiple bookings are allowed. "Duplicate" protection means: no double cancellation, no double seat restoration, no overselling, and no duplicate event codes or emails. The frontend disables the confirm button during submission to avoid accidental double submits. Idempotency keys are out of scope.

## 8. Transaction Handling

- Booking and cancellation each run in a single Prisma interactive transaction (or `$transaction` with raw conditional SQL) at the default READ COMMITTED level; correctness comes from atomic conditional UPDATEs that lock the affected row, not from read-then-write checks.
- No read-check-then-update pattern is used for seat counts.
- Transactions are short and contain no external calls.
- Deadlock avoidance: each transaction touches the booking row and then the event row in that fixed order.

## 9. Edge Cases

| Case | Expected behaviour |
|---|---|
| Book exactly the remaining seats | Succeeds; available seats become 0; event shows sold out |
| Book one more than remaining | 409 INSUFFICIENT_SEATS; seats unchanged |
| Two users race for the last seat | Exactly one succeeds, the other gets 409 |
| Event starts at this exact second | Treated as started (`starts_at <= now()`); booking and cancelling rejected |
| Event price changes after booking | Existing bookings keep their original price and total |
| Cancel a booking for an event that started | 409 EVENT_ALREADY_STARTED |
| Cancel another user's booking | 404 |
| Cancel twice | Second call 409; seats restored once |
| Admin reduces total seats below sold seats | 409 SEATS_BELOW_BOOKED |
| Admin deletes an event with bookings | 409 EVENT_HAS_BOOKINGS |
| Duplicate event code differing only by case | Rejected, since codes are normalised to uppercase |
| Token valid but user deleted | 401 |
| Very large ticket count | 409 INSUFFICIENT_SEATS (or 400 above an integer upper bound) |
