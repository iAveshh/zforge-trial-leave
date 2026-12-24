# Link to the new request form when there are no requests yet

## Why
A new user who finds no requests may think the list page is broken. It already said there were none, but did not point to the form at that place.

## What changed
With no requests, the list page now shows "No leave requests yet." followed by the link "Add a new request" to the new request form, and no table. With requests, the page is as before. Two tests cover the empty and the non-empty page.

## How verified
After main was merged into the branch, npm test passed (106 of 106 tests) and npm run build succeeded. A code review and a reviewer check found nothing to fix. The AI review's end to end checks passed 3 of 3. The security review was a manual read of the diff, because the security review command was not permitted and no scanner ran.

- AC1: test/app.test.ts "says there are no requests and links to the new request form" - passed
- AC2: test/app.test.ts "says there are no requests and links to the new request form" - passed
- AC3: test/app.test.ts "shows the table and no empty-state text when there is a request" - passed

## Risk and rollback
Very small: static text on one page, no data, API or schema change. Revert the commit to roll back.

## Out of scope
Other pages, the header navigation, the API, the database and styles.
