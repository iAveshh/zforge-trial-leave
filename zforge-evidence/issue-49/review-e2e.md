# End to end, issue-49

The review tools reach only the HTTP app; they cannot run `scripts/backup.mjs`.

## Running app

- GET /health: 200.
- GET /api/requests: 200, `[]`.
- POST /api/requests: 201, then GET /api/requests lists the row: pass.
- Screenshot of `/` shows the row: review-e2e-1.png.

## By criterion

- AC1 to AC6 and AC9: script behaviour, not exercised against the app. Checked from the code and zforge's test run (test-output.txt).
- AC7: an ordinary write through the running server passes. The wait on a lock was not exercised here; it is covered by test/open.test.ts.
- AC8: README text, read in README.md.
