# End to end, issue-49

The backup is a command-line script with no HTTP route, and the review tools cannot run it. The app was running and was checked for the server side. Criteria about the script were judged from the code and zforge's test run (`test-output.txt`, 550 passed), not end to end.

Requests sent:

- `GET /health`: 200.
- `GET /api/requests`: 200, `[]`.
- `GET /` screenshot: page renders (`review-e2e-1.png`).
- `POST /requests` (form): 303.
- `GET /api/requests`: 200, the new request is listed.

By criterion:

- AC1 to AC6: not exercised end to end (script only); covered by test/backup.test.ts.
- AC7: pass for an ordinary write on the running server (POST 303, row listed). Waiting on a lock cannot be tried over HTTP; covered by test/open.test.ts.
- AC8: not an app behaviour; README read.
- AC9: not exercised end to end (script only); covered by test/backup.test.ts.
