# End to end, issue-27

Requests sent: GET /api/people (200), POST /api/requests for person 2 and person 4 (201, 201), GET / (200), screenshot of /.

1. Pass: GET /api/people shows ids 1-3 in Maple and ids 4-6 in Cedar.
2. Not exercised on the app (needs an old database). Judged from the migration and test/migrate.test.ts.
3. Not exercised on the app (no route adds a person). Judged from the migration and test/store.test.ts.
4. Pass: all six people have id, name, role and team.
5. Pass: "Team" is directly after "Name" and both rows show the right team. review-e2e-1.png
6. Not exercised on the app (no route sets a team). Judged from views.ts and test/app.test.ts.

The 375 px width was not tried: the screenshot is desktop width. It is not an acceptance criterion.
