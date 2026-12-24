# Allow a morning and an afternoon request on the same day

## Why
A person who asked for the morning of a day could not ask for the afternoon of that day, because the overlap rule looked only at dates.

## What changed
The overlap query now lets two half days with different parts share a date. The same half twice, a half day with a whole-day request, and all other overlaps are still refused. The Approve and Decline buttons now include the half in their accessible name, so two pending halves can be told apart. The README and the API description state the exception. No migration.

## How verified
npm test (557 tests) and npm run build passed on the final code. A code review and a manual security review were done; the security review skill was not permitted, and no scanner or dependency audit ran. The app was not tried by hand in a browser or with a screen reader.

- AC1: test/store.test.ts "accepts the other half of a day after the morning" - passed
- AC2: test/store.test.ts "accepts the other half of a day after the afternoon" - passed
- AC3: test/store.test.ts "refuses a second request for the %s" - passed
- AC4: test/store.test.ts "refuses the %s of %s inside a week of whole days" and "refuses the %s of a day requested whole" - passed
- AC5: test/store.test.ts "refuses whole days over a %s request (%s to %s)" - passed
- AC6: test/store.test.ts "refuses %j when both halves are stored" - passed
- AC7: test/store.test.ts existing overlap tests, "accepts either half after a declined %s" and "treats an approved half like a pending one" - passed
- AC8: test/app.test.ts "accepts the other half of a day from the form and refuses the same half" and "accepts the other half of a day and refuses the same half" - passed
- AC9: test/docs.test.ts "%s says that the two halves of a day do not overlap" - passed

## Risk and rollback
A wrong condition could allow double bookings; tests cover the refused combinations. Rollback is reverting the change. There is no schema or data change, and pairs of halves already stored stay readable.

## Out of scope
Joining two halves into one request. Two follow-ups are open: the CSV export has no day-part column, so the two halves look like identical rows, and halves are listed in the order they were entered.
