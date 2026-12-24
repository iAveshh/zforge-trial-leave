# Refuse overlapping requests of one person

## Why

A person could ask for leave twice for the same day.

## What changed

Adding a request is now refused when it shares a calendar day, weekends included, with a stored request of the same person. Declined requests do not block; every other status does. The message names the dates of the other request, the earliest one if several overlap. The form and the API both follow the rule. The README and the API error table in docs/api.md state it. There is no schema change.

## How verified

After main was merged into the branch, npm test (122 tests passed) and npm run build passed. The code was reviewed against the spec, and a security review was done by hand (the security review skill was not permitted). No manual check in a browser was done in this stage. The typecheck script was not run.

- AC1: test/store.test.ts "refuses %s of the same person" - passed
- AC2: test/store.test.ts "refuses %s of the same person" and "names the overlapping request that starts first" - passed
- AC3: test/store.test.ts "accepts days that only another person has asked for" - passed
- AC4: test/store.test.ts "refuses a period that shares only weekend days" - passed
- AC5: test/store.test.ts "accepts a period that %s another" - passed
- AC6: test/app.test.ts "answers 400 to an overlapping request" - passed
- AC7: test/app.test.ts "refuses an overlapping request on the form and keeps the typed dates" - passed
- AC8: test/store.test.ts "accepts days of declined requests" - passed
- AC9: test/store.test.ts "refuses days of a request with the status %s" and "names the request that is not declined when a declined one overlaps too" - passed

## Risk and rollback

Requests that were accepted before are now refused when they overlap. The declined status comes from a separate change that is not on this branch; if it stores another spelling, declined requests would still block. The app has no real sign-in, so anyone can add a request for any person, and it now blocks those days for that person. A second process writing to the same database is not guarded against. Reverting the pull request rolls the change back.

## Out of scope

Overlaps already in stored data. Adding or setting the declined status.
