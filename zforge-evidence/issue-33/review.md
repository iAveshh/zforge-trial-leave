# Review of issue-33

Reviewed `origin/main...HEAD` with `/code-review` and `/simplify` (four cleanup passes).

## Spec compliance and correctness

All seven acceptance criteria are implemented and have tests. No crash, off-by-one or query-handling error was found. After the fix below, `npm test` passed (126 tests) and `npm run build` passed.

## Fixed

- The page-after-the-last case built the table rows and body and then threw them away. The check now comes first; the output is unchanged (commit f8775dd).

## Open, for the reviewer to decide

- A new request may not be on page 1: saving redirects to `/`, which shows the 50 earliest by start date, so the person may think it was not saved and send it again. The code review rated this important. Not changed: the spec keeps the redirect and order, and lists this as an open question.
- As history grows, page 1 shows the oldest leave and there is no link to the last page. A known risk in the spec.
- Switching person from page 2 or later returns to page 1. Minor; not changed, as the spec does not ask for it.

## Cleanup suggestions not applied

- Reuse the query-string parsing shared with `GET /api/requests`: would touch the API route for a one-line gain.
- Move `PAGE_SIZE` to `app.ts`: the spec places the constant with the view.
- Clamp the offset instead of skipping the query; merge the slice into `listRequests`; inline the `paging` variable: no clear gain.
- No index on `(start_date, id)`: each page still sorts the whole table, as the unpaged query did before. Adding one needs a migration, which is out of scope.
