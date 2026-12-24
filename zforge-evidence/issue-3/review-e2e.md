# End to end checks, issue-3

Run against http://127.0.0.1:3000. Five leave requests were added with `POST /api/requests` (all 201).

| AC | Result | What was exercised | Evidence |
|---|---|---|---|
| 1 | pass | `GET /calendar`: 200, "December 2026" | response |
| 2 | pass | `GET /calendar?month=2027-01`: 200, 31 days in order | response, review-e2e-1.png |
| 3 | pass | Names on exactly the covered weekdays | response, review-e2e-1.png |
| 4 | pass | Requests crossing the month start and end | responses for 2026-12 and 2027-01 |
| 5 | pass | Two requests on 11 Jan: once, alphabetical | response, review-e2e-1.png |
| 6 | pass | Weekends shaded, no names | response, review-e2e-1.png |
| 7 | pass | Previous and next links across the year end | responses |
| 8 | pass | Six refused values each answer 400 with the message | responses |
| 9 | pass | Header link on list, form, form error, calendar and 400 page | responses |
| 10 | pass | Wide grid seen starting on Monday; the 375 px layout was judged from the CSS and its test, not viewed | review-e2e-1.png, html.ts |
| 11 | pass | Not reachable through the app; judged from code and test | views.ts, test-output.txt |
| 12 | pass | `0000-01` has no previous link, `9999-12` no next link | responses |
| 13 | pass | Two parameters cannot be sent; judged from code and test | app.ts, test-output.txt |
| 14 | pass | `month=zzqq`: link to current month, value not repeated | response |
