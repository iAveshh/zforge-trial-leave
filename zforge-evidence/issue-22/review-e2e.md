# End to end checks: issue-22

Run against the app at http://127.0.0.1:3000 with `review http` and `review screenshot`.

1. Pass: Cancel button only on the acting person's own pending requests (GET / as 2, 6 and without cookie; review-e2e-1.png, review-e2e-2.png).
2. Pass: page cancel returned 303 to `/`, request listed as cancelled (review-e2e-2.png).
3. Pass: JSON cancel returned 200; GET showed cancelled.
4. Pass: manager on another's request got 403 on both routes.
5. Pass: approved, declined and cancelled requests got 409 on both routes.
6. Pass: unknown id got 404 on both routes.
7. Pass: 415 for text/plain, 400 for bad bodies, request unchanged.
8. Pass: both decision routes got 409; status stayed cancelled.
9. Pass: new request for the cancelled days got 201.
10. Pass: cancelled days not shown on the calendar.
11. Pass: README.md and docs/api.md read and compared with the app's responses.

Not tried here: a 375 pixel wide page (the review tools cannot set the width).
