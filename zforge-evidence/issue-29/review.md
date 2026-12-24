# Review: issue-29

Diff reviewed: `origin/main...HEAD` after `main` was merged into the branch (`src/web/app.ts`, `test/app.test.ts`, `README.md`, `docs/api.md`).
Method: manual read of the diff against the spec and plan, including a check for simplification. `/code-review low` had returned no findings on the code in the earlier verify run; the code has not changed since.

## Spec compliance

- AC1 to AC4: met by the one branch in the `default` case of `handle`, with tests in `test/app.test.ts`.
- AC5: no existing route or test changed; 119 of 119 tests and the build pass.

## Findings

1. Fixed: `docs/api.md` (from `main`) still said every 404 is plain text `Not found`, which this change makes wrong under `/api/`. The error table now says JSON under `/api/` and plain text elsewhere. Committed and pushed; `npm test` and `npm run build` pass.

No open findings.

## Decisions

- Wrong method on a known API path: the approver answered on the pull request to keep the JSON 404 for now, and that issue 47 changes a wrong method to 405. The code already does this.

## Notes (not defects)

- The 413 and 500 answers on API routes stay plain text; the spec lists this as a non-goal.
