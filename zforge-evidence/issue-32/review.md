# Review (issue-32)

Diff reviewed: `origin/main...HEAD`, `src/` and `test/`, including the fix commit "Read the people once for the list page (#32)".

## Tests
`npm test` run in this verify pass: 114 of 114 tests passed. `npm run build` passed. The recorded `test-output.txt` shows 111 tests because it predates the fix commit.

## Spec compliance
- AC1: met. `views.ts` adds the word "you" after the name on each row of the chosen person.
- AC2: met in code. `tr.mine` has a light blue background. The test checks the style rule, not a rendered page.
- AC3: met. Rows are matched by person id, including the same-name case.
- AC4: met. No cookie, no marked row.
- AC5: met. An unknown or malformed cookie marks no row.
- AC6: met. The row order is unchanged.

## Code review
- `/code-review low`: no findings.
- Cleanup pass (reuse, simplification, efficiency, altitude), done by hand in this session because the diff is small.

## Findings
- Fixed: `GET /` read the people list more than once per request (AI review finding f-1: four times when nobody is chosen). It now reads it once and passes it to both helpers. Covered by the test "reads the people once for the list page", with no cookie, a known person and an unknown one.

No open findings.

## Not verified
The marked page was not viewed in a browser. The earlier end to end checks in `review-e2e.md` ran before the fix commit and were not repeated here.
