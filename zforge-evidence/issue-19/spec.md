# Refuse overlapping requests of one person (issue-19, #19)

## Problem

A person can ask for leave twice for the same day. Nothing compares a new request with the ones already stored for that person, neither through the form nor through the API.

## Goals

- Refuse a new request that shares a calendar day with a stored request of the same person that is not declined.
- Say in the refusal which dates the other request has.
- Apply the rule the same way to the form (`POST /requests`) and the API (`POST /api/requests`).

## Non-goals

- Finding, showing or repairing overlaps already in stored data.
- Any rule between requests of different people.
- Adding the status `declined` or any way to set it: issue 10 owns that.
- Editing, cancelling or approving requests.
- A database migration or constraint.

## Design

Overlap is judged on calendar days, both ends included, not on working days. A new period overlaps a stored one when `newStart <= storedEnd` and `storedStart <= newEnd`. So a shared Saturday or Sunday is enough, and periods that only follow each other (one ends on the day before the other starts) do not overlap.

A stored request with status `declined` is ignored. Every other status blocks, including any status added later. The query therefore excludes `declined` (`status <> 'declined'`) and does not list the statuses that block.

The check lives in `LeaveStore.addRequest` (`src/db/store.ts`), the one place both routes use to add a request. It runs after the existing input checks and the person lookup: a query with bound parameters for this person's first overlapping request that is not declined (ordered by start date, then id). If there is one, `addRequest` throws `ValidationError` and inserts nothing. The query and the insert are synchronous with no `await` between them, so two HTTP requests in the one server process cannot both pass the check.

Message, with the stored request's dates:

`This person already has a request from 2027-01-04 to 2027-01-08 that shares a day with this one`

If several requests block, the message names the first one only. A new request that breaks an earlier rule keeps that rule's message: a weekend-only request is still answered with "The period has no working day".

The test for several overlaps stores separate requests, the later start first, and asks for one period spanning them, so it proves the ordering.

The status `declined` comes from issue 10, which is being built and is not on this branch. This change does not depend on it: the status column already exists, and the tests set a stored row to `declined` directly in the test database. Both changes may touch `src/db/store.ts`; whichever merges second resolves any conflict.

The routes need no change: a `ValidationError` already gives status 400, as `{"error": "..."}` from the API and as the form page with the message and the typed dates. The README's paragraph on what a request must satisfy gets one sentence about the new rule.

Tests are written first: the store (overlap shapes, neighbouring periods, weekend-only shared days, other people, declined and other statuses) and both routes.

## Alternatives

- A database trigger in a new migration: it would also guard writes that bypass the store, but there are none, and it would split the rule and its message between SQL and code.
- Listing the statuses that block (such as `pending`): rejected, a status added later would stop blocking without anyone deciding that.
- Comparing only working days: rejected, the ticket says shared weekend days are refused too.
- Status 409 for the API: more specific, but every refused request answers 400 today.
- Listing every overlapping request in the message: longer, and one is enough to act on.

## Acceptance criteria

1. A request whose period shares at least one calendar day with a stored, not declined request of the same person is refused and not stored; this covers identical periods, a partial overlap at either end, one period inside the other, and a single shared end day.
2. The refusal message contains the start and end date of the overlapping stored request that is not declined; if several overlap, those of the one with the earliest start date.
3. A request is accepted when its period overlaps only requests of other people.
4. A request is refused when the only days it shares with a not declined request of the same person are a Saturday or Sunday (for example 2027-01-08 to 2027-01-10 stored, 2027-01-09 to 2027-01-12 asked).
5. A request that starts the day after a stored request of the same person ends, or ends the day before one starts, is accepted.
6. `POST /api/requests` answers 400 with `{"error": "<message>"}` for an overlapping request.
7. `POST /requests` answers 400 with the form page showing the message and keeping the typed dates for an overlapping request.
8. A request is accepted when every stored request of the same person that it overlaps has status `declined`.
9. A request is refused when it overlaps a stored request of the same person with any status other than `declined` (tested with `pending` and one other value), also when it overlaps a declined one too; the message then names the one that is not declined.

## Risks and rollback

- Clients that could add overlapping requests now get 400. That is the wanted change.
- The rule matches the exact value `declined`. If issue 10 stores another spelling, declined requests would still block; check the value when the two changes meet.
- A status added later, such as cancelled, blocks until someone decides it should not.
- If a later change lets a declined request become active again, it must check for overlaps at that point; this change checks only when a request is added.
- The check is not protected against a second process writing to the same database file at the same moment. The app runs as one process.
- No schema or data change. Rollback is reverting the pull request.

## Assumptions

- Issue 10 stores the status as the text `declined`, as the revision request names it.
- "Shares a day" means any calendar day, including weekends.
- One server process writes to the database.

## Open questions

None
