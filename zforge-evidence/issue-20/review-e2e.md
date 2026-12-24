# End to end, issue-20, round 2

Requests were sent to the running app; lines were read from `zforge-work/e2e/app.log`.

1. Pass. Each of the 10 non-health requests has one line with time, method, path, status and ms (`app.log`).
2. Pass. The lines appear in the running server's output (`app.log`).
3. Pass. `GET /api/requests?personId=2` was logged as `GET /api/requests 200`.
4. Pass for 303, 400 and 404. 413 and 500 were not exercised here; the test "logs the status that was sent" covers them.
5. Pass. `GET /health` and `GET /health?from=monitor` left no line; `POST /health` was logged.
6. Pass. The marker was sent in form, JSON, query and cookies; no line contains it.
7. Not exercised: the review tools cannot abort a request. Judged from the test in the trusted run.

Screenshot of `/`: `review-e2e-1.png` (page renders).
