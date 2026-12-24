# End to end: issue-13

1. Footer on the three pages: pass. `GET /` (200), `GET /requests/new` (200) and `POST /requests` with the end date before the start date (400) each ended with `<footer>Version 0.1.0</footer>` before `</body>`. Screenshots: `review-e2e-1.png` (list), `review-e2e-2.png` (form).
2. Health check: pass. `GET /health` answered 200 with `{"ok":true,"version":"0.1.0"}`.
3. Copied build: not exercised end to end. The review tools reach only the app zforge started (`GET /health` and the pages there show the version). Checked from `src/version.ts` and the passing "copied app" tests in `test-output.txt`.
4. Copy without a version string: not exercised end to end, for the same reason. Checked from `src/version.ts` and the passing "copied app" tests.
