# Product Requirements Document (PRD)

Event Ticket Booking System · Version 1.0 · Source of truth: Incubyte TDD Kata assessment PDF

## 1. Project Overview

The Event Ticket Booking System is a full-stack web application where users browse upcoming events (concerts, conferences, sports, theatre) and book tickets, while administrators create and manage events and seat inventory. The system guarantees accurate seat availability and never oversells, even under concurrent bookings.

## 2. Problem Statement

Ticketing systems fail in three ways: they oversell when many users book the last seats at once, they let invalid operations (past events, double cancellations, cancelling someone else's booking) slip through, and they give admins no reliable view of inventory. This project solves those problems with backend-enforced rules and database-level atomicity.

## 3. Objectives

- Deliver every functional requirement of the assessment PDF without silent changes.
- Enforce all business rules on the backend; the frontend only mirrors them for UX.
- Use safe transactions and atomic updates so seats are never oversold.
- Follow strict TDD (Red-Green-Refactor) for backend logic, visible in Git history.
- Provide a polished, responsive, accessible React interface.
- Be transparent about AI usage (Co-authored-by trailers, README section, preserved prompts/).

## 4. Target Users

| Role | Description | Key needs |
|---|---|---|
| Visitor | Unauthenticated person | See landing page, register, log in |
| USER | Registered customer | Find events, book, view and cancel own bookings |
| ADMIN | Event organiser / operator | Manage events and seats, see statistics and all bookings |

Admin accounts are created only through the seed script or a protected admin-creation path. Public registration always creates role USER.

## 5. Functional Requirements

### 5.1 Authentication
- FR-A1 Register with name, email, password (role forced to USER).
- FR-A2 Log in with email and password; receive a JWT.
- FR-A3 Passwords hashed with bcrypt; never returned by the API.
- FR-A4 Protected endpoints require a valid Bearer token.
- FR-A5 GET /api/auth/me returns the current user profile.
- FR-A6 Logout discards the token on the client.

### 5.2 Events
- FR-E1 Every event has: unique ID, unique event code, name, description, venue, category, date and time, ticket price, total seats, available seats, created and updated timestamps.
- FR-E2 ADMIN can create, update and delete events and add seats.
- FR-E3 Any authenticated user can list upcoming events and view event details.
- FR-E4 Search by name, venue, category, date range and price range (combinable).
- FR-E5 Event codes are unique; duplicates on create or update are rejected with a clear error.

### 5.3 Bookings
- FR-B1 A user books N tickets for an event (body: `{ "tickets": N }`).
- FR-B2 The UI shows ticket price and total amount before confirming.
- FR-B3 A booking stores user, event, ticket count, ticket price at booking time, total price, booking timestamp and status (CONFIRMED or CANCELLED).
- FR-B4 Users list their own bookings and open booking details.
- FR-B5 Users cancel their own CONFIRMED bookings before the event starts; seats return to availability.

### 5.4 Admin Dashboard
- FR-D1 Statistics: total events, upcoming events, total bookings, confirmed bookings, cancelled bookings, total available seats (all computed from database records).
- FR-D2 Event management table with create, edit, delete and add-seats actions.
- FR-D3 Booking overview listing all bookings with user and event.

## 6. Business Rules (mandatory)

1. Event codes are unique.
2. Ticket quantity is an integer ≥ 1.
3. Ticket quantity cannot exceed available seats.
4. Past (already started) events cannot be booked.
5. Successful bookings are persisted.
6. Total price = ticket price at booking time × quantity.
7. Only the booking owner can cancel.
8. Cancellation is allowed only before the event starts.
9. A booking cannot be cancelled twice.
10. Cancelling returns seats to the event.
11. Only ADMIN manages events and adds seats.
12. Invalid booking requests never change seat availability.

Detailed handling is in BUSINESS_LOGIC.md.

## 7. Non-Functional Requirements

- **Security:** bcrypt hashing, JWT with expiry, Zod validation on every input, role-based authorization, rate limiting, restricted CORS, secrets only in environment variables, helmet headers.
- **Reliability:** atomic booking and cancellation; database CHECK constraints as a last line of defence.
- **Performance:** paginated lists, indexed search columns, list responses under 300 ms for typical data.
- **Usability:** responsive from 360 px to desktop, WCAG 2.1 AA targets, loading skeletons, toasts, empty and error states.
- **Maintainability:** layered backend (routes, controllers, services, repositories), strict TypeScript, ESLint and Prettier.
- **Quality:** high test coverage with meaningful cases; backend services at least 90 percent line coverage.
- **Observability:** structured error logging without leaking secrets.
- **Portability:** Docker Compose runs PostgreSQL, backend and frontend locally.

## 8. Constraints and Assumptions

- Persistent database is PostgreSQL; no in-memory database.
- Single currency, default INR, shown with two decimals.
- All timestamps stored in UTC; displayed in the user's local time.
- Deleting an event that has any bookings, confirmed or cancelled, is rejected (409); only events with no booking history can be deleted.
- No payment processing; booking is confirmed immediately.

## 9. Acceptance Criteria

- All 12 business rules are enforced and covered by automated tests.
- 50 parallel requests for the last 5 seats result in exactly 5 seats sold and none negative.
- A USER calling any admin endpoint receives 403; an unauthenticated caller receives 401.
- Search filters work individually and combined, and respect pagination.
- The Book button is disabled for sold-out or started events; Cancel is shown only for cancellable bookings.
- README contains setup steps, screenshots, test report and the My AI Usage section; prompts/ holds unedited chat exports.

## 10. Out of Scope

Payments, email delivery, seat maps, refunds, multi-currency, social login.
