# End to end: issue-18

App at http://127.0.0.1:3000, server date 2026-12-24, so the latest allowed start is 2028-12-23.

1. PASS: POST /api/requests start 2028-12-24 gave 400 naming 730 days and 2028-12-23.
2. PASS: POST /api/requests 2028-12-23 to 2028-12-26 gave 201. (2028-12-23 alone is a Saturday and was refused for having no working day, not by the limit.)
3. PASS: the 400 body held the message in `error`; GET /api/requests was [].
4. PASS: urlencoded POST /requests gave 400 with the message and both typed dates; GET /api/requests was [].
5. Not exercised end to end (the app's clock cannot be set); checked from code and the passing rules tests.
6. PASS: start 2207-01-04, end 2027-01-08 gave 400 with the limit message.
7. Not an app behaviour; checked by reading the tests.
8. Not an app behaviour; checked in README.md.
9. Not exercised end to end (the app's clock cannot be set); checked from code and the passing store test.

Page check: GET /requests/new renders the form (review-e2e-1.png).
