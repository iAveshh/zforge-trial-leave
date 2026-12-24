# Review (issue-19)

Scope: diff of origin/main...HEAD (src/db/store.ts, README.md, docs/api.md, two test files), reviewed again after main was merged into the branch.

## Method

- Manual check of the diff against spec.md, and of docs/api.md against the new refusal.
- The merge brought in only zforge's own files (.zforge and the zforge workflow); no application code.
- npm test (122 passed) and npm run build passed after the merge and the docs fix.
- An earlier verify run of the same code ran /code-review (low) with no findings and a one-reviewer /simplify pass with nothing to change. They were not run again.

## Spec compliance

- AC1 to AC9 are implemented and each has a test.
- The overlap condition (stored start <= new end, stored end >= new start) includes both ends and ignores only the status `declined`.
- The check is in LeaveStore.addRequest, which both POST routes use. There is no await between the query and the insert.

## Findings

- Fixed (commit 87877dc): docs/api.md lists every error of POST /api/requests and lacked the new overlap refusal. One row was added.

No open findings.

## Notes for the approver

- The status value `declined` comes from issue 10, which is not on this branch. If it is stored with another spelling, declined requests would still block.
- The check does not guard against a second process writing to the same database file (stated in the spec).
