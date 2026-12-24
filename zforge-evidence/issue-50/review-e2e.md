# End to end: issue-50

The app was running at http://127.0.0.1:3000. One request for person 2 was added with `POST /api/requests` (201).

A query with two parameters cannot be sent with the review tools. Where a criterion needs `personId` and `sort` together, that part was judged from the code and the passing tests.

| AC | Exercised | Result |
| --- | --- | --- |
| 1 | `GET /?personId=2`: Name, Dates and Days links carry `personId=2` | pass |
| 2 | `GET /?sort=name`, `?sort=days`: hidden field present. `GET /`, `?sort=start`: absent | pass |
| 3 | `GET /?personId=abc`: 400 with the filter form. Order kept: from `test/app.test.ts` only | pass |
| 4 | `GET /?personId=99`: 404 with the filter form (`review-e2e-1.png`). Order kept: from `test/app.test.ts` only | pass |
| 5 | `GET /?personId=abc`, `?personId=99`: no `sort` field. `sort=start` on these pages: from tests | pass |
| 6 | `GET /?sort=status`: 400 `Unknown sort order` | pass |
