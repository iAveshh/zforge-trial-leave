# End to end checks, issue-22

Run against http://127.0.0.1:3000 with `review http` and `review screenshot`.

1. Pass. Cancel button only on own pending requests (as Ben, as Farid, and without a cookie). `review-e2e-1.png`
2. Pass. POST /requests/2/cancel returned 303 to /; the request stayed listed as cancelled. `review-e2e-1.png`
3. Pass. JSON cancel returned 200 with status cancelled; GET showed the same.
4. Pass. 403 on both routes for the manager; request unchanged.
5. Pass. 409 on both routes for approved, declined and cancelled requests.
6. Pass. 404 on both routes for id 999.
7. Pass. 415 for text/plain; 400 for a string actorId, {} and []; request unchanged.
8. Pass. Both decision routes returned 409 for a cancelled request.
9. Pass. The days of a cancelled request were accepted again (201); a second request then got 400.
10. Pass. No names on days with only cancelled requests. `review-e2e-2.png`
11. Pass. README.md and docs/api.md read; they match the app.
