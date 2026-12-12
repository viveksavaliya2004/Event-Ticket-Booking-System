# AGENTS.md — Instructions for AI Agents

Project: Event Ticket Booking System
Applies to: every AI agent or assistant (Claude, Copilot, ChatGPT, Gemini, etc.) that reads or changes this repository.

These rules are mandatory. If a rule conflicts with a user request, stop and ask one focused question instead of guessing.

---

## 1. Source of Truth

1. The Incubyte assessment PDF is the primary source of functional requirements. Never silently remove, weaken or change one.
2. Follow the documents in `docs/`:
   - `PRD.md`: scope and acceptance criteria
   - `SYSTEM_ARCHITECTURE.md`: layers, flows, error handling
   - `DATABASE_SCHEMA.md`: tables, constraints, indexes
   - `API_DOCUMENTATION.md`: endpoints, envelopes, status and error codes
   - `BUSINESS_LOGIC.md`: rules and edge cases
   - `UI_UX_GUIDELINES.md`: design system and accessibility
   - `TESTING_STRATEGY.md`: test levels, negative cases, coverage targets
3. If code and docs disagree, do not pick silently. Fix whichever is wrong and update the other in the same change, and mention it in the commit message.
4. If an essential requirement is ambiguous, document the ambiguity in `docs/` and ask one focused question before building on an assumption.

---

## 2. Tech Stack (do not change without a documented reason)

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Axios, Lucide React.
- **Backend:** Node.js, Express, TypeScript, JWT, bcrypt, Zod.
- **Database:** PostgreSQL with Prisma (migrations, constraints, transactions).
- **Testing:** Vitest, Supertest, React Testing Library, Playwright.
- **Tooling:** ESLint, Prettier, Swagger/OpenAPI, Docker Compose, GitHub Actions.

Do not add a dependency unless it is clearly needed. State why in the commit message.

---

## 3. TypeScript Rules

- `"strict": true` everywhere. No `any`; use `unknown` and narrow it. No `@ts-ignore` or `@ts-expect-error` without a comment explaining why and a linked task.
- Prefer explicit return types on exported functions.
- Derive types from Zod schemas (`z.infer`) so validation and types never drift.
- No non-null assertions (`!`) unless the invariant is documented next to it.

---

## 4. Architecture Rules (Clean Architecture)

**Backend layers:** `routes` -> `middleware` -> `controllers` -> `services` -> `repositories` -> Prisma.

- Routes only map URLs and attach middleware.
- Controllers parse the request, call one service, and shape the response. No business logic.
- Services contain all business rules and own transactions.
- Repositories are the only code that touches Prisma or SQL. No business rules here.
- Validation lives in `validators/` (Zod) and runs in middleware.
- Errors are `AppError` subclasses from `errors/`; the central error handler formats them.
- Configuration is read once in `config/` and validated at startup.

**Frontend:**
- `pages/` compose features; `features/` hold feature-specific components, hooks and API calls; `components/` holds shared UI primitives.
- Server state goes through TanStack Query. Do not duplicate it in local state.
- All HTTP goes through the Axios instance in `services/`. No `fetch` or Axios calls inside components.
- Keep components small and single-purpose. Split anything that grows past roughly 200 lines.

Never put all logic in one file. Never import upward across layers (for example a repository importing a service).

---

## 5. Test-Driven Development (mandatory for backend logic)

1. **RED:** write a failing test first and commit it (`test: ...`).
2. **GREEN:** write the minimum code to pass and commit (`feat: ...` or `fix: ...`).
3. **REFACTOR:** clean up with tests green and commit (`refactor: ...`).

- Never implement business logic without a test that failed first.
- The Git history must show this Red-Green-Refactor pattern.
- Tests use a real PostgreSQL test database. No in-memory database.
- Required coverage of scenarios: authentication, authorization, duplicate event codes, invalid ticket quantities, insufficient seats, past events, concurrent bookings, correct total price, cancellation permissions, double cancellation, seat restoration.
- Never fake, skip silently, or mark an unexecuted test as passing. Never weaken or delete a test to make it pass; fix the code.
- Report real test output only.

---

## 6. Critical Business Rules (must always hold)

1. Event codes are unique (stored uppercase).
2. Ticket quantity is an integer >= 1.
3. Quantity cannot exceed available seats.
4. Started or past events cannot be booked.
5. Successful bookings are persisted.
6. `total_price = price_per_ticket (at booking time) x tickets`.
7. Only the booking owner can cancel.
8. Cancellation is allowed only before the event starts.
9. A booking cannot be cancelled twice.
10. Cancelling returns seats to the event.
11. Only ADMIN manages events and adds seats.
12. Invalid booking requests never change seat availability.

**Concurrency:** booking and cancellation must use a single transaction with atomic conditional updates (for example `UPDATE ... SET available_seats = available_seats - n WHERE id = ? AND available_seats >= n AND starts_at > now()`). Never use a read-then-write check for seat counts. Never rely on frontend validation.

---

## 7. Security Rules

- Never commit secrets, tokens, passwords, real `.env` files or private keys. Only `.env.example` with placeholders is committed.
- Never hardcode credentials, JWT secrets or database URLs.
- Never log passwords, tokens or full request bodies containing credentials.
- Hash passwords with bcrypt (cost 12). Never return `password_hash`.
- Public registration always creates role USER. Never accept a role from the client.
- Do not bypass validation: every body, query and param passes through a Zod schema.
- Authentication and role checks happen on the backend; frontend route guards are UX only.
- Return generic messages for login failures. Do not reveal whether an email exists.
- Return 404 (not 403) when a user asks for another user's booking.
- Keep rate limiting, helmet and an allow-listed CORS origin enabled.
- Use parameterised queries only (Prisma). If raw SQL is needed, use tagged templates, never string concatenation.

---

## 8. Code Quality Rules

- Follow SOLID, DRY and separation of concerns. Extract duplicated logic into one shared place.
- Reuse existing components, hooks, utilities and validators before writing new ones. Search first.
- Use clear names: verbs for functions, nouns for types, no abbreviations that need explaining.
- Comment the why, not the what. Document non-obvious rules (especially transaction and concurrency logic) with short comments.
- Avoid giant components, giant controllers, speculative abstractions, fake API responses in production code, and unfinished TODOs for mandatory requirements.
- Run ESLint and Prettier before every commit; fix warnings instead of disabling rules.
- Do not overwrite working code without reading it first. Make the smallest change that solves the task.

---

## 9. API and UI Conventions

- Success: `{ "success": true, "data": ..., "meta"?: ... }`. Error: `{ "success": false, "error": { "code", "message", "details" } }`.
- Use the status and error codes in `API_DOCUMENTATION.md`. Add new codes to that document in the same change.
- Every endpoint is documented in Swagger/OpenAPI.
- Money is a decimal string in the API; dates are ISO 8601 UTC.
- UI follows `UI_UX_GUIDELINES.md`: design tokens, accessible forms, loading skeletons, empty and error states, toasts, confirmation dialogs for destructive actions, responsive from 360 px.
- The Book button is disabled for sold-out or started events; Cancel is shown only for cancellable bookings.

---

## 10. Task Tracking

- `TASK_TRACKER.md` (project root) is the source of truth for progress.
- Statuses: `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, `TESTING`, `COMPLETED`.
- Before starting a task: read its requirements, check dependencies, identify affected modules, write tests.
- After finishing: run tests, review the code, update docs, update the task status.
- Never mark a task `COMPLETED` until its acceptance criteria are verified by actually running the checks.
- Never skip a blocked task silently. Mark it `BLOCKED` with the reason.
- Record known issues, technical decisions and real test results in the tracker.
- Work phase by phase. At the end of each phase report: what was implemented, files created or modified, tests run, results, remaining issues, and whether acceptance criteria are met. Then stop and wait for approval.

---

## 11. Verification Before Done

Before declaring any change complete, run and report the results of:

```bash
npm run lint
npm run typecheck
npm test                # backend and frontend
npm run build
```

- Do not claim success, deployment or passing tests that were not actually executed.
- If a command cannot be run in the current environment, say so plainly and list what remains unverified.

---

## 12. Git and AI Transparency

- Commit small, focused changes with Conventional Commit messages: `feat:`, `fix:`, `test:`, `refactor:`, `docs:`, `chore:`.
- Every commit where an AI tool contributed must end with two blank lines and a co-author trailer, as the assessment requires:

```
feat: implement ticket booking service

Used an AI assistant to draft the transaction logic; reviewed and
tested manually, including the concurrent booking test.


Co-authored-by: <AI Tool Name> <AI@users.noreply.github.com>
```

- Never claim AI-generated work was written entirely by hand.
- Keep the full, unedited exported conversation of every AI session in `prompts/` (redact only credentials, personal data and local file paths). Never summarise or edit them.
- `README.md` must contain the section **My AI Usage**: tools used, tasks assisted, how they helped, what was manually reviewed and tested, and a reflection.
- The repository must be a fresh project with its first commit dated after the assessment was received. Never copy code from other repositories.

---

## 13. Do Not

- Do not start implementation of a phase before its documentation is reviewed and approved.
- Do not change requirements, endpoints, status codes or schema without updating the matching docs.
- Do not introduce in-memory databases, mock data in production code, or hidden admin backdoors.
- Do not expose stack traces, SQL errors or internal IDs in client-facing error messages.
- Do not disable linting, type checking or tests to get a build to pass.
- Do not ask unnecessary questions when requirements are already documented.
