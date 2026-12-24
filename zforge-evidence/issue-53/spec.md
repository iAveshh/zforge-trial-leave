# Lower the longest period of one request (issue-53, #53)

## Problem

One request may cover up to 366 calendar days. A request of a full year is always a mistake, and the current limit lets it through.

## Goals

- A new request covers at most 90 calendar days, counting both ends.
- The refusal message names the limit.
- Requests already stored with a longer period keep showing.

## Non-goals

- A limit per person, such as a yearly allowance or a total over several requests.
- Changing, shortening or declining stored requests.
- A limit on the period of the CSV export.

## Design

- In `src/leave/rules.ts`, `MAX_CALENDAR_DAYS` changes from 366 to 90. `checkRequest` already refuses a longer period with a message built from that constant, so the message becomes `A request can cover at most 90 calendar days`.
- The form and `POST /api/requests` both add requests through `checkRequest`, so both get the new limit. The order of the checks does not change.
- The limit counts calendar days, weekends and public holidays included.
- The check runs only when a request is added. Reading, listing and answering stored requests do not call it, so no migration and no data change is needed.
- `README.md` and `docs/api.md` state 366 and change to 90.
- Tests:
  - The boundary cases and their names in `test/rules.test.ts` move to 90 and 91 days.
  - The `listRequestsBetween` case in `test/store.test.ts` adds a request of 88 days, which is within the new limit and stays as it is.
  - The API and the form are each tested with 91 days: status 400, the exact message, nothing stored.
  - A test inserts a longer request directly into the database and checks every place named in acceptance criterion 4.
- `docs/first-version-plan.md` also says 366. It is a record of an earlier plan and stays as it is.

## Alternatives

- A database constraint on the period: refused, because it cannot be added without rejecting or rewriting the longer requests that are already stored.
- A setting for the limit: not asked for; the other limits are constants in the same file.

## Acceptance criteria

1. A request of 90 calendar days, counting both ends, is accepted (for example 2027-01-01 to 2027-03-31).
2. A request of 91 calendar days is refused (for example 2027-01-01 to 2027-04-01), through the form and through `POST /api/requests`, and nothing is stored.
3. The refusal is answered with status 400 and the message `A request can cover at most 90 calendar days`.
4. A stored request longer than 90 calendar days still shows in the list, on the person's page, on the calendar, in the CSV export and through `GET /api/requests` and `GET /api/requests/<id>`.
5. `README.md` and `docs/api.md` give 90 calendar days as the limit.

## Risks and rollback

- Someone with a real absence longer than 90 days, such as parental leave, must split it into several requests that share no calendar day. The ticket accepts the limit; it is named here so the approver sees it.
- API clients that send periods of 91 to 366 days now get 400.
- Rollback: revert the pull request. No data or schema changes.

## Assumptions

- "At most 90 calendar days" counts both the first and the last day, as the current limit does.
- A stored longer request that is still pending can be approved or declined as before.
- A stored longer request that is not declined still blocks new requests of that person on the days it covers, as before.

## Open questions

None
