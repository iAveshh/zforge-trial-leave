# End to end checks (issue-2)

App at http://127.0.0.1:3000, app date 2026-12-24.

1. Fixed list: pass. GET /requests/new shows the four dates and names (review-e2e-2.png).
2. 2027-01-25 to 2027-01-29 counts 4: pass. POST /api/requests returned 201 with days:4.
3. Weekend holiday changes nothing: pass, from the test "is not changed by a holiday on a weekend" and days.ts. No listed holiday is on a weekend, so the app cannot show this. POST /api/requests 2027-01-08 to 2027-01-11 returned days:2.
4. Closed period refused: pass. 2027-01-01 to 2027-01-03 returned 400 "The period has no working day" on POST /requests and POST /api/requests; GET /api/requests then returned [].
5. Coming holidays: pass. Listed in date order on GET /requests/new and on the 400 form (review-e2e-2.png). Past dates and the empty case were checked by tests only, since the app's clock cannot be changed.
6. Same count everywhere: pass. POST and GET /api/requests gave 4; the list page shows 4 (review-e2e-1.png).

Not tried: a 375 pixel wide page (judged from the CSS and its test).
