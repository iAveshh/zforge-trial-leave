# End to end checks (issue-13)

1. Footer on every page: pass. `GET /` (200), `GET /requests/new` (200) and `POST /requests` with the end before the start (400) each end with `<footer>Version 0.1.0</footer>`. Screenshots of the first two: `review-e2e-1.png`, `review-e2e-2.png`.
2. Health check: pass. `GET /health` answered 200 `{"ok":true,"version":"0.1.0"}`.
3. Copied build: not exercised end to end (the review tools cannot copy or start the app). Judged from `test/server.test.ts`, which passed in zforge's test run.
4. No version string: not exercised end to end, for the same reason. Judged from `test/server.test.ts`, which passed in zforge's test run.
