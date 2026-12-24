# Refuse leave that starts in the past (issue-54, #54)

## Problem
People can ask for leave that is already over. `checkRequest` in `src/leave/rules.ts` limits how far ahead a request may start (730 days), but has no lower limit on the start date.

## Goals
- Refuse a new request whose first day is before today, counted in UTC, with a clear message.
- Make the tests independent of the real date.

## Non-goals
- Changing, hiding or deleting stored requests, including past ones.
- Changing how requests are answered: a manager can still approve or decline a pending request whose dates have passed.
- A way to record past leave (for example sickness) for a manager or anyone else.
- A `min` attribute or other browser-side limit on the form's date fields; the server's message is what the person sees.

## Design
### The rule
`checkRequest` already receives the clock's time as `today`. Add one check: a `startDate` earlier than today's UTC date is refused with

`Start date must be no earlier than <today> (today in UTC)`

where `<today>` is `YYYY-MM-DD`. A request starting today is accepted, also as half a day, whatever the time of day. The check sits next to the existing latest-start check: after the two dates are found to be real dates and before the end-before-start check. So a request that starts in the past and breaks a later rule too reports the past start.

The form and `POST /api/requests` both go through `LeaveStore.addRequest`, so both get the rule and already show the message with status 400. No route, schema or migration changes.

### Tests
Several existing tests would fail, at once or once the real date passes their fixed dates:

- `test/rules.test.ts` and `test/app.test.ts` use 1 to 3 January 2027 for "no working day" with a clock of 4 January 2027. Those periods must move to on or after the test's today, and still include a public holiday (for example 26 to 28 March 2027).
- `test/store.test.ts`, "lists the requests that overlap a period", adds requests starting in December 2026 with a clock of 4 January 2027. It gets a fixed clock on or before 1 December 2026, which keeps the month and year boundaries it tests.
- `test/store.test.ts` (the statuses helper) and `test/calendar-page.test.ts` create a `LeaveStore` with the real clock and add fixed dates. They get a fixed clock on or before their earliest start.
- `test/server.test.ts` posts a fixed date to the built server, which runs on the real clock. The test gives the child process a fixed clock from the test side (for example a preloaded module that fixes `Date`), with no new server setting.

New tests use an injected clock: yesterday refused, today accepted, the UTC day boundary, and the refusal through the form and the API.

### Documentation
`README.md` (the paragraph on request rules) and `docs/api.md` (the `startDate` field, and the error table with its order) state the new rule and message.

## Alternatives
- Refuse only requests whose last day is past: it would allow leave that started earlier and is still running, but the ticket says a request that starts before today is refused.
- Check in the web routes instead of `checkRequest`: two places to keep in step, and the rules belong in `src/leave/`.
- A server setting for the clock so the server test can fix it: adds production surface only for tests.

## Acceptance criteria
1. A request whose start date is the day before today (UTC) is refused and nothing is stored, also when its end date is today or later.
2. A request whose start date is today (UTC) is accepted.
3. "Today" is the UTC date: at `23:59:59Z` that date is accepted as a start, and one second later it is refused.
4. `POST /api/requests` with a past start answers 400 with `{"error": "Start date must be no earlier than <today> (today in UTC)"}`.
5. The new-request form with a past start answers 400, shows the same message and keeps the typed values.
6. Requests already stored with a past start are still listed, exported, shown in the calendar and can be answered as before.
7. The tests pass whatever the real date is: no test outcome changes when the system clock is before or after the fixed dates the tests use.
8. `README.md` and `docs/api.md` describe the rule and its message.

## Risks and rollback
- Leave already under way, or taken and not yet entered, can no longer be recorded. This follows the ticket.
- People west of UTC: late in their day the UTC date is already tomorrow, so their local "today" is refused. The ticket asks for UTC, and the message names the date used.
- The fixed dates in the `README.md` and `docs/api.md` examples will be refused if copied after those dates, as the 730-day limit already makes dated examples age.
- Criterion 7 is checked by reading the tests for real-clock use; `npm test` on one day cannot prove it alone.
- Rollback: revert the pull request. There is no data or schema change.

## Assumptions
- Only the start date needs the check, since the end date may not be before it.
- The message wording above is acceptable; it mirrors the existing latest-start message.

## Open questions
None
