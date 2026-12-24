# Review of issue-30

Scope: the change's files, `src/web/views.ts` and `test/app.test.ts`, diffed against `origin/main`. This is a new verify run after main was merged into the branch.

## Method
- `npm test` (106 of 106 passed) and `npm run build` (passed) in this run.
- `/code-review low`: completed and returned "(none)", no findings.
- `/simplify`: not rerun in this run. The diff was checked by hand: one static string and two tests, with no reuse or simplification to make.
- Manual check of the diff against spec.md and plan.md.

## Spec compliance
- AC1: met. The empty state holds "No leave requests yet." and no table; test "says there are no requests and links to the new request form".
- AC2: met. The link to /requests/new is inside `<main>`; same test.
- AC3: met. With a request the table is shown, without the sentence or the link in `<main>`; test "shows the table and no empty-state text when there is a request".

## Findings
None. The code matches the plan, has no dead code and no unrelated changes.

## Open
None.
