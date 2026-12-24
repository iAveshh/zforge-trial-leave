# Review of issue-10

Method: /code-review (low), which returned no findings, and a reading of the diff (src, test, README) against the spec and plan. This run covers commit 639e082, the fix made after the AI review.

Test evidence: `npm test` 162 passed and `npm run build` succeeded, run in this stage after the fix. The recorded test-output.txt read at the start of this stage predates the fix (161 tests); the workflow records it again after this run.

## Spec compliance

- AC1-AC4, AC16: `requestListPage` and `decisionForm`, tested in "decision buttons".
- AC5, AC10, AC12, AC15: page route `answerByPage`, tested in "page decisions".
- AC6-AC9, AC11, AC13, AC14: `answerByApi` and `LeaveStore.answerRequest`, tested in "API decisions", "LeaveStore.answerRequest" and the 413 tests.
- AC17: the CSS rule is present and tested. The layout at 375 pixels was not viewed in a browser.
- AC18: README lists both routes and says that managers answer requests.

## Findings

No new correctness findings. No code was changed in this stage.

Resolved since the last review:

- AI review f-1 (the decision API answered 413 as plain text): fixed in 639e082. The API decision route now answers `{"error": "..."}` with 413, tested by "answers 413 with a JSON error to a body over 16 KB".

Open, not blocking:

- AI review d-1, a decision for a person: the only manager's own requests stay pending. The spec assumes this is acceptable for now.
- Two identical requests (same person, same dates) get buttons with the same accessible names. AC16 asks for requester and dates, which is met.
- The extended 413 test line in test/app.test.ts is long. Cosmetic.
- `POST /api/requests` still answers 413 as plain text, as before this change.
