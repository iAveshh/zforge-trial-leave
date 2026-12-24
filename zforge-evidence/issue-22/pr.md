# Let a person cancel their own pending request

## Why

A person who no longer needs leave could not take a pending request back. It kept them on the calendar and blocked a new request for the same days.

## What changed

- The list page shows a Cancel button on each pending request of the person acted as.
- A page route and a JSON route set a pending request to "cancelled". Somebody else's request gets 403, one that is not pending 409, and an unknown one 404.
- Cancelled requests stay in the list and the export, no longer block new requests for the same days and no longer show on the calendar.
- README.md and docs/api.md describe the new route and status.
- The main branch was merged in; duplicate and outdated lines that the merge left in README.md and docs/api.md are removed.

## How verified

npm test (826 tests) and npm run build passed after the merge and the documentation fix. The diff and the merge resolution were reviewed. The security review was a manual reading of the code, because the security review tool was not allowed in this run. The app was not tried by hand in a browser after the merge.

- AC1: test/app.test.ts "cancel button" > "is shown on each own pending request only" - passed
- AC2: test/app.test.ts "page cancellation" > "cancels and goes to the list, which still shows the request" - passed
- AC3: test/app.test.ts "API cancellation" > "cancels and returns the request" - passed
- AC4: test/app.test.ts "answers 403 to actor %d" and "takes the actor from the cookie %j, not the form"; test/store.test.ts "refuses actor %d on another person's request with 403" - passed
- AC5: test/app.test.ts "answers 409 to a request that is %s" (both routes) - passed
- AC6: test/app.test.ts "answers 404 to the id %j" (both routes) - passed
- AC7: test/app.test.ts "API cancellation" > "answers 415 to the content type %s", "answers 415 without a content type" and "answers 400 to the body %j" - passed
- AC8: test/app.test.ts "refuses to have a cancelled request answered" (both routes) - passed
- AC9: test/store.test.ts "accepts days of cancelled requests" and "still refuses days that another request holds beside a cancelled one" - passed
- AC10: test/calendar-page.test.ts "leaves out cancelled and declined requests" - passed
- AC11: manual check by reading README.md and docs/api.md - passed

## Risk and rollback

The sign-in is a demo, so anyone can act as anyone and cancel a pending request, and another website could make a visitor's browser cancel the first person's pending requests. A cancellation cannot be undone and asks for no confirmation. This change adds no database migration. Reverting it leaves cancelled rows in place, and the old code would list them, show them on the calendar and let them block overlapping requests.

A cancelled status shows in the neutral label used for unknown statuses, not in a colour of its own.

## Out of scope

Cancelling approved or declined leave, undoing a cancellation and notifications. Declined requests leaving the calendar came from the main branch, not from this change.
