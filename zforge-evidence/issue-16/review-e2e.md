# End to end, issue-16

Five requests were added with `POST /api/requests` (all 201).

1. Name order: pass. `GET /?sort=name` gave Asha, Asha, Ben, Ben, Carla, equal names by start date. Letter case cannot be tried with the seeded people; covered by `test/sort.test.ts`.
2. Start order: pass. `GET /?sort=start` listed by start date.
3. Days order: pass. `GET /?sort=days` gave 1, 2, 2, 5, 10, ties by start date (`review-e2e-1.png`).
4. Default: pass. `GET /` listed by start date.
5. Title links: pass. Name, Dates and Days link to their orders (`review-e2e-1.png`).
6. aria-sort: pass. Exactly one cell, the column in use, on each page.
7. Refusals: pass. `sort=Name` and `sort=` on an empty list, `sort=status` and `sort=Name` with requests: 400 plain text. A repeated parameter cannot be sent with the review tool; covered by `test/app.test.ts`.
