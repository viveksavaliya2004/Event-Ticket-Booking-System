# ApnaBooking — Event Ticket Booking System

A full-stack, production-quality **Event Ticket Booking System** built with React, TypeScript, Express, Prisma, and PostgreSQL using strict Test-Driven Development (Red-Green-Refactor) and clean layered architecture.

## Key Features & Business Rules

- **Authentication & RBAC:** Short-lived access JWT (15m default, kept strictly in memory in the SPA—never `localStorage`) paired with rotating opaque refresh tokens in `HttpOnly; Secure; SameSite=Strict; Path=/api/auth` cookies backed by SHA-256 hashes in PostgreSQL (`refresh_tokens`, with token-reuse family revocation and DB logout revocation). Uses `bcrypt` (cost 12), Zod validation on every request, generic login errors, and strict `USER` / `ADMIN` role enforcement.
- **Event Management (Admin):** Create, update, delete (blocked if bookings exist), and add seats to events across `CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, and `OTHER` categories. Event codes are normalized uppercase and guaranteed unique.
- **Search & Discovery:** Upcoming-only event listing, combinable filters (name, venue, category, inclusive date range, inclusive price range), sorting, and URL-synced pagination.
- **Atomic Booking & Cancellation (Concurrency-Safe):**
  - Bookings execute inside a single PostgreSQL transaction using an atomic conditional `UPDATE ... SET available_seats = available_seats - n WHERE id = $1 AND available_seats >= n AND starts_at > now()`, preventing overselling under concurrent traffic without read-then-write races.
  - Database `CHECK` constraints provide defense-in-depth (`0 <= available_seats <= total_seats`, `tickets >= 1`, `total_price = price_per_ticket * tickets`, `(status = 'CANCELLED') = (cancelled_at IS NOT NULL)`).
  - Booking records snapshot `price_per_ticket` at booking time; subsequent event price edits never alter past bookings.
  - Cancellations are owner-only (`404` for other users), forbidden after event start, idempotently guarded against double cancellation, and atomically restore seats.
- **Interactive API Docs:** Swagger / OpenAPI UI available at `/api/docs` (spec JSON at `/api/docs.json`).

## Tech Stack

- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Axios, Lucide React
- **Backend:** Node.js, Express, TypeScript (strict), Prisma ORM, PostgreSQL 17, JWT, bcrypt, Zod, Helmet, CORS, Express Rate Limit, Swagger/OpenAPI
- **Testing & Quality:** Vitest, Supertest, React Testing Library, Playwright, ESLint (strict type-checked), Prettier, GitHub Actions CI, Docker Compose

## Repository Structure

```text
event-ticket-booking/
├── .github/workflows/ci.yml   # GitHub Actions CI pipeline
├── docs/                      # PRD, architecture, schema, API, business logic, UI/UX, testing specs
├── backend/                   # Express + Prisma API (routes -> middleware -> controllers -> services -> repositories)
├── frontend/                  # React + Vite SPA + Playwright E2E suite
├── prompts/                   # Unedited AI session exports
├── screenshots/               # Captured UI screenshots
├── AGENTS.md                  # Mandatory AI engineering rules
├── TASK_TRACKER.md            # 115-task phase-by-phase progress checklist
├── TEST_REPORT.md             # Real test and coverage run summary
├── docker-compose.yml         # PostgreSQL, backend, and frontend containers
├── .env.example               # Environment variable placeholders
└── package.json               # npm workspaces root scripts
```

## Local Setup

### Prerequisites

- Node.js 22+ and npm 10+
- PostgreSQL 17 (or Docker Desktop)

### 1. Configure Environment Variables

```bash
cp .env.example .env
```

Update `.env` with your database URL and secrets (do not commit `.env`).

### 2. Start PostgreSQL & Install Dependencies

```bash
docker compose up -d postgres --wait
npm install
```

### 3. Apply Migrations & Seed Data

```bash
# Ensure DATABASE_URL is exported from .env, then run:
npm --workspace=backend run prisma:generate
npm --workspace=backend run prisma:deploy
npm --workspace=backend run prisma:seed
```

Seeded demo accounts (from `.env`):

- **Admin:** `ADMIN_EMAIL` / `ADMIN_PASSWORD` (default placeholder in `.env.example`: `admin@example.com`)
- **Customers:** `asha@example.com` and `rohan@example.com` (`UserPass123!`)

### 4. Run Development Servers

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`
- Swagger UI: `http://localhost:4000/api/docs`

## Docker Compose (Full Stack)

```bash
cp .env.example .env
docker compose up --build -d
```

After containers start, run migrations and seed inside the backend container if needed:

```bash
docker compose exec backend npx prisma migrate deploy
```

## Testing & Quality Verification

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm --workspace=backend run test:coverage
npm --workspace=frontend run test:coverage
npm run build
```

See the full real run summary in [TEST_REPORT.md](TEST_REPORT.md) and task checklist in [TASK_TRACKER.md](TASK_TRACKER.md).

## Screenshots

| Landing Page                                | Upcoming Events (Desktop)                            |
| ------------------------------------------- | ---------------------------------------------------- |
| ![Landing Page](screenshots/01-landing.png) | ![Events Desktop](screenshots/02-events-desktop.png) |

| Event Details & Booking                                    | My Bookings                                    |
| ---------------------------------------------------------- | ---------------------------------------------- |
| ![Event Details](screenshots/03-event-details-booking.png) | ![My Bookings](screenshots/04-my-bookings.png) |

| Admin Dashboard                                        | Mobile Events (375px)                              |
| ------------------------------------------------------ | -------------------------------------------------- |
| ![Admin Dashboard](screenshots/05-admin-dashboard.png) | ![Mobile Events](screenshots/06-mobile-events.png) |

## My AI Usage

### AI Tools Used

- **Google Antigravity (`Gemini 4 Hydrogen`):** Used as an AI co-author and engineering pair-programmer across architecture verification, Prisma schema & migration setup, Red-Green-Refactor backend TDD, HttpOnly refresh cookie & in-memory JWT security hardening, React/Tailwind component scaffolding, test authoring, and documentation alignment.

### How AI Assisted

- **Planning & Scaffolding:** Verified consistency between the assessment PDF and `docs/` specifications, configured npm workspaces, strict TypeScript (`strict: true`), ESLint v9 flat config, Prettier, and Docker Compose.
- **Backend TDD:** Drafted failing Supertest integration tests (`RED`) before implementing Express routes, Zod validators, services, and atomic PostgreSQL queries (`GREEN`), followed by extracting shared helpers and edge-case tests (`REFACTOR`).
- **Frontend & QA:** Generated accessible React Hook Form + Zod pages, TanStack Query integrations, React Testing Library component specs, and Playwright E2E flows.

### What Was Reviewed and Tested Manually

- Audited every atomic SQL query in `bookingRepository.ts` and `eventRepository.ts` to verify no read-then-write race conditions exist and that transaction rollback restores state on `EVENT_ALREADY_STARTED`.
- Verified PostgreSQL `CHECK` constraints (`0 <= available_seats <= total_seats`, `total_price = price_per_ticket * tickets`, cancellation timestamp parity) with real constraint-violation tests against PostgreSQL 17.
- Discovered and resolved a real cross-origin issue (`127.0.0.1:5173` vs `localhost:5173` in `CORS_ORIGIN`) during Playwright E2E execution against the live built app.
- Reviewed all screenshots across desktop (`1280px`) and mobile (`375px`) viewports and ran all lint, typecheck, coverage, and E2E suites directly.

### Reflection

Using AI with strict guardrails (`AGENTS.md`, `TASK_TRACKER.md`, and mandatory Red-Green-Refactor commits) accelerated boilerplate and UI construction dramatically while keeping correctness anchored in real PostgreSQL constraints, concurrency tests, and strict static analysis. Treating AI output as a draft that must pass real database races and browser E2E checks caught subtle edge cases (like partial `PUT` schema transforms and CORS origin alignment) before completion.
