# End to end, issue-2

App date: 2026-12-24.

1. Pass: `GET /requests/new` (200) lists the four dates and names (review-e2e-2.png). The list itself is in `src/leave/holidays.ts`.
2. Pass: `POST /api/requests` 2027-01-25 to 2027-01-29 returned 201 with `days: 4`.
3. Pass: no listed holiday is on a weekend, so this cannot be tried against the app; checked from `src/leave/days.ts` and the passing test "is not changed by a holiday on a weekend".
4. Pass: 2027-01-01 to 2027-01-03 returned 400 "The period has no working day" from `POST /api/requests` and `POST /requests`; `GET /api/requests` then returned `[]`.
5. Pass: the new page and the error form list the four holidays in date order (review-e2e-2.png). The past-date and none-left cases depend on the clock and are checked by the passing tests.
6. Pass: `POST /api/requests`, `GET /api/requests` and the list page all report 4 (review-e2e-1.png).

Previous finding f-holiday-heading-size: fixed (review-e2e-2.png).
