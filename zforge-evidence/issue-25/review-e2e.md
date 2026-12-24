# End to end checks (issue-25)

Requests sent: `GET /api/people` (200), `PATCH /api/people` (404), screenshot of `/` (`review-e2e-1.png`). App log: `app.log`.

- AC1: pass. New database, migrations 001 and 002 applied (app.log); all six people have 25.
- AC2: pass. Checked by the migration test in the trusted run; the running app starts from a new database.
- AC3: pass. `GET /api/people` answered 200 with numeric `allowanceDays` 25 for each person.
- AC4: pass. Checked by the store test in the trusted run; no route writes allowances (`PATCH /api/people` is 404).
- AC5: pass. Checked by the store test in the trusted run.
- AC6: pass. Checked by the store test in the trusted run.

The home page shows no allowance (`review-e2e-1.png`), as the spec's non-goals require.
