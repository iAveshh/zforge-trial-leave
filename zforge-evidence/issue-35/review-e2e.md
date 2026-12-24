# End to end checks, issue-35

Seeded through the API: pending, approved, declined, cancelled, half-day and cross-year requests.

| AC | Result | Evidence |
|---|---|---|
| 1 | pass | GET /report?year=2027, review-e2e-1.png |
| 2 | pass | zeros for Carla, Dmitri, Farid; year=2026 |
| 3 | pass | review-e2e-1.png |
| 4 | pass | 25 to 31 January counts 4 |
| 5 | pass | 4 days in 2026, 2 in 2027 |
| 6 | pass | 0.5 sick, total 4.5 |
| 7 | pass | GET /report shows 2026 |
| 8 | pass | empty, 27, 20270, abcd, 2027-01, zzqq get 400; review-e2e-2.png |
| 9 | pass | header link on each page requested |
| 10 | pass | POST and DELETE 405 with allow: GET, HEAD 404 (OPTIONS: test only) |
| 11 | pass | README.md:46 |
| 12 | pass | ids 1 to 6, linked; escaping covered by test |
| 13 | pass | year=zzqq not echoed, link to /report |
