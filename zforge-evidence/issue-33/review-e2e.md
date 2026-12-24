# End to end, issue-33

Run against http://127.0.0.1:3000, starting with an empty database. Requests were added with `POST /api/requests`.

| AC | Result | What was exercised | Evidence |
|---|---|---|---|
| 1 | pass | `GET /` with 51 requests: 50 February rows, the April row (id 1) left for page 2 | `GET /` response |
| 2 | pass | 101 requests: pages 1, 2 and 3 hold the February, March and April rows | review-e2e-2.png, review-e2e-3.png, review-e2e-4.png |
| 3 | pass | Next link on pages 1 and 2, none on page 3 | review-e2e-2.png, review-e2e-3.png, review-e2e-4.png |
| 4 | pass | No previous link on page 1, one on pages 2 and 3 | review-e2e-1.png, review-e2e-2.png, review-e2e-3.png, review-e2e-4.png |
| 5 | pass | `page=` 0, -1, abc, 1.5 and empty each answered 400 | `GET /?page=...` responses |
| 6 | pass | Page 2 with no requests links to page 1; a 32-digit page with 51 requests links to page 2 | `GET /?page=...` responses |
| 7 | pass | `GET /api/requests` returned 101, `?personId=1` returned 51 | API responses |

Not tried: a 375 pixel wide screen.
