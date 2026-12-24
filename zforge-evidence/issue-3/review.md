# Review: issue-3, team calendar page

## Scope and method

`git diff origin/main...HEAD` (source, tests, README), read against the 14 acceptance criteria in spec.md. In the first verify run: `/code-review medium` (no findings) and `/simplify` (four cleanup reviewers: reuse, simplification, efficiency, altitude).

This verify run follows the merge of main (commit 23a1326). The merge added nothing to this change's source or tests, so the two commands were not run again; the diff was read again, and `npm test` (145 of 145) and `npm run build` passed on the merged head. docs/api.md, new from main, covers the JSON routes only, and the calendar adds none.

## Spec compliance

Criteria 1 to 9 and 11 to 14 are met by the code and have passing tests. Criterion 10 (375 pixel layout) is met in the CSS and markup as far as reading and tests show; it was not viewed in a 375 pixel window.

## Fixed (commit 9cc2f04)

- The weekend rule was written in three places. It is now `isWeekend` in `src/leave/days.ts`, used by the leave-day count, the calendar names and the weekend shading.
- The shape `Day & { names: string[] }` was repeated. It is now the `CalendarDay` type.

## Decisions answered on the pull request (no code change asked)

- Declined and cancelled requests: keep as built; a later ticket leaves them out.
- Pending requests: all names look the same.
- Visibility of names and leave dates: accepted for this demo app.

## Open (not fixed, none blocking)

- `listRequestsBetween` maps rows with `toRequest`, which counts leave days the calendar does not read. Small cost at this size.
- The calendar route reads the people twice (once directly, once inside `currentPersonId`), as other routes already do.
- `listRequestsBetween` repeats the sort order of `listRequests`.
- The calendar route rebuilds the query parameters the same way `GET /api/requests` does.
- The server setup in `test/calendar-page.test.ts` repeats that of the other page tests.
- `daysOfMonth` reuses one `Date` object to read weekdays; the `.starts-1` CSS rule has no visible effect and is kept for uniformity.
