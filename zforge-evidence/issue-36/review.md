# Review of issue-36

Scope: `git diff f0fe8a6...0652bed` without `zforge-evidence/`: README.md, src/web/csv.ts, test/app.test.ts, test/csv.test.ts.

PR #106 was already merged into main (0652bed) when this verify run started, so `origin/main...HEAD` is empty. The range above compares the change with main as it was before the merge. This review is after the fact and did not gate the merge.

## How reviewed

- `/code-review` (low) on the range: reported no findings.
- Cleanup (reuse, simplification, efficiency, altitude): checked inline by the verifying agent. `/simplify` was not started, because the code change is two lines.
- Run here on the branch head, whose files equal the merge commit: `npm test` 838 of 838 passed, `npm run build` passed. `test-output.txt` recorded by the workflow shows 831 of 831.

## Spec compliance

- AC1 header row: met (src/web/csv.ts header string; both test files).
- AC2 exact type word: met (`request.type` written as stored; `writes the type %s after the days`).
- AC3 other columns unchanged and in order: met (full-row expectations).
- AC4 empty export is the header only: met (both header-only tests).
- AC5 README: met (names the Type column and its three values).

## Correctness and quality

- `type` goes through the same `field` quoting as the other plain columns.
- Search found no other producer of the CSV columns.
- No dead code and no unrelated changes.

## Findings

None open. The AI reviewer's decision d-1 (sick leave by name in the download) was answered by iAveshh: accepted as it is for this demo app; limit the download when there is a real sign-in.
