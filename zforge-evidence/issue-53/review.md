# Review (issue-53)

Reviewed: `origin/main...HEAD` for README.md, docs/api.md, src/leave/rules.ts, test/app.test.ts and test/rules.test.ts.

## Spec compliance

- AC1 met: `accepts 90 calendar days` (test/rules.test.ts).
- AC2 met: `refuses 91 days in the form and stores nothing` and `refuses 91 days and stores nothing` (test/app.test.ts). Both entry points reach `checkRequest` through `store.addRequest`.
- AC3 met: the API test checks status 400 and the exact message; the form test checks status 400 and that the page contains it.
- AC4 met: `still shows everywhere` (test/app.test.ts). The length check runs only when a request is added.
- AC5 met: README.md and docs/api.md say 90. `366` remains only in docs/first-version-plan.md, a record of an earlier plan, as the spec says.

## Findings

- `/code-review` (low): no findings.
- `/simplify`, reuse, efficiency and altitude reviewers: no findings.
- `/simplify`, simplification reviewer: the `over 90 calendar days` row in the refusal table of test/rules.test.ts repeated the input of `refuses 91 calendar days and names the limit`, which is stricter. Resolved: row removed in commit f4f7205. `npm test` (536 passed) and `npm run build` passed before the commit; the commit is pushed. This differs from plan task 2, step 1, which kept the row; no criterion depends on it.

Open findings: none.
