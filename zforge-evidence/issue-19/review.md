# Review (issue-19)

Scope: diff of origin/main...HEAD (src/db/store.ts, README.md, two test files).

## Method

- /code-review at low level on origin/main...HEAD: no findings.
- /simplify, done by one reviewer without its subagents (small diff): nothing to change.
- Manual check of the diff against spec.md.

## Spec compliance

- AC1 to AC9 are implemented and each has a test. The workflow's run: 122 tests passed, build passed.
- The overlap condition (stored start <= new end, stored end >= new start) includes both ends and ignores only the status `declined`.
- The check is in LeaveStore.addRequest, which both POST routes use. There is no await between the query and the insert.
- The README states the rule.

## Findings

No open findings and no code changes.

## Notes for the approver

- The status value `declined` comes from issue 10, which is not on this branch. If it is stored with another spelling, declined requests would still block.
- The check does not guard against a second process writing to the same database file (stated in the spec).
