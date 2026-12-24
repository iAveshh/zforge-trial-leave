# End to end, issue-16

Five requests were added through `POST /api/requests` (each 201).

1. Pass: `GET /?sort=name` lists by person name, equal names by start date. Letter case was not tried live (all seeded names are capitalised); `test/sort.test.ts` covers it.
2. Pass: `GET /?sort=start` lists by start date.
3. Pass: `GET /?sort=days` lists 1, 2, 5, 5, 10, with the equal counts by start date (review-e2e-1.png).
4. Pass: `GET /` lists by start date.
5. Pass: `Name`, `Dates` and `Days` are links to their orders (review-e2e-1.png).
6. Pass: one `aria-sort="ascending"` per page, on the column in use, including `Dates` on `GET /`.
7. Pass: `Name` and empty (with no requests), `status` and `toString` answer 400 plain text without the value. A repeated `sort` could not be sent (the tool refuses `&`); it was judged from the code and `test/app.test.ts`.

Also: `GET /api/requests?sort=name` keeps its start date order, as the spec's non-goals say.
