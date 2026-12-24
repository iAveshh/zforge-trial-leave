# Mark my own requests on the list page

## Why
It is hard to find your own requests in a long list.

## What changed
On the list page, each request of the person chosen with the header picker has the word "you" after the name and a light blue row background. Rows are matched by person id. Without a chosen person, or with a cookie that names nobody, nothing is marked. The order and columns of the list are unchanged, and the header picker and request form behave as before. The list page now reads the people list once per request.

## How verified
npm test passed with 114 of 114 tests, and npm run build passed. The marked page was not viewed in a browser, so the look of the background and the wrapping on a narrow screen are not verified. The security review was done by hand because the security review skill was denied in this run.

- AC1: test/app.test.ts "marks every row of the chosen person and no other" - passed
- AC2: test/app.test.ts "gives marked rows their own background and keeps "you" in one piece" (checks the style rule, with the row class checked by the AC1 test) - passed
- AC3: test/app.test.ts "marks every row of the chosen person and no other" and "matches by person id, not by name" - passed
- AC4: test/app.test.ts "marks no row with the cookie """ - passed
- AC5: test/app.test.ts "marks no row with the cookie "act_as=99"" and "marks no row with the cookie "act_as=abc"" - passed
- AC6: test/app.test.ts "keeps the order of the rows" - passed

## Risk and rollback
Display only, with no data, schema or dependency changes. Before anyone presses Switch, the picker shows the first person while no row is marked. Revert the pull request to roll back.

## Out of scope
Sorting your own requests first, filtering, and real sign-in.
