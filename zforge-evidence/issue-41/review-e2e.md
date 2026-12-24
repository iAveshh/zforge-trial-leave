# End to end checks (issue-41)

1. AC1: pass. `GET /requests/new` returned 200 with `<title>New request - Leave planner</title>`. Screenshot of the page: `review-e2e-1.png` (it shows the page body, not the browser tab).
2. AC2: pass. `POST /requests` (form body, end date before start date) returned 400 with `<title>New request - Leave planner</title>` and the date error.
3. AC3: pass. `GET /` returned 200 with `<title>Leave requests - Leave planner</title>`.
4. AC4: pass. Not an app check: zforge's trusted `test-output.txt` shows `npm test` 107/107 passed and `npm run build` exit 0, and `test/app.test.ts` asserts the three titles.
