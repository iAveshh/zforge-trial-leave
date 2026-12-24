# Filter requests by team

## Why

A team lead wants to see the leave requests of their own team only. Until now `GET /api/requests` could only be narrowed by person.

## What changed

`GET /api/requests` accepts a `team` query field that keeps the requests of the people now in that team, alone or together with `personId`. The store adds the team as a bound SQL condition. The name must match exactly; an unknown or empty team gives an empty list, and a repeated field uses its first value. `docs/api.md` and the README describe it.

## How verified

The workflow ran `npm test && npm run build`: it exited 0 with 544 of 544 tests passing. The diff was also reviewed for correctness, cleanup and security, with no findings. The security review was a manual read; the security review command was not available. The running server was not tried by hand.

- AC1: test/app.test.ts "lists the requests of one team, by start date and then id" - passed
- AC2: test/app.test.ts "combines team with personId" - passed
- AC3: test/app.test.ts "combines team with personId" - passed
- AC4: test/app.test.ts "lists nothing for the team %j" - passed
- AC5: test/app.test.ts "refuses a malformed personId when team is given" - passed
- AC6: test/app.test.ts "lists requests, all or for one person" and "lists more than 50 requests, all or for one person" - passed
- AC7: manual check, read of docs/api.md and the README route table - passed
- AC8: test/app.test.ts "takes the first team when it is given twice" - passed

## Risk and rollback

A read-only filter with no schema or data change. It narrows the answer and is not access control. A mistyped team name gives an empty list, not an error. Roll back by reverting the pull request.

## Out of scope

The list page, the person page, the calendar, the CSV export and access control.
