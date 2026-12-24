# End to end, issue-52

Requests sent to the running app: GET /api/requests (200, empty), two POST /api/requests (201), GET /api/requests (200, start date 2027-02-01 before 2027-03-01), screenshot of / (same order).

The index and query plan cannot be seen through the app, so criteria 2 to 4 rest on zforge's own test run, not on app requests. My own `npm test` and `npm run build` calls were denied.

1. Pass. app.log shows `Applied migration 005_index_start_date.sql`; the app served reads and writes on that schema. Columns checked by test/migrate.test.ts.
2. Pass. test/store.test.ts plan test (test-output.txt). The app's unfiltered list is ordered by start date (review-e2e-1.png).
3. Pass. Upgrade test in test/migrate.test.ts (test-output.txt). The app started on a new database, so the upgrade was not exercised through it.
4. Pass. test-result.json exit 0; 535 tests passed and the build succeeded.
