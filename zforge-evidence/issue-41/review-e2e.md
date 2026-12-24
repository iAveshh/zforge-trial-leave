# End to end checks, issue-41

1. Pass: `GET /requests/new` returned 200 with `<title>New request - Leave planner</title>`. Screenshot `review-e2e-1.png` shows the page rendering.
2. Pass: `POST /requests` (form encoded, end date before start date) returned 400 with `<title>New request - Leave planner</title>`.
3. Pass: `GET /` returned 200 with `<title>Leave requests - Leave planner</title>`.
4. Pass: from zforge's trusted run (`test-output.txt`, `test-result.json`), not from the running app: `npm test` 107 of 107 passed and `npm run build` exited 0; the three titles are asserted in `test/app.test.ts`.
