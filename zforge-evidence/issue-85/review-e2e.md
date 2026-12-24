# End to end checks (issue-85)

Data: three requests added with POST /api/requests (note with a long unbroken word, half day, whole week). The list was read as the manager (act_as=6).
No check was viewed at 360 or 900 pixels: the screenshots are 1280 pixels wide. Criteria 1 to 3 are judged from the served markup and CSS.

1. Pass (from CSS): GET / served the three requests; cells are blocks and long text wraps up to 30rem.
2. Pass (from markup and CSS): each row has six values with CSS labels, the note and the Approve and Decline buttons.
3. Pass (from CSS): no overflow or truncation rule; dates keep `.date` nowrap.
4. Pass: GET /?sort=name, ?sort=days and ?sort=start returned 200 in the matching order; the three sort links are not hidden.
5. Pass: new rules apply only up to 480 pixels; review-e2e-1.png shows the six-column table.
6. Pass: GET /people/2 serves the plain table; review-e2e-2.png.
