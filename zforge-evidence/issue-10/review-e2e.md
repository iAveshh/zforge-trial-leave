# End to end checks, issue-10

Requests 1-3 (Ben Okafor) and 4 (Farid Haddad, manager) were created through `POST /api/requests`. All checks used `review http`, plus one screenshot.

| AC | Result | Evidence |
|---|---|---|
| 1 | pass | GET / as person 6: buttons on requests 1-3 |
| 2 | pass | GET / as person 1: no buttons; review-e2e-1.png |
| 3 | pass | GET / as person 6 after answers: no buttons on answered rows |
| 4 | pass | GET / as person 6: no buttons on request 4 |
| 5 | pass | Page posts returned 303; statuses shown by GET / and GET /api/requests |
| 6 | pass | API decline of request 2: 200 with the updated request |
| 7 | pass | actorId 1 and 99: 403, still pending |
| 8 | pass | Request 999: 404 |
| 9 | pass | Second answer: 409, first kept |
| 10 | pass | Own request: 403 on the page and API routes, still pending |
| 11 | pass | Array, wrong decision, text actorId: 400 |
| 12 | pass | Employee cookie with actorId=6 in the form: 403 |
| 13 | pass | text/plain: 415 |
| 14 | pass | Id `abc`: 404; large multipart body: 413 on both routes |
| 15 | pass | 400, 403, 404, 409 as plain text |
| 16 | pass | aria-label holds the requester and dates |
| 17 | pass | From CSS and the named test only; no 375 px view was possible |
| 18 | pass | README read (not an app check) |

The screenshot shows the employee view only: it cannot set the cookie, so the manager's buttons were checked in the HTML, not visually.
