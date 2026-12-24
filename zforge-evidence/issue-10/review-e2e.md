# End to end checks, issue-10

Requests 1-3 and 5 belong to Ben Okafor (person 2), request 4 to the manager (person 6).

| AC | Result | Evidence |
|---|---|---|
| 1 | pass | `GET /` as manager: both buttons on pending requests 1-3 |
| 2 | pass | `GET /` as employee: no buttons; `review-e2e-1.png` |
| 3 | pass | `GET /` as manager after answers: no form on answered requests |
| 4 | pass | `GET /` as manager: no form on request 4 |
| 5 | pass | page posts returned 303; `GET /api/requests` showed `approved` (2) and `declined` (5) |
| 6 | pass | API posts on 1 and 3 returned 200 with the updated request |
| 7 | pass | actor 1 and 99: 403, still pending |
| 8 | pass | unknown request: 404 |
| 9 | pass | second answer: 409 (API and page), first kept |
| 10 | pass | own request: 403 (API and page), still pending |
| 11 | pass | bad bodies: 400, still pending |
| 12 | pass | page post as employee: 403 |
| 13 | pass | `text/plain`: 415 |
| 14 | pass | id `abc`: 404; 413 not sent, covered by the trusted tests |
| 15 | pass | page refusals 400, 403, 404, 409 as plain text |
| 16 | pass | accessible names include requester and dates |
| 17 | not exercised | 375 px cannot be tried; judged from the CSS and its test |
| 18 | not exercised | documentation; judged from README.md |

`review-e2e-2.png` is the list after the answers.
