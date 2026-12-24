# Allow a morning and an afternoon request on the same day (issue-86, #86)

## Problem
A request for one day can be for its morning or its afternoon (`dayPart`). The overlap rule in `LeaveStore.addRequest` (`src/db/store.ts`) looks only at dates. A person who has a request for the morning of a day is therefore refused a request for the afternoon of that day, and the other way round.

## Goals
- A person can have one request for the morning and one for the afternoon of the same day.
- Every other overlap is still refused.

## Non-goals
- Joining two halves into one request, or showing them as one.
- Changing how days are counted: each half stays its own request of 0.5 days.
- Changing the calendar, list, person page or export layouts.
- Changing how requests are answered: each half is approved or declined on its own.

## Design
Only the query that finds a conflicting request changes. A stored request of the same person that is not declined and shares a calendar day with the new one is a conflict, except when both are half days and their parts differ. A half day always has the same first and last day, so two half days that share a day are on the same date.

The stored request conflicts when any of these holds: the new request is for whole days, the stored one is for whole days (`day_part IS NULL`), or both have the same part. The exception goes into the `WHERE` clause, not into a check of the first row found, so that the other half cannot hide a real conflict.

The error message and status, and the choice of which conflicting request is named (the one that starts first), stay as they are. The rule is shared by the form and `POST /api/requests`, so both get it.

No migration is needed: `day_part` already exists (`db/migrations/003_day_part.sql`). No new input, route or dependency.

The overlap sentence in `README.md` and the row for this error in `docs/api.md` are updated to state the exception.

The calendar already lists each person once per day (`namesAway` in `src/leave/calendar.ts`), so a person with both halves appears once. This stays unchanged.

## Alternatives
- Filter the conflicts in TypeScript after reading all overlapping rows: it works, but reads more rows and splits the rule between SQL and code.
- A database constraint or unique index on person, date and part: it cannot express the overlap of date ranges, and would need a migration.

## Acceptance criteria
1. A person with a request for the morning of a day can add a request for the afternoon of that day; both are stored, each counting 0.5 days.
2. A person with a request for the afternoon of a day can add a request for the morning of that day.
3. A second request for the same half of a day (morning after morning, afternoon after afternoon) is refused with the existing overlap message, and nothing is stored.
4. A half day on any working day of a whole-day request, of one day or several, is refused with the overlap message.
5. A whole-day request, of one day or several, that includes the date of a half-day request is refused.
6. When a morning and an afternoon are both stored for a day, a further morning, afternoon or whole-day request for it is refused.
7. The other overlap rules do not change: whole-day periods that share any calendar day are refused, declined requests block nothing, and other people's requests block nothing.
8. The form and `POST /api/requests` both accept the second half and both refuse the same half.
9. `README.md` and `docs/api.md` state that a morning and an afternoon of the same day do not overlap.

## Risks and rollback
- A wrong condition could let real double bookings through. Tests for both orders and for the refused combinations cover this. In SQL a comparison with `NULL` is not true, so whole days need explicit handling.
- No schema or data change. Rollback is reverting the commit. Pairs of halves stored meanwhile stay readable and are listed and counted as before.

## Assumptions
- The existing message ("shares a day with this one") is kept for a refused same half.
- Pending and approved requests count alike, in any combination across the two halves.
- A declined half blocks neither half.

## Open questions
None
