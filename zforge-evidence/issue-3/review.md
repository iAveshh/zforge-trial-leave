# Review: issue-3, team calendar page

## Scope and method

`git diff origin/main...HEAD` (source, tests, README), read against the 14 acceptance criteria in spec.md. `/code-review medium` (no findings) and `/simplify` (four cleanup reviewers: reuse, simplification, efficiency, altitude).

## Spec compliance

Criteria 1 to 9 and 11 to 14 are met by the code and have passing tests. Criterion 10 (375 pixel layout) is met in the CSS and markup as far as reading and tests show; it was not viewed in a browser.

## Fixed (commit 9cc2f04)

- The weekend rule was written in three places. It is now `isWeekend` in `src/leave/days.ts`, used by the leave-day count, the calendar names and the weekend shading.
- The shape `Day & { names: string[] }` was repeated. It is now the `CalendarDay` type.

After the commit: `npm test` 145 of 145 passed, `npm run build` passed.

## Open (not fixed, none blocking)

- `listRequestsBetween` maps rows with `toRequest`, which counts leave days the calendar does not read. Small cost at this size.
- The calendar route reads the people twice (once directly, once inside `currentPersonId`), as other routes already do.
- `listRequestsBetween` repeats the sort order of `listRequests`.
- The calendar route rebuilds the query parameters the same way `GET /api/requests` does.
- The server setup in `test/calendar-page.test.ts` repeats that of the other page tests.
- `daysOfMonth` reuses one `Date` object to read weekdays; the `.starts-1` CSS rule has no visible effect and is kept for uniformity.
