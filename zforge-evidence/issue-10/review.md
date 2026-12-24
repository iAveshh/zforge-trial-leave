# Review of issue-10

Method: /code-review (low), which returned no findings, and a reading of the diff (src, test, README, docs) against the spec and plan. This run covers the branch after the merge of main, up to commit d05c0a5.

Test evidence: `npm test` 162 passed and `npm run build` succeeded in this stage. No file under src or test changed after that.

## Spec compliance

- AC1-AC4, AC16: `requestListPage` and `decisionForm`, tested in "decision buttons".
- AC5, AC10, AC12, AC15: page route `answerByPage`, tested in "page decisions".
- AC6-AC9, AC11, AC13, AC14: `answerByApi` and `LeaveStore.answerRequest`, tested in "API decisions", "LeaveStore.answerRequest" and the 413 tests.
- AC17: the CSS rule is present and tested. The layout at 375 pixels was not viewed in a browser in this stage.
- AC18: README lists both routes and says that managers answer requests.

## Findings

Fixed in this stage:

- The merge of main brought in docs/api.md, which the README names as the description of the JSON routes. It did not have `POST /api/requests/<id>/decision`, and its error table and `status` field no longer matched the app with this change. Added the route with its fields, errors in check order and an example, and corrected the table and field (d05c0a5). Messages and order were compared with the code by reading it; the example was not run. The README change and this file are documentation only.

Resolved earlier:

- AI review f-1 (the decision API answered 413 as plain text): fixed in 639e082.
- AI review d-1 (the only manager's own requests stay pending): a person chose to accept this for now.

Open, not blocking:

- Two identical requests (same person, same dates) get buttons with the same accessible names. AC16 asks for requester and dates, which is met.
- One test line in test/app.test.ts (413 cases) is long. Cosmetic.
- `POST /api/requests` still answers 413 as plain text, as before this change.
