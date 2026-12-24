# Refuse overlapping requests of one person (issue-19, #19)

## Problem

A person can ask for leave twice for the same day. Nothing compares a new request with the ones already stored for that person, neither through the form nor through the API.

## Goals

- Refuse a new request that shares a calendar day with a stored request of the same person.
- Say in the refusal which dates the other request has.
- Apply the rule the same way to the form (`POST /requests`) and the API (`POST /api/requests`).

## Non-goals

- Finding, showing or repairing overlaps already in stored data.
- Any rule between requests of different people.
- Editing, cancelling or approving requests (the app has none of these).
- A database migration or constraint.

## Design

Overlap is judged on calendar days, both ends included, not on working days. A new period overlaps a stored one when `newStart <= storedEnd` and `storedStart <= newEnd`. So a shared Saturday or Sunday is enough, and periods that only follow each other (one ends on the day before the other starts) do not overlap.

The check lives in `LeaveStore.addRequest` (`src/db/store.ts`), the one place both routes use to add a request. It runs after the existing input checks and the person lookup: a query with bound parameters for this person's first overlapping request (ordered by start date, then id). If there is one, `addRequest` throws `ValidationError` and inserts nothing. The query and the insert are synchronous with no `await` between them, so two HTTP requests in the one server process cannot both pass the check.

Message, with the stored request's dates:

`This person already has a request from 2027-01-04 to 2027-01-08 that shares a day with this one`

If several stored requests overlap, the message names the first one only. A new request that breaks an earlier rule keeps that rule's message: a weekend-only request is still answered with "The period has no working day".

The test for several overlaps stores separate requests, the later start first, and asks for one period spanning them, so it proves the ordering.

The routes need no change: a `ValidationError` already gives status 400, as `{"error": "..."}` from the API and as the form page with the message and the typed dates. The README's paragraph on what a request must satisfy gets one sentence about the new rule.

Tests are written first: the store (overlap shapes, neighbouring periods, weekend-only shared days, other people) and both routes.

## Alternatives

- A database trigger in a new migration: it would also guard writes that bypass the store, but there are none, and it would split the rule and its message between SQL and code.
- Comparing only working days: rejected, the ticket says shared weekend days are refused too.
- Status 409 for the API: more specific, but every refused request answers 400 today.
- Listing every overlapping request in the message: longer, and one is enough to act on.

## Acceptance criteria

1. A request whose period shares at least one calendar day with a stored request of the same person is refused and not stored; this covers identical periods, a partial overlap at either end, one period inside the other, and a single shared end day.
2. The refusal message contains the start and end date of the overlapping stored request; if several overlap, those of the one with the earliest start date.
3. A request is accepted when its period overlaps only requests of other people.
4. A request is refused when the only days it shares with a request of the same person are a Saturday or Sunday (for example 2027-01-08 to 2027-01-10 stored, 2027-01-09 to 2027-01-12 asked).
5. A request that starts the day after a stored request of the same person ends, or ends the day before one starts, is accepted.
6. `POST /api/requests` answers 400 with `{"error": "<message>"}` for an overlapping request.
7. `POST /requests` answers 400 with the form page showing the message and keeping the typed dates for an overlapping request.

## Risks and rollback

- Clients that could add overlapping requests now get 400. That is the wanted change.
- Every stored request counts, whatever its status. If rejected or cancelled statuses are added later, they will need to be left out of the check.
- The check is not protected against a second process writing to the same database file at the same moment. The app runs as one process.
- No schema or data change. Rollback is reverting the pull request.

## Assumptions

- All stored requests count; today the only status the app writes is `pending`.
- "Shares a day" means any calendar day, including weekends.
- One server process writes to the database.

## Open questions

None
