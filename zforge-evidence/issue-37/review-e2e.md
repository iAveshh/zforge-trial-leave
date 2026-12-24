# End to end checks (issue-37)

The change adds tests only. The live app shows that the start page works; statement and call counts cannot be seen over HTTP, so those rest on zforge's own test run (test-output.txt, test-result.json).

Requests sent: GET / with no requests (200, empty list); POST /api/requests (201, days 2); screenshot of / with one request (review-e2e-1.png, one row); GET /?page=2 (200, "There are no requests on this page.").

1. Same statement count at 0, 1 and 5,000: pass. Live GET / at 0 and 1 answered 200; counts checked by test/start-page.test.ts.
2. One statement reads leave_requests: pass, by test/start-page.test.ts.
3. 5,000 day counts and 50 rows: pass, by test/start-page.test.ts. Live page showed one row for one request (review-e2e-1.png); 50 rows were not tried live.
4. Every execution is counted: pass, by test/count-statements.test.ts.
5. Day count unchanged: pass. Not in the diff; live POST gave days 2.
6. Existing tests unchanged, test and build succeed: pass. Diff only adds files; exit code 0, 536 tests.
