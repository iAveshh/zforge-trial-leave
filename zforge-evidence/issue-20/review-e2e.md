# End to end, issue-20

Evidence: requests sent with `review http`, lines read from `zforge-work/e2e/app.log`, screenshot `review-e2e-1.png`.

1. Pass. Each non-health request wrote one line with time, method, path, status and ms.
2. Pass. The lines are on the running server's standard output (app.log).
3. Pass. `GET /api/requests?personId=2` logged as `/api/requests`.
4. Pass for 303, 400, 404 and 413. 500 cannot be triggered against the running app; covered by the trusted tests.
5. Pass. `GET /health` and `GET /health?from=monitor` wrote no line; `POST /health` did.
6. Pass. No line holds the marker sent in form, JSON, query and cookies.
7. Not exercised end to end (the tools cannot abort a request); checked by the passing test and the code.

Page check: `/requests/new` renders (review-e2e-1.png).
