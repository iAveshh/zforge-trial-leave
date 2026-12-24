# End to end checks (issue-24)

Run against the app at http://127.0.0.1:3000, after adding three requests for person 2 and one for person 3 through `POST /api/requests`.

1. pass: `GET /people/2` and `/people/6` answer 200 with name and role (review-e2e-1.png).
2. pass: `GET /people/2` lists only person 2's three requests with dates, days and status.
3. pass: newest start date first; of the two starting 2027-02-01, the one added last is first (review-e2e-1.png).
4. pass: `GET /people/6` says `No leave requests yet.`
5. pass: each name on `GET /` links to `/people/<id>`.
6. pass: `/people/99`, `abc`, `0`, `01`, `1.5` answer the HTML 404 with a link to `/` (review-e2e-2.png).
7. pass: judged from the escaping code and the passing tests; a person with HTML in the name cannot be added through the app.
8. pass: `GET /` and `GET /api/requests` are still oldest first.
9. pass: `GET /people`, `/people/`, `/people/1/`, `/people/1/x` and `POST /people/1` answer the plain-text 404.

Not exercised: the 375 pixel width, which the review tools cannot set; the CSS rule and its test were read.
