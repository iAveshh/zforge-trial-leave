# End to end: issue-27, round 2

- AC1: pass. GET /api/people returned 200 with ids 1-3 in Maple and 4-6 in Cedar.
- AC2: not exercisable over HTTP (needs a 001-only database). Checked by test/migrate.test.ts in the trusted test run.
- AC3: not exercisable over HTTP (no route adds a person). Checked by test/store.test.ts in the trusted test run.
- AC4: pass. GET /api/people returned id, name, role and team for all six people.
- AC5: pass. Two POST /api/requests (201), then GET / showed the Team column after Name with the right team per row. review-e2e-1.png.
- AC6: not exercisable over HTTP (no route sets a team). Checked by test/app.test.ts and the code.

The list page was not viewed at 375 px width: the screenshot is at desktop width.
