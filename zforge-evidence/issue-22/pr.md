# Let a person cancel their own pending request

## Why

A person who no longer needs leave cannot take a pending request back. It keeps them on the calendar and blocks a new request for the same days.

## What changed

Planned, not built yet:

- A Cancel button on the list page next to the pending requests of the person acted as.
- A page route and a JSON route that set a request to `cancelled`; somebody else's request gets 403 and one that is not pending 409.
- Cancelled requests stay in the list, no longer block new requests for the same days and no longer show on the calendar.
- README and API description updated.

## How verified

Not built yet. The plan is to write tests first for the store rule, both routes, the button, the overlap check and the calendar, then run `npm test` and `npm run build`.

## Risk and rollback

The sign-in is a demo, so anyone can act as anyone and cancel a pending request; a cancellation cannot be undone. No database migration. Reverting the change leaves cancelled rows in place, and the old code would list them, show them on the calendar and let them block overlapping requests.

## Out of scope

Cancelling approved or declined leave, undoing a cancellation, notifications, and changing how declined requests are treated.
