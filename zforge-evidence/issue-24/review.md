# Review of issue-24

Base: origin/main. Verified again after main was merged into the branch. Changed product files: README.md, src/web/app.ts, src/web/html.ts, src/web/views.ts, test/app.test.ts.

## Method

The diff against origin/main was read against the nine acceptance criteria. `/code-review low` was run and returned no findings. `/simplify` was not run; reuse and dead code were checked by reading the diff.

## Test output

After the merge, `npm test`: 123 of 123 tests passed, and `npm run build` succeeded. Both were run in this verify run.

## Spec compliance

Criteria 1 to 9 are each met in the code and have a test in the `person page` block of test/app.test.ts.

## Correctness and quality

- Non-id segments become NaN, which matches no row: 404 page (tested for abc, 0, 01, 1.5).
- Newest-first is a reversed copy of the store's `start_date, id` order; the list and API order are unchanged.
- The merge from main changed no file under src or test; the README diff against main is still the one added route row.
- No unrelated changes and no dead code found.

## Findings

No defect found, so no code was changed.

Notes, not fixed (open, non-blocking):

- The long-name wrap test only checks the CSS string. The 375 pixel layout was not checked in a browser by this review.
- The person route calls `listPeople` twice (once through `currentPersonId`), the same pattern the other pages use.
