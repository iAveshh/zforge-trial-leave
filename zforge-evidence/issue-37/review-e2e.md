# End to end checks, issue-37, round 2

The change adds tests only, so the live checks confirm the app's behaviour and the trusted test results confirm the tests. The live app was not loaded with 5,000 requests.

1. Same statement count at 0, 1, 5,000: pass. Live GET / returned 200 with 0 and with 1 request; counts are asserted by test/start-page.test.ts (passed).
2. One statement reads leave_requests: pass. GET / listed the request once; asserted by the same test (passed).
3. 5,000 day counts and rows: pass. Live GET /?sort=start with 1 request returned one row; 5,000 asserted by the test (passed).
4. Every execution is counted: pass. Not visible from the app; test/count-statements.test.ts (passed).
5. countLeaveDays unchanged: pass. POST /api/requests (201, days 2) and GET /api/requests (200, days 2); no src file in the diff.
6. Existing tests unchanged, test and build succeed: pass. test-result.json exit 0; the running app served the pages.

Screenshot: review-e2e-1.png (start page with one request).
