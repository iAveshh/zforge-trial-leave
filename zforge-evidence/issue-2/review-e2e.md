# End to end: issue-2

The app clock was 2026-12-24.

1. Pass. `GET /requests/new` returned 200 and lists the four dates and names (`review-e2e-2.png`).
2. Pass. `POST /api/requests` for 2027-01-25 to 2027-01-29 returned 201 with `days: 4`.
3. Pass. No listed holiday is on a weekend, so the app cannot show this case directly. `POST /api/requests` for 2027-01-08 to 2027-01-11 returned `days: 2`, and the unit test with injected weekend holidays passed in zforge's test run.
4. Pass. 2027-01-01 to 2027-01-03 was refused with 400 and "The period has no working day" by `POST /requests` and `POST /api/requests`. `GET /api/requests` then returned `[]`.
5. Pass. The new page and the form with an error list the four holidays in date order (`review-e2e-2.png`). The past-date and none-left cases depend on the clock and rest on the tests.
6. Pass. POST response, `GET /api/requests` and the list page report the same counts (`review-e2e-1.png`).

The 375 pixel width was not tried; it was judged from the CSS (`.holidays li` wraps, only the date is `nowrap`).
