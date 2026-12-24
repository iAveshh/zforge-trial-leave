# End to end, issue-3 (ai-review)

App at http://127.0.0.1:3000. Test requests were added with `POST /api/requests`.

| AC | Result | What was exercised |
|---|---|---|
| 1 | pass | `GET /calendar`: 200, "December 2026" |
| 2 | pass | `GET /calendar?month=2027-01`: 200, 31 days in order |
| 3 | pass | covered weekdays only, both ends (review-e2e-1.png) |
| 4 | pass | requests crossing both ends of January 2027 |
| 5 | pass | overlapping requests on 11 Jan: once each, alphabetical |
| 6 | pass | weekends shaded, no names (review-e2e-1.png) |
| 7 | pass | previous and next links across the year end |
| 8 | pass | six refused values, each 400 with the message |
| 9 | pass | header link on `/`, `/requests/new`, failed `POST /requests`, calendar and 400 page |
| 10 | pass | wide grid in review-e2e-1.png; the 375px layout was judged from CSS and tests, not viewed |
| 11 | pass | judged from code and test: an HTML name cannot be added through the app |
| 12 | pass | `0000-01` and `9999-12` |
| 13 | pass | judged from code and test: two parameters cannot be sent |
| 14 | pass | 400 page links to 2026-12, no echo (review-e2e-2.png) |
