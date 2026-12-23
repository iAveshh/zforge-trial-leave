# Leave planner, first version: implementation plan

**Goal:** a small, working team leave planner that later tickets can extend.

**Architecture:** one Node process serves HTML pages and a JSON API over `node:http`. Data is in SQLite through the built-in `node:sqlite`. Rules live in plain functions, SQL in one store, HTML in view functions.

**Tech stack:** Node 22.13 or later, TypeScript (strict, ESM), vitest. Dev dependencies only: `typescript`, `vitest`, `@types/node`. No runtime dependency.

## Global constraints

- npm, with a committed `package-lock.json`. Scripts: `test`, `typecheck`, `build` (to `dist/`), `start`, `dev`.
- Dates are ISO calendar dates `YYYY-MM-DD`, always handled in UTC. No local time zone anywhere.
- Every value from a user or the database is escaped in HTML. All SQL uses bound parameters.
- Made-up people only. No password, no e-mail address. The header picker sets who you act as; the README says this is a demo sign-in and not security.
- Settings: `PORT` (default 3000), `HOST` (default `127.0.0.1`), `DATABASE_FILE` (default `data/leave.db`). `data/`, `dist/`, `node_modules/`, `.sandbox-deploy/` are in `.gitignore`.
- Runs on Linux and Windows: no shell syntax in npm scripts, `.gitattributes` with `* text=auto eol=lf`.

## Files and interfaces

| File | Produces |
|---|---|
| `src/leave/days.ts` | `isIsoDate(s: string): boolean` (real dates only); `countLeaveDays(start: string, end: string): number` (Monday to Friday, both ends included) |
| `src/leave/rules.ts` | `class ValidationError extends Error`; `checkRequest(input: unknown): { personId: number; startDate: string; endDate: string }` |
| `src/db/migrate.ts` | `migrate(db: DatabaseSync, folder: string): string[]` (names applied now) |
| `db/migrations/001_first.sql` | tables `people(id, name unique, role in ('employee','manager'))` and `leave_requests(id, person_id, start_date, end_date, status default 'pending', created_at)`; six made-up people, one a manager |
| `src/db/store.ts` | `class LeaveStore { listPeople(); getPerson(id); addRequest(input); listRequests(filter?: { personId?: number }) }`; `days` on a request is computed with `countLeaveDays`, never stored |
| `src/web/html.ts` | `escapeHtml`, `page(title, body, people, currentPersonId)` |
| `src/web/views.ts` | one function per page |
| `src/web/app.ts` | `createApp(store: LeaveStore): http.Server` |
| `src/server.ts` | opens the database, migrates, listens; closes cleanly on SIGTERM and SIGINT |
| `scripts/deploy-sandbox.mjs` | builds, copies `dist/`, `db/` and `package.json` to `.sandbox-deploy/<env>/`, starts on a free port with a temporary database, checks `/health`, stops; exit 0 only on a 200. Environment name from `ZFORGE_ENVIRONMENT` (default `staging`), checked against `^[A-Za-z0-9._-]{1,40}$` and not `.` or `..` |
| `.github/workflows/ci.yml` | job `test` on `pull_request` and on push to `main`: `npm ci`, typecheck, test, build; `permissions: contents: read` |

Migration rules: files are `NNN_name.sql`, run in number order, each in its own transaction with its row in `schema_migrations`. `migrate` throws, and changes nothing, when two files have the same number or a file name does not match. An applied file that is missing from the folder also throws.

Routes: `GET /` list of requests with name, dates, days and status; `GET /requests/new` and `POST /requests` (form, then 303 to `/`); `POST /act-as` (cookie, 303); `GET /api/people`; `GET /api/requests?personId=`; `POST /api/requests` (201, or 400 `{ "error": "..." }`); `GET /health` (200 `{ "ok": true }`); anything else 404. Bodies over 16 KB get 413.

## Task 1: rules and storage

- [ ] Tests first, seen failing, then code, for:
  - `countLeaveDays('2027-01-04','2027-01-08') === 5`; `('2027-01-08','2027-01-11') === 2`; Saturday to Sunday `=== 0`; one weekday `=== 1`.
  - `isIsoDate`: `2027-02-28` true; `2027-02-30`, `tomorrow`, `2027-2-3`, an empty string false.
  - `checkRequest` refuses: end before start, a period with 0 leave days, over 366 calendar days, an id that is not a positive whole number, a missing field, an input that is not an object.
  - `migrate`: applies once and is empty the second time; two files numbered 002 throw and leave the database as it was; a failing SQL file rolls back wholly; order is by number.
  - `LeaveStore`: an unknown person is a `ValidationError`; a new request is `pending` with the right `days`.
- [ ] `npm test` and `npm run typecheck` pass. Commit.

## Task 2: pages, API, deploy script and CI

- [ ] Tests first against `createApp` on a free port, for: every route above; a bad JSON body is 400; a name holding `<script>` is escaped; form errors show the message and keep the typed dates; a body over 16 KB is 413; an unknown `act-as` person is 400.
- [ ] A test runs the deploy script and expects exit 0, and a non-zero exit when the app cannot start.
- [ ] Pages: plain, readable CSS in one place, labels on every field, works at 375 px wide.
- [ ] README: what it is, how to run it, settings, folder map, how to add a migration.
- [ ] `npm ci`, typecheck, test, build and `node scripts/deploy-sandbox.mjs` pass. Commit.

## Review focus

1. Two migrations with the same number: a clear error, not a half-changed database.
2. A leave period that crosses a year end or a daylight-saving change: days stay right.
3. HTML in names: shown as text.
4. A database file in a folder that does not exist yet: the folder is made.
5. Stop and start again: requests are still there and no migration runs twice.
