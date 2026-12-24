# Allow a morning and an afternoon request on the same day

## Why
A person who asked for the morning of a day cannot ask for the afternoon of that day, because the overlap rule looks only at dates.

## What changed
Planned: the overlap query lets two half days with different parts exist on the same date. All other overlaps are still refused. The README and the API description state the exception. No migration.

## How verified
Not built yet. The plan is tests for the accepted pair in both orders, for the refused same half and whole-day combinations, and for the form and the JSON route, then the full test run and the build.

## Risk and rollback
A wrong condition could allow double bookings; the tests for the refused cases cover this. Rollback is reverting the change. There is no schema or data change.

## Out of scope
Joining two halves into one request.
