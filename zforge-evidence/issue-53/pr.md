# Lower the longest period of one request to 90 days

## Why

A request of a full year is always a mistake, and one request could cover up to 366 calendar days.

## What changed

One new request covers at most 90 calendar days, counting both ends. The form and the API refuse a longer one with "A request can cover at most 90 calendar days". Stored requests that are longer are left as they are and still show. The README and the API description give the new limit.

## How verified

The test command passed (536 tests) and the build passed. The code review found nothing. One duplicate test case found in cleanup review was removed. The security review was a manual read of the diff with no findings; no automated security tool was run. Not done: no manual check in a browser.

- AC1: test/rules.test.ts "accepts 90 calendar days" - passed
- AC2: test/app.test.ts "refuses 91 days in the form and stores nothing" and "refuses 91 days and stores nothing" - passed
- AC3: test/app.test.ts "refuses 91 days and stores nothing" (status 400 and exact message), test/rules.test.ts "refuses 91 calendar days and names the limit" - passed
- AC4: test/app.test.ts "still shows everywhere" - passed
- AC5: manual check, README.md and docs/api.md give 90 calendar days - passed

## Risk and rollback

A real absence longer than 90 days has to be split into several requests, and API clients sending periods of 91 to 366 days now get an error. No data or schema change; reverting the pull request restores the old limit.

## Out of scope

A limit per person.
