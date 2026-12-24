# Review of issue-24

Verified again after main was merged into the branch by hand (commit 4d3d6b9). PR 75 already appears merged into origin/main (merge commit 8382bac), with the same content as 4d3d6b9, so the change was read as `git diff 50966ea HEAD`, 50966ea being main before that merge.

## Method

The product and test diff was read against the nine acceptance criteria, together with the merged `app.ts`, `views.ts` and `html.ts`. `/code-review low 50966ea...HEAD` was run and returned no findings. `/simplify` was not run; reuse and dead code were checked by reading.

## Test output

`npm test`: 506 of 506 tests passed, and `npm run build` succeeded, both after the added test.

## Spec compliance

Criteria 1 to 9 are each met in the code and have a test in the `person page` block of test/app.test.ts.

## Correctness and quality

- The person page reuses `period()`, so a half-day request shows its date and part of the day. No test covers a half day on this page.
- The list link keeps the "you" marker and the person filter working.
- The list and API order are unchanged; the page reverses a copy of the store's `start_date, id` order.

## Findings

1. Fixed (commit f11d95f, pushed to the PR branch): after the merge, overlapping requests are refused and the test dates had been changed, so no test covered two requests with the same start date (criterion 3). A test was added with a declined request followed by a new one.

## Open, non-blocking

- Commit f11d95f was made after PR 75 was merged, so it is on the branch only and not on main.
- The 375 pixel layout was not checked in a browser; the test only checks the CSS string. The earlier end to end run (review-e2e.md) was made before the merge and was not repeated.
- The person page does not show a request's note or the person's team, both of which came from main; the spec asks for neither.
