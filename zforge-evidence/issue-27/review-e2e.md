# End to end, issue-27

- AC1: pass. `GET /api/people` 200: ids 1-3 Maple, 4-6 Cedar; `app.log` shows migrations 001-004 applied on start.
- AC2: not exercised in the app (it cannot open an old database). Judged from `test/migrate.test.ts`, which passed.
- AC3: not exercised in the app (no route adds a person). Judged from `test/store.test.ts`, which passed.
- AC4: pass. `GET /api/people` 200 with `id`, `name`, `role`, `team` for all six.
- AC5: pass. Two `POST /api/requests` (201), then `GET /?sort=name`, `GET /?personId=4` and `review-e2e-1.png`: Team follows Name on each row.
- AC6: not exercised in the app (no route sets a team). Judged from `src/web/views.ts:85` and `test/app.test.ts`, which passed.

The 375 px width was not viewed: the screenshot is at desktop width.
