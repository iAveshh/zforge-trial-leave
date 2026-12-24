# Refuse leave that starts more than 7 days in the past (issue-54, #54)

## Problem
People can ask for leave that is already over. `checkRequest` in `src/leave/rules.ts` limits how far ahead a request may start (730 days), but has no lower limit on the start date. People who come back from being ill still need to enter leave that started a few days ago.

## Goals
- Refuse a new request whose first day is more than 7 days before today, counted in UTC, with a clear message.
- Accept a first day up to and including 7 days before today.
- Make the tests independent of the real date.

## Non-goals
- Changing, hiding or deleting stored requests, including past ones.
- Changing how requests are answered: a manager can still approve or decline a pending request whose dates have passed.
- A different limit for illness or any other reason, or a way for a manager to record older leave.
- A `min` attribute or other browser-side limit on the form's date fields; the server's message is what the person sees.

## Design
### The rule
`checkRequest` already receives the clock's time as `today`. Add one check: the earliest accepted start is today's UTC date minus 7 days (a named constant next to `MAX_DAYS_AHEAD`). A `startDate` before it is refused with

`Start date must be no earlier than <earliest> (7 days before today)`

where `<earliest>` is `YYYY-MM-DD`. The time of day makes no difference, and the same limit applies to half a day. Only the start date counts: leave that started within the limit may end before or after today.

The check sits next to the existing latest-start check: after the two dates are found to be real dates and before the end-before-start check. So a request that starts too early and breaks a later rule too reports the early start.

The form and `POST /api/requests` both go through `LeaveStore.addRequest`, so both get the rule and already show the message with status 400. No route, schema or migration changes.

### Tests
Tests that add requests with fixed dates must not run on the real clock, or they start failing once those dates are more than 7 days old:

- `test/store.test.ts`, "lists the requests that overlap a period", adds a request starting on 1 December 2026 with a clock of 4 January 2027. It gets a fixed clock on or before 8 December 2026, which keeps the month and year boundaries it tests.
- `test/store.test.ts` (the statuses helper) and `test/calendar-page.test.ts` create a `LeaveStore` with the real clock. They get a fixed clock no later than 7 days after their earliest start.
- `test/server.test.ts` posts a fixed date to the built server, which runs on the real clock. The test gives the child process a fixed clock from the test side (for example a preloaded module that fixes `Date`), with no new server setting.

The 1 to 3 January 2027 periods in `test/rules.test.ts` and `test/app.test.ts` run on a clock of 4 January 2027, so they stay within the limit and need no change. The plan should look for any other test this list misses.

New tests use an injected clock: 7 days ago accepted, 8 days ago refused, the UTC day boundary, and the refusal through the form and the API.

### Documentation
`README.md` (the paragraph on request rules) and `docs/api.md` (the `startDate` field, and the error table with its order) state the new rule and message.

## Alternatives
- Refuse every start before today: the ticket's second acceptance line reads this way, but it would shut out people coming back from illness, and the requester has confirmed the 7 days.
- Count 7 working days, skipping weekends and holidays: the ticket says days, so calendar days are used.
- Check in the web routes instead of `checkRequest`: two places to keep in step, and the rules belong in `src/leave/`.
- A server setting for the clock so the server test can fix it: adds production surface only for tests.

## Acceptance criteria
1. A request whose start date is 7 days before today (UTC) is accepted.
2. A request whose start date is 8 days before today (UTC) is refused and nothing is stored, also when its end date is today or later.
3. A request whose start date is yesterday or today (UTC) is accepted.
4. "Today" is the UTC date: at `23:59:59Z` the date 7 days before it is accepted as a start, and one second later that same start is refused.
5. `POST /api/requests` with a start that is too early answers 400 with `{"error": "Start date must be no earlier than <earliest> (7 days before today)"}`.
6. The new-request form with a start that is too early answers 400, shows the same message and keeps the typed values.
7. Requests already stored with an older start are still listed, exported, shown in the calendar and can be answered as before.
8. The tests pass whatever the real date is: no test outcome changes when the system clock is before or after the fixed dates the tests use.
9. `README.md` and `docs/api.md` describe the rule and its message.

## Risks and rollback
- Leave that started more than 7 days ago, for example after a long illness or never entered, can no longer be recorded. This follows the ticket.
- Anyone can use the 7 days, not only people who were ill; requests still need a manager's answer.
- The fixed dates in the `README.md` and `docs/api.md` examples will be refused if copied more than 7 days after those dates.
- Criterion 8 is checked by reading the tests for real-clock use; `npm test` on one day cannot prove it alone.
- Rollback: revert the pull request. There is no data or schema change.

## Assumptions
- The ticket's two lines, "a start of up to 7 days ago is still accepted" and "a request that starts before today (UTC) is refused", contradict each other if both are read literally. The requester's revision note says a request may start up to 7 days in the past, so the refusal applies only to starts earlier than that.
- "7 days" means calendar days, and the seventh day back is included.
- The limit applies to everyone, whatever the reason for the leave.
- Only the start date needs the check, since the end date may not be before it.
- The message wording above is acceptable; it mirrors the existing latest-start message.

## Open questions
- Should the ticket's line "A request that starts before today (UTC) is refused" be reworded to match the 7-day limit? This spec does not wait for it.
