# Review (issue-32)

Diff reviewed: `origin/main...HEAD`, `src/` and `test/`, after the merge of `main` into the branch. The merge brought no change to `src/` or `test/` since the last verify pass.

## Tests
`npm test` run in this verify pass: 114 of 114 tests passed. `npm run build` passed.

## Spec compliance
- AC1: met. `views.ts` adds the word "you" after the name on each row of the chosen person.
- AC2: met in code. `tr.mine` has a light blue background. The test checks the style rule, not a rendered page.
- AC3: met. Rows are matched by person id, including the same-name case.
- AC4: met. No cookie, no marked row.
- AC5: met. An unknown or malformed cookie marks no row.
- AC6: met. The row order is unchanged.

## Code review
- `/code-review low`: no findings.
- Cleanup pass (reuse, simplification, efficiency, altitude), done by hand because the diff is small: nothing to change.

## Findings
- Fixed earlier: `GET /` read the people list more than once per request (AI review finding f-1). It now reads it once. Covered by the test "reads the people once for the list page".

No open findings.

## Not verified
The marked page was not viewed in a browser. The AI review record (round 2) shows 6 of 6 end to end checks passed; they were not repeated in this pass.
