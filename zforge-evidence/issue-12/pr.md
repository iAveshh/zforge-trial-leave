# Show when a request was made on the list page

## Why
The list of leave requests does not say when somebody asked.

## What changed
The list page has a new last column, `Asked on`, with the UTC date each request was created, as `YYYY-MM-DD`. On screens up to 30rem wide the table text is smaller, the side padding is tighter and the name column has a minimum width, so that the table still fits. No data, schema or API change.

## How verified
`npm test` (106 of 106 passed) and `npm run build` (passed), run again after `main` was merged into the branch. The end-to-end check of the AI review showed the new column at desktop width. The 375 pixel layout was not measured: the test for it checks only the CSS rules. Please look at the list page at 375 pixels before approving.

- AC1: test/app.test.ts "shows in the last column the UTC date each request was made, without the time" - passed
- AC2: test/app.test.ts "shows in the last column the UTC date each request was made, without the time" - passed
- AC3: layout at 375 pixels; test/app.test.ts "makes the table fit a narrow screen without cutting text" covers the CSS rules only - not verified
- AC4: layout at 375 pixels; the same test covers the CSS rules only - not verified

## Risk and rollback
Display only. Table text is a little smaller on narrow screens, and widths depend on the device font. Near midnight the UTC date can differ from the requester's local date. Revert the pull request to roll back.

## Out of scope
Times and time zones.
