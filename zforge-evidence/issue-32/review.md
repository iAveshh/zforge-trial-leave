# Review (issue-32)

Diff reviewed: `origin/main...HEAD`, `src/` and `test/`.

## Tests
`test-result.json`: `npm test && npm run build` exit 0. `test-output.txt`: 111 of 111 tests passed, build passed.

## Spec compliance
- AC1: met. `views.ts` adds the word "you" after the name on each row of the chosen person.
- AC2: met in code. `tr.mine` has a light blue background. The test checks the style rule, not a rendered page.
- AC3: met. Rows are matched by person id, including the same-name case.
- AC4: met. No cookie, no marked row.
- AC5: met. An unknown or malformed cookie marks no row.
- AC6: met. The row order is unchanged.

## Code review
- `/code-review low`: no findings.
- Cleanup pass (reuse, simplification, efficiency, altitude), done in this session rather than with the four agents `/simplify` asks for, because the diff is small.

## Findings
- Open, minor, not fixed: `GET /` in `src/web/app.ts` reads the people list three times per request (once directly, and once in each of the two helper calls). The cost is small for this list. Passing the list into the helpers would avoid it.

## Not verified
The page was not viewed in a browser.
