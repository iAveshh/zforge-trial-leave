# End to end, issue-22

The app at http://127.0.0.1:3000, started with an empty database. Requests sent with `review http`, one screenshot.

1. Pass: Cancel appears only on the acting person's pending requests (GET / as 2, as 6, without cookie; review-e2e-1.png).
2. Pass: POST /requests/2/cancel returned 303 to /; request 2 is listed as cancelled (review-e2e-1.png).
3. Pass: JSON cancel by the owner returned 200, GET showed cancelled.
4. Pass: a manager on another person's request got 403 on both routes; it stayed pending.
5. Pass: approved, declined and cancelled requests got 409 on both routes.
6. Pass: id 999 got 404 on both routes.
7. Pass: text/plain got 415; string actorId, array and truncated JSON got 400; the request stayed pending.
8. Pass: both decision routes returned 409 for a cancelled request.
9. Pass: the days of a cancelled request were accepted again (201), then refused while the new request holds them (400).
10. Pass: the January 2027 calendar left out the cancelled days and still showed declined ones.
11. Pass: README.md and docs/api.md read; they match the behaviour seen. GET /export.csv showed `cancelled`.
