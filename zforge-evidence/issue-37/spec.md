# Reduce repeated work when building pages and request lists (issue-37, #37)

## Problem

The ticket says the app "feels slow sometimes" and asks for it to be faster. It names no page, action, data size or target time, and nothing was measured for this spec, so the cause of what the requester sees is not known.

Reading the code shows two pieces of avoidable work:

- `countLeaveDays` (`src/leave/days.ts`) walks a period one day at a time and parses the end date again on every step. It runs once for every request returned by `GET /` and `GET /api/requests`, and a request can cover up to 366 days. The cost grows with the number of requests times their length.
- `GET /`, `GET /requests/new` and a rejected `POST /requests` (`src/web/app.ts`) read the list of people from the database twice for one response.

## Goals

- Counting the working days of a period takes the same number of steps whatever its length.
- Each page response reads the list of people once.
- Every page, API response and validation message stays the same.

## Non-goals

- Promising a target response time, or claiming the reported slowness is fixed.
- Paging, filtering or limiting the request list.
- Database indexes or any other migration.
- Caching, compression, reuse of prepared statements, or changes to startup, hosting or deployment.
- New dependencies.

## Design

**Day count.** `countLeaveDays(start, end)` keeps its signature and meaning (Monday to Friday, both ends included, UTC). It parses each date once, takes the number of calendar days, counts five working days for each whole week, and checks only the remaining zero to six days one by one. It still returns 0 when the end is before the start or a date cannot be parsed.

**People list.** In `src/web/app.ts` the handler reads the people once and passes that list both to the current-person lookup and to the page. The lookup keeps its rule: the person named by the `act_as` cookie, or else the first one.

No schema, API, page markup or configuration changes, so the README and `docs/api.md` stay as they are.

## Alternatives

- **Ask for details and build nothing yet.** Gives a better target, but the two items above are worth fixing either way. The questions are listed below, and the requester can redirect this spec with `/zforge revise`.
- **Measure first, then decide.** Preferable when the slow spot is unknown, but the ticket gives no scenario to reproduce.
- **Page the request list.** Likely the larger gain once there are many requests, since the whole table is read and rendered each time. It changes what users see, so it needs its own decision.
- **Add an index on `leave_requests`.** Needs a migration, and the unfiltered list reads every row anyway.
- **Store the day count in the database.** Needs a migration and duplicates a value that is cheap to compute.

## Acceptance criteria

1. For every start weekday and every period length from 1 to 400 calendar days, including periods that cross a month end, a year end and 29 February, `countLeaveDays` returns the same number as a day-by-day count of Monday to Friday.
2. `countLeaveDays` returns 0 when the end date is before the start date, and for a period made only of a Saturday and Sunday.
3. For a 366-day period, `countLeaveDays` calls `Date.parse` no more than twice and `Date.prototype.getUTCDay` no more than 7 times. This stands in for "the same number of steps whatever the length".
4. `GET /`, `GET /requests/new` and a rejected `POST /requests` each read the list of people exactly once.
5. The current person is still the one named by the `act_as` cookie, and the first person when the cookie is missing or names nobody.
6. The existing tests pass without being changed, and `npm test` and `npm run build` succeed.

None of these criteria shows that the app is faster to a user. The ticket's own criterion, "The app is faster", has no scenario or number to test against, and these criteria only show that less work is done.

## Risks and rollback

- The main risk is a wrong day count at a week, month, year or leap-day boundary. Criterion 1 compares the new count with a day-by-day count to cover it.
- This change may make no difference anyone can perceive. Reading six people once instead of twice saves next to nothing, and the new day count matters only with many long requests. The unpaged request list is a more likely source of growing cost and is not changed here. The complaint may also come from something outside the code.
- No data or schema changes. Rollback is reverting the pull request.

## Assumptions

- "Faster" means the server's response time for the pages and the request list.
- A small, behaviour-preserving improvement is an acceptable answer to this ticket.
- The tier stays medium: the change touches `src/` only.

## Open questions

- Which page or action feels slow, and how often?
- Is the slowness on first load after a start, or during normal use?
- Roughly how many leave requests are in the database when it happens?
- Where is the app running, and over what kind of network?
- What response time would count as fast enough?
