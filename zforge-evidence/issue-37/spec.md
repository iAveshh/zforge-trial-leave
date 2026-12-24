# Keep the start page's database work flat as requests grow (issue-37, #37)

## Problem

The requester reports that the start page (`GET /`) is slow with 5,000 leave requests, and asks that it build the list with one query, format each request once, and be covered by a test showing that the number of SQL statements does not grow with the number of requests.

Reading the code shows that the first two already hold:

- `LeaveStore.listRequests` (`src/db/store.ts`) reads all requests and their names with one joined query.
- Each row is turned into a request once (`toRequest`, which calls `countLeaveDays` once) and rendered into one table row once (`requestListPage` in `src/web/views.ts`).
- `GET /` runs three statements whatever the number of requests: the list once and the list of people twice (`src/web/app.ts`).

No test protects this. **Meeting the stated goal therefore adds a test and is not expected to make the page any faster.** Nothing was timed for this spec, so the cause of the slowness is not known.

## Goals

- `GET /` keeps building the request list with one query, however many requests there are.
- `GET /` keeps formatting each request once.
- A test fails if the number of SQL statements run for `GET /` starts to grow with the number of requests.

## Non-goals

- Changing `countLeaveDays`; the requester asked to leave it as it is.
- Making the start page measurably faster, or promising a response time.
- Paging, filtering or limiting the list.
- Reading the list of people once instead of twice, and any change to other pages or the API.
- Database indexes or other migrations, caching, hosting changes and new dependencies.

## Design

Add tests under `test/`. No file under `src/` changes unless a test shows that one of the goals does not hold.

- **Counting statements.** The test counts every execution of a statement on the database the app uses, including repeated executions of one prepared statement. Counting only `prepare` calls would miss a statement prepared once and run for every row. Executions through `exec` count too. The counter is in place before the store or the app prepares anything.
- **Data.** A temporary database with the real migrations. Requests are inserted directly, in one transaction, before counting starts. They have short periods and belong to more than one person.
- **Sizes.** The same check runs with 0, 1 and 5,000 requests, through a real HTTP call to `GET /`.
- **Formatting once.** The test counts calls to `countLeaveDays` and the table rows in the returned page. The function itself is not changed.

No schema, API, page markup or configuration changes, so the README and `docs/api.md` stay as they are.

## Alternatives

- **Page the list.** Likely to help most with 5,000 requests, because every row is read, computed and sent on each visit. It changes what users see and was not asked for.
- **Speed up the day count.** It walks each day of each request, so it may be a large share of the time when requests are long. The requester excluded it.
- **Also read the people once.** Takes `GET /` from three statements to two. The saving is fixed and very small, and it is outside the stated goal.
- **Add a timing test.** Timings differ between machines and would make the test unreliable.

## Acceptance criteria

1. A test shows that `GET /` runs the same number of SQL statements with 0, 1 and 5,000 requests.
2. The same test shows that exactly one of those statements reads `leave_requests`, at each of the three sizes.
3. With 5,000 requests, a test shows that `GET /` calls `countLeaveDays` exactly 5,000 times and returns a page with exactly 50 request rows, one page of the list (ticket 33).
4. The statement count includes every execution: running one prepared statement twice counts as two, whether through `run`, `get`, `all` or `iterate`, and a call to `exec` is counted.
5. `countLeaveDays` and `src/leave/days.ts` are unchanged.
6. The existing tests pass without being changed, and `npm test` and `npm run build` succeed.

## Risks and rollback

- **The reported slowness will probably remain.** This change guards against one way the page could get slower; it does not remove any current cost.
- A statement counter that misses a way of running statements would pass while the count grows. Criterion 4 covers repeated execution.
- A test with 5,000 rows adds some time to the test run.
- No data or schema changes. Rollback is reverting the pull request.

## Assumptions

- "One query" means one statement for the request list. Reading the people is separate and may stay as it is.
- "Formats each request once" means one day count and one table row per request.
- A change that only adds tests is acceptable, since the behaviour asked for already exists.
- The tier stays medium.

## Open questions

- The page already uses one query and formats each request once. Is a guard test enough, or should a further change tackle the slowness, such as paging the list?
- How slow is the page with 5,000 requests, and what time would be acceptable?
- How long are those requests usually? Long ones make the day count cost more.
