# End to end checks (issue-34)

App at http://127.0.0.1:3000.

1. Pass. Not reachable through the running app (it needs a database from the previous version): checked from `002_add_leave_type.sql` and the migration test in the trusted test run.
2. Pass. POST with `sick`, `other`, `holiday` answered 201; GET returned the same types.
3. Pass. POST without `type` answered 201 with `holiday`.
4. Pass. `null`, `""`, `"Sick"`, `7` answered 400 with the error; GET then returned `[]`.
5. Pass. GET /requests/new has the labelled select, `holiday` selected (review-e2e-2.png).
6. Pass. Form with `type=sick` stored `sick`; without the field stored `holiday`.
7. Pass. Form with `type=vacation` answered 400, kept the dates, stored nothing.
8. Pass. Form with a date error and `type=other` kept `other` selected.
9. Pass. The list has a `Type` column (review-e2e-1.png).
10. Pass. Read `docs/api.md` and `README.md`; they match the responses seen.
11. Pass. Bad date and bad type gave the date error; bad type and unknown person gave the type error.
12. Pass. Judged from the CSS and markup only. The screenshot is desktop width; 375 pixels was not tried.

`npm run typecheck` was not run.
