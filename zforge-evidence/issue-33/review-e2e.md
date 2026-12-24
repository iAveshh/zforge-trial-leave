# End to end, issue-33

Run against the app at http://127.0.0.1:3000. It started empty. Requests were added with `POST /api/requests`, up to 101.

| AC | Result | Evidence |
|---|---|---|
| 1 | pass | `GET /` at 51 requests: 50 rows in start-date order; the latest-dated one (id 1) was on page 2. `review-e2e-3.png` |
| 2 | pass | 101 requests over three pages: 50, 50 and 1, split as expected by date. `review-e2e-3.png`, `review-e2e-2.png`, `review-e2e-4.png` |
| 3 | pass | "Next page" on pages 1 and 2, none on page 3. Same screenshots |
| 4 | pass | "Previous page" on pages 2 and 3, none on page 1. Same screenshots; `review-e2e-1.png` (page 2 of 2) |
| 5 | pass | `?page=0`, `-1`, `abc`, `1.5` and empty each answered 400 as plain text |
| 6 | pass | Empty database `?page=2`: 200, link to page 1. 51 requests, 32-digit page: 200, link to page 2 |
| 7 | pass | `GET /api/requests` returned all 51 rows; `?personId=1` returned that person's 51 rows |

Not tried here: a query with two parameters and a 375 pixel wide page (the review tools cannot). The first is covered by the test "takes the first page value and ignores other parameters". For the width, the paging `nav` holds two short links in the existing flex style.
