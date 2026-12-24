# End to end checks, issue-37

The change adds tests only. The running app was used to check that the start page behaves as the tests describe. The 5,000-request size and the statement counts cannot be observed through the app; they rest on zforge's trusted test run (`zforge-evidence/issue-37/test-output.txt`, `test-result.json`). `npm test` and `npm run build` were denied in this review run and were not re-run.

Requests sent: `GET /` (empty: 200, "No leave requests yet."), `POST /api/requests` (201, days 2), `GET /` (200, one body row), `GET /api/requests` (200, one entry), screenshot of `/` (`review-e2e-1.png`).

1. Same statement count at 0, 1 and 5,000: pass. `GET /` answered 200 with 0 and 1 requests; counts checked by test/start-page.test.ts (passed).
2. One statement reads `leave_requests`: pass. Same test.
3. 5,000 day counts and rows: pass. Test (passed); live page had one row for one request (`review-e2e-1.png`).
4. Every execution counted: pass. test/count-statements.test.ts (passed); not observable through the app.
5. `countLeaveDays` unchanged: pass. Not in the diff; live request for two weekdays returned days 2.
6. Existing tests unchanged, test and build succeed: pass. Diff adds only new files; trusted run exit 0.
