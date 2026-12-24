# Review: issue-4

Reviewed the diff of the files this change touches against spec.md. `/code-review` (low) returned no findings. `/simplify` was not run; the diff was read for duplication and dead code.

## Acceptance criteria

All ten are met by the code and covered by tests (see "How verified" in pr.md).

## Findings

1. Fixed (d043211): `GET /export.csv` sent its 200 headers before reading the requests, so a database error closed the connection with no response. The file text is now built first and the error answers 500. The new test failed with "other side closed" before the fix.

Open findings: none.

## Notes, no change made

- The project's CI type-checks test files, which the run's commands (`npm test`, `npm run build`) do not. Not verified here.
- Days counts the whole request when the period cuts it, and the separator is a comma. Both follow the spec and are its open questions.

After the fix: `npm test` 145 passed, `npm run build` exit 0.
