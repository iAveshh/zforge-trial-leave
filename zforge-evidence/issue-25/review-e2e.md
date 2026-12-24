# End to end checks (issue-25)

The app ran at http://127.0.0.1:3000 on a new database (app.log: 001_first.sql and 002_allowance.sql applied).

1. AC1: pass. `GET /api/people` answered 200 with `allowanceDays` 25 for all six people.
2. AC2: pass. An upgrade of an existing database cannot be done through the app; checked by the test in `test/migrate.test.ts` (passed in the trusted run). On the running app, `POST /api/requests` answered 201, `GET /api/requests` returned that request, and `GET /api/people` still showed 25.
3. AC3: pass. `GET /api/people` answered 200; `allowanceDays` is a number, 25, for each person.
4. AC4: pass. No route writes an allowance (`PATCH /api/people` answered 404); checked by the SQL constraint and `test/store.test.ts`.
5. AC5: pass. Same as AC4: checked by the constraint and test, not through the app.
6. AC6: pass. Same as AC4: checked by the constraint and test, not through the app.

Also: the home page renders (`review-e2e-1.png`) and shows no allowance, as the spec's non-goals require.
