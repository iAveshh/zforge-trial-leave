# End to end checks (issue-48)

Requests sent to the running app with `review http`. No screenshots: the change is a JSON answer only.

- AC1: pass. `GET /health` answered 200 with `"schema":4` (number); the newest migration is `004_add_team.sql`.
- AC2: pass. The body was exactly `{"ok":true,"version":"0.1.0","schema":4}`. `GET /health?from=monitor` answered the same.
- AC3: not exercised end to end (the review tools cannot change the database). Checked from `src/db/migrate.ts` and `test/store.test.ts`.
- AC4: not exercised end to end (the app starts with migrations applied). Checked from the code and the tests.
- AC5: not exercised end to end (nothing can record a migration in the running app's database). Checked from `src/web/app.ts` and `test/app.test.ts`.
- AC6: pass. The examples in `docs/api.md` and `README.md` match the running app's answer.

Also seen: `HEAD /health` answers 404. The route only matches `GET`, which this change did not alter.
