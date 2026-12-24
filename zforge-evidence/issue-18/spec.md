# Refuse leave that starts more than two years ahead (issue-18, #18)

## Problem

A typing error in the year of a leave request is accepted, for example 2207 instead of 2027. `checkRequest` in `src/leave/rules.ts` checks that both dates are real, that the end is not before the start, that the period covers at most 366 calendar days and that it has a working day. Nothing limits how far in the future a request can start, so the wrong request is saved and listed. A typo in the end year alone is already refused by the 366-day limit; a typo in the start year together with the end year is not.

## Goals

- Refuse a request whose start date is more than 730 days after today's UTC date, with a clear message, in the form and in the API.
- Accept a start date exactly 730 days ahead.
- Keep tests independent of the real date.

## Non-goals

- A minimum notice.
- Any new limit on past start dates.
- A separate limit on the end date: an accepted start may have an end more than 730 days ahead, still within the 366-day span limit.
- Changing or removing requests already stored.
- A browser-side `max` attribute on the date fields.

## Design

The rule goes in `checkRequest`, which both `POST /requests` and `POST /api/requests` already reach through `LeaveStore.addRequest`.

- `checkRequest(input, today)` takes the current time as a required `Date`. It takes the UTC calendar date of `today` (the time of day is dropped) and refuses a start date more than 730 whole days after it. The limit is a constant next to `MAX_CALENDAR_DAYS`.
- The check runs after both dates are confirmed to be real dates and before the end-before-start, span and working-day checks. So a mistyped start year is reported as such, not as "End date must not be before the start date".
- The error is a `ValidationError` naming the limit and the latest allowed date, for example: `Start date must be no later than 2028-12-23 (730 days after today)`.
- `LeaveStore` takes an optional clock, `constructor(db, now = () => new Date())`, and passes `now()` to `checkRequest` on each request, so a long-running server moves the limit forward each UTC day. `src/server.ts` stays as it is.
- `src/web/app.ts` and `src/web/views.ts` need no change: the form already answers 400 with the message and keeps the typed dates, and the API already answers 400 with `{"error": ...}`.
- Tests pass a fixed date to `checkRequest` and a fixed clock to `LeaveStore`, including the store used by the app tests. `test/server.test.ts` runs the built server with the real clock; its request dates (January 2027) stay inside the limit on any date from early January 2025 on, because past dates are allowed, so it does not change.
- The fixed date in `test/rules.test.ts` is chosen so the existing 2028 cases stay inside the limit and still test the 366-day span, not the new rule.
- The request rules paragraph in `README.md` states the new limit.

No database change, migration, new route, setting or dependency.

## Alternatives

- Check in the web routes: two places to keep alike, and `LeaveStore` would still accept the request.
- A limit of two calendar years: differs from 730 days across a leap year. The acceptance criteria say 730 days, so the title's "two years" is read as that.
- Fake timers in tests instead of an injected clock: would also affect the HTTP server and `fetch` in the app tests, and hides the dependency on the current date.
- A `max` attribute on the start date field: the browser would stop the submit with its own message, and the views would need the clock. It can be added later.

## Acceptance criteria

1. With a fixed today, a request starting 731 days after the UTC date of today is refused by `checkRequest` with a `ValidationError` whose message names the 730-day limit and the latest allowed start date.
2. With a fixed today, a request starting exactly 730 days after the UTC date of today is accepted.
3. `POST /api/requests` with a start date more than 730 days ahead answers 400 with that message in `error`, and nothing is stored.
4. `POST /requests` with a start date more than 730 days ahead answers 400 with the form showing that message and the typed dates, and nothing is stored.
5. The result is the same at the start and at the end of a UTC day (00:00:00Z and 23:59:59Z).
6. A request with a start year of 2207 is refused with the start-date limit message, even when its end date is before its start date.
7. Tests of the limit use a fixed date or clock, and no test result changes as the real date advances.
8. `README.md` states that a request can start at most 730 days after today (UTC).
9. `LeaveStore` reads its clock for each request: a start date refused at one clock time is accepted by the same store after the injected clock advances far enough.

## Risks and rollback

- Behaviour change: a genuine request more than 730 days ahead is now refused. This is what the ticket asks for.
- "Today" is the UTC date, so for users far from UTC the latest allowed date changes at a time other than their local midnight.
- The server clock decides the limit; a wrong clock moves it.
- Changing the `checkRequest` signature affects its callers; `LeaveStore` is the only one in `src/`, and the type check in the build catches a missed one there.
- Rows already stored beyond the limit are still listed.
- Rollback: revert the pull request. No data or schema change to undo.

## Assumptions

- "Today" is the UTC calendar date at the moment the request is handled.
- The limit applies to the start date only, as the title and first criterion say.
- A year typo that stays within 730 days, or lands in the past, is out of this change.

## Open questions

None
