# Let managers approve or decline a request

## Why

Leave requests stayed pending for ever because nobody could answer them.

## What changed

- A manager sees Approve and Decline buttons on the list page next to each pending request of another person. Employees see none.
- New JSON route `POST /api/requests/<id>/decision` and new page route `POST /requests/<id>/decision`. On the page route the actor is the person acted as.
- One store method holds the rules for both: manager only, never your own request, and only while pending.
- The API route requires the content type application/json and answers its errors as JSON, including a body that is too large.
- README and docs/api.md updated. No database migration and no dependency change.

## How verified

`npm test` (162 tests passed) and `npm run build` succeeded in this stage; only docs/api.md changed afterwards. A code review reported no findings, and a manual security review found nothing blocking. The pages were not viewed in a browser at 375 pixels in this stage. The docs/api.md example was compared with the code by reading, not run.

- AC1: test/app.test.ts "shows a manager both buttons for another person's pending request" - passed
- AC2: test/app.test.ts "shows an employee no button" - passed
- AC3: test/app.test.ts "shows no button for an answered request" - passed
- AC4: test/app.test.ts "shows a manager no button for their own request" - passed
- AC5: test/app.test.ts "page decisions: sets %s and goes to the list" - passed
- AC6: test/app.test.ts "API decisions: sets %s and returns the request" - passed
- AC7: test/app.test.ts "answers 403 to actor %d" - passed
- AC8: test/app.test.ts "API decisions: answers 404 to the id %j" (id 999) - passed
- AC9: test/app.test.ts "API decisions: answers 409 to a second answer and keeps the first" - passed
- AC10: test/app.test.ts "answers 403 to the manager's own request" and "page decisions: refuses the manager's own request" - passed
- AC11: test/app.test.ts "answers 400 to a body that is %s" and test/store.test.ts "refuses %s with 400" - passed
- AC12: test/app.test.ts "takes the actor from the cookie %j, not the form" - passed
- AC13: test/app.test.ts "answers 415 to the content type %s" and "answers 415 without a content type" - passed
- AC14: test/app.test.ts "answers 404 to the id %j", "answers 413 to a body over 16 KB on %s" and "answers 413 with a JSON error to a body over 16 KB" - passed
- AC15: test/app.test.ts "page decisions" refusal tests for 400, 403, 404 and 409 - passed
- AC16: test/app.test.ts "shows a manager both buttons for another person's pending request" and "escapes the name in the button label" - passed
- AC17: test/app.test.ts "lets the buttons wrap inside the table" checks only the CSS rule; the layout was not viewed - not verified
- AC18: manual check of the README diff - passed

## Risk and rollback

The sign-in is a demo: anyone who can reach the server can act as a manager, through the person picker or by sending `actorId`. Decisions cannot be undone in the app. The one manager in the seed data cannot answer their own requests, so those stay pending; this was accepted for now. Roll back by reverting the change; there is no schema change, and statuses already set stay in the database.

## Out of scope

Notifications, comments on a decision, changing a decision, recording who answered and real sign-in.
