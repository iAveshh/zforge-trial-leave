# End to end, issue-27

The app was running at http://127.0.0.1:3000 and had applied migrations 001 to 004.

- AC1: pass. `GET /api/people` 200: ids 1 to 3 Maple, ids 4 to 6 Cedar.
- AC2: not exercised over HTTP (needs a 001-only database). Covered by `test/migrate.test.ts` in the trusted test run.
- AC3: not exercised over HTTP (no route writes people). Covered by `test/store.test.ts` in the trusted test run.
- AC4: pass. `GET /api/people` 200 with `id`, `name`, `role`, `team`.
- AC5: pass. Two `POST /api/requests` (201), then `GET /?sort=name` and `GET /?personId=4` (200) and a screenshot of `/`: `review-e2e-1.png`.
- AC6: not exercised over HTTP (no route sets a team). Covered by `test/app.test.ts` in the trusted test run.

Not checked: the 375 px layout (the screenshot is at desktop width).

Note: `zforge-work/changed-files.txt` and `zforge-work/review/diff.patch` were both empty, so the review read the current code for the team change directly.
