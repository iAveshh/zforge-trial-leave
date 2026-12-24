# End to end checks (issue-37)

Requests sent: GET / (empty database, 200), POST /api/requests (201), GET /api/requests (200), screenshot of / (review-e2e-1.png).

1. Same statement count at 0, 1 and 5,000: pass. Live GET / answers 200 with 0 and 1 requests. Statement counts come from test/start-page.test.ts (test-output.txt); they cannot be seen over HTTP.
2. One statement reads leave_requests: pass, from the same test.
3. 5,000 day counts and 50 rows: pass, from the test. Live page shows one row for one request (review-e2e-1.png); 5,000 requests were not created live.
4. Every execution is counted: pass, from test/count-statements.test.ts.
5. Day count unchanged: pass. Only test files changed; a two-day period returns days 2.
6. Existing tests unchanged, test and build succeed: pass (test-result.json, exit 0).
