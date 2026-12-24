# End to end checks (issue-37)

The change adds tests only, so the running app shows unchanged behaviour. Statement and call counts cannot be observed over HTTP; they rest on zforge's test run (test-output.txt).

1. Pass. `GET /` answered 200 with no requests and with one (review-e2e-1.png). The equal-count test passed.
2. Pass. `GET /` answered 200. The test asserting one `leave_requests` statement passed.
3. Pass. After one `POST /api/requests`, `GET /` showed one row (review-e2e-1.png). The 5,000-row test passed.
4. Pass. Test-only behaviour: `test/count-statements.test.ts` passed. `GET /health` answered 200.
5. Pass. `POST /api/requests` for 2027-01-04 to 2027-01-05 answered 201 with `days` 2; `GET /api/requests` returned the same. `src/leave/days.ts` is not in the diff.
6. Pass. 127 tests and the build passed (test-output.txt); only new files in the diff.
