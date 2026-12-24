# End to end checks, issue-24

Requests added through `POST /api/requests` (bodies in `zforge-work/review/data/r1.json` to `r4.json`).

1. Person page shows name and role: pass. `GET /people/2`, `GET /people/6`; `review-e2e-1.png`.
2. Lists only that person's requests with dates, days, status: pass. `GET /people/2`; `review-e2e-1.png`.
3. Newest start date first, last added first on a tie: pass. `GET /people/2`; `review-e2e-1.png`.
4. No requests message: pass. `GET /people/6`.
5. Names on the list are links: pass. `GET /`.
6. 404 page for an unknown person or a non-id: pass. `GET /people/99`, `/people/abc`, `/people/01`, a 23-digit id; `review-e2e-2.png`.
7. HTML in a name shown as text: pass, judged from the code and the passing tests. No route adds a person, so it was not tried against the app.
8. Order of `GET /` and `GET /api/requests` unchanged: pass. Both requested.
9. Plain-text 404 for the other paths and methods: pass. `GET /people`, `/people/`, `/people/1/`, `/people/1/x`, `POST /people/1`.

The 375 pixel layout cannot be tried with the review tools; judged from the CSS (`src/web/html.ts:17`) and its test.
