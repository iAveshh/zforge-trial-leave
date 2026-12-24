# End to end checks, issue-37

The app can only show part of these criteria. Statement counts, day counts and the 5,000-row size come from zforge's own test run (test-output.txt); 5,000 requests were not loaded into the running app.

1. Pass (partly by request). `GET /` answered 200 with 0 requests; after one request was added the page rendered it (review-e2e-1.png). Equal counts rest on test/start-page.test.ts.
2. Pass (partly by request). `GET /` listed the one stored request (review-e2e-1.png). The single read of `leave_requests` rests on the same test.
3. Pass (partly by request). One stored request gave one row (review-e2e-1.png). 5,000 day counts and 50 rows rest on test/start-page.test.ts.
4. Not exercisable through the app: it concerns the test helper. Checked by test/count-statements.test.ts, which passed. Not counted below.
5. Pass. `POST /api/requests` (2027-01-04 to 2027-01-05, holiday) returned 201 with `days` 2.
6. Not exercisable through the app: it concerns the tests and build. `GET /health` answered 200 on the built app; test-result.json shows exit 0. Not counted below.
