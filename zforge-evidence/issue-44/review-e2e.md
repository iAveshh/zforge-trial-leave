# End to end, issue-44

Run against the app at http://127.0.0.1:3000 with requests added through the API, then `GET /calendar?month=2027-01`, `GET /` and screenshots `review-e2e-1.png` and `review-e2e-2.png`.

| AC | Result | Evidence |
|---|---|---|
| 1 | pass | "Ben Okafor, morning" on Mon 4 (`review-e2e-1.png`) |
| 2 | pass | "Asha Verma, afternoon" on Mon 4 (`review-e2e-1.png`) |
| 3 | pass (tests and code) | the app refuses a second half for the same day (400), so both halves were judged from `test/calendar.test.ts` and `src/leave/calendar.ts` |
| 4 | pass | "Carla Mendes" alone for a whole day; the overlap with a half day was judged from the test |
| 5 | pass (tests and code) | cannot be booked in the app; judged from the test and code |
| 6 | pass | names in order on Mon 4; HTML escaping judged from `test/calendar-page.test.ts` |
| 7 | pass | `GET /` shows the list as before; no list page file changed |
| 8 | pass | a declined-only day is empty (`review-e2e-2.png`); a declined whole day did not change a later morning request |
