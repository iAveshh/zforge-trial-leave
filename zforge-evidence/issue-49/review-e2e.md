# End to end, issue-49

The app was exercised over HTTP and with one screenshot. The backup script cannot be run with the review tools, so criteria 1 to 6, 8 and 9 were not exercised end to end. They rest on the code, the README and zforge's trusted test run (test-output.txt).

- AC1 to AC6, AC9: not exercised against the app (command line script). See the trusted tests in findings.json.
- AC7: pass for the server smoke check only. `GET /health` 200, `GET /` 200, `POST /api/requests` 201, `GET /api/requests` 200 with the new row, screenshot `review-e2e-1.png`. No lock was held by another process here; the waiting itself rests on test/open.test.ts.
- AC8: not exercised against the app (README). Read in README.md:99-116.
