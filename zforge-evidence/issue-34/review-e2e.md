# End to end checks, issue-34

Requests were sent with `review http` to the running app. The database was empty at the start.

1. Pass. The app log shows 001 then 002 applied. Keeping existing rows is covered by test/migrate.test.ts, which passed; the running app started on a new database.
2. Pass. POST with sick, other and holiday answered 201; GET returned the same values.
3. Pass. POST without type answered 201 with holiday.
4. Pass. null, "", "Sick" and 7 answered 400 with the type error; the list stayed empty.
5. Pass. Labelled select, holiday selected (review-e2e-2.png).
6. Pass. Form with sick stored sick; form without type stored holiday (303 both).
7. Pass. type=vacation answered 400, kept the dates, stored nothing.
8. Pass. Date error with type=other kept other selected.
9. Pass. Type column shown (review-e2e-1.png).
10. Pass. Checked in docs/api.md and README.md.
11. Pass. Date error comes before the type error; type error comes before the unknown person error.
12. Pass, judged from CSS and markup. The screenshot tool does not offer a 375 pixel width.
