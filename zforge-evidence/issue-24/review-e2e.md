# End to end checks, issue-24

Data added through the API: four requests for person 2 (one half day, one declined, two with start date 2027-02-01) and one for person 3.

1. PASS. `GET /people/2` and `GET /people/6` answered 200 with name and role.
2. PASS. Person 2's page listed only that person's four requests with dates, days and status (review-e2e-1.png).
3. PASS. Newest start date first; the one added last came first for 2027-02-01 (review-e2e-1.png).
4. PASS. A person with no requests answered 200 with `No leave requests yet.`
5. PASS. Names in the table on `GET /` are links to `/people/<id>` (review-e2e-2.png).
6. PASS. `/people/99`, `abc`, `0`, `01`, `1.5` answered an HTML 404 with a link to `/`.
7. PASS. Not tried live (no route adds a person). Checked in the code and by the passing tests.
8. PASS. `GET /` and `GET /api/requests` listed oldest first.
9. PASS. The five other paths and methods answered the plain-text 404.

The layout at 375 pixels was not tried (the tools cannot); judged from the CSS and its test.
