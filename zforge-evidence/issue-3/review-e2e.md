# End to end checks, issue-3

The app at http://127.0.0.1:3000 was seeded with five leave requests through `POST /api/requests`.

| AC | Result | Evidence |
|---|---|---|
| 1 | pass | `GET /calendar`: 200, "December 2026" (UTC date 24 December 2026) |
| 2 | pass | `GET /calendar?month=2027-01`: 200, 31 days in order; review-e2e-1.png |
| 3 | pass | covered weekdays only, both ends; review-e2e-1.png |
| 4 | pass | requests crossing into and out of January show on 1, 4 and 29 |
| 5 | pass | 11 January: Asha Verma, Carla Mendes, once each; review-e2e-1.png |
| 6 | pass | weekends shaded, no names; review-e2e-1.png |
| 7 | pass | previous and next links, including 2026-12 to 2027-01 and back |
| 8 | pass | six bad values each answered 400 with the expected message |
| 9 | pass | header link on `/`, `/requests/new`, the form error page, `/calendar` and the 400 page |
| 10 | pass | from the CSS and the test; the grid seen in review-e2e-1.png. A 375 pixel page could not be tried |
| 11 | pass | from the code and the passing test; an HTML name cannot be added through the app |
| 12 | pass | `0000-01` has no previous link, `9999-12` no next link |
| 13 | pass | from the code and the passing test; two query parameters cannot be sent |
| 14 | pass | 400 page links to the current month, value not repeated; review-e2e-2.png |
