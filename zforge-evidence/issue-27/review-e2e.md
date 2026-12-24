# End to end, issue-27

- AC1: pass. The app applied 001 and 002 on start (zforge-work/e2e/app.log). GET /api/people: 200, ids 1-3 Maple, 4-6 Cedar.
- AC2: not exercised end to end (no HTTP way to upgrade a database). Checked from test/migrate.test.ts and the trusted test results.
- AC3: not exercised end to end (no HTTP way to add a person). Checked from test/store.test.ts, the migration and the trusted test results.
- AC4: pass. GET /api/people: 200, each of the six has id, name, role and team.
- AC5: pass. Two POST /api/requests: 201 each. GET /: Team column after Name, Maple and Cedar on the matching rows (review-e2e-1.png).
- AC6: not exercised end to end (no HTTP way to set a team). Checked from the code, test/app.test.ts and the trusted test results.

The 375 px width was not viewed; judged from the CSS.
