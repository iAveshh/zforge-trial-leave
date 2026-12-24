# Review: issue-12

Reviewed `origin/main...HEAD`: `src/web/views.ts`, `src/web/html.ts`, `test/app.test.ts`.

Verified again after `main` was merged into the branch (52d312d). The diff of the three files was read again against the new base.

## Test and build
The workflow recorded `npm test && npm run build` with exit 0 before the merge. In this run, on the merged branch, `npm test` passed 106 of 106 and `npm run build` passed.

## Spec compliance
- AC1 (column `Asked on`): met, last header cell, asserted by a test.
- AC2 (UTC creation date, no time): met. The cell is the first ten characters of `createdAt`, which the schema default stores as `YYYY-MM-DDTHH:MM:SSZ`. Asserted with a creation date that differs from the leave dates.
- AC3 (fits 375 px, nothing clipped, hidden or truncated): the narrow-screen CSS is present and no overflow or truncation rule exists. The layout itself was not measured.
- AC4 (dates on one line, seeded names not broken mid-word at 375 px): dates use the `date` class (`white-space: nowrap`) and the first column has a 4.5em minimum. Not measured.

## Code review
`/code-review low` in the earlier verify run returned no findings; the code is unchanged since. The AI reviewer's round 1 recorded no findings.

## Simplify
Done by hand on the diff. No change needed: the cell reuses `escapeHtml` and the existing `date` class. No code changed.

## Open findings
None in the code. For the person reviewing: look at the list page at 375 px (AC3, AC4), since the tests check only markup and CSS rules and the end-to-end screenshot is at desktop width.
