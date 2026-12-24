# Give each person a yearly allowance

## Why

The app does not know how many days of leave a person may take.

## What changed

- A new database migration gives each person an allowance in days per year, 25 by default. The database refuses a negative, missing or non-whole value.
- The people API returns it as `allowanceDays`.
- The README and the API description name the new field, and the README's example of the next free migration number is updated.

## How verified

The tests (114 passed) and the build passed after the main branch was merged in. Code review, cleanup review and a manual security review found nothing blocking. The security review skill was not allowed, so no automated security tool was used. The AI review started the app and tried the people API before the merge and the API description edit; the app was not started again after them.

- AC1: test/store.test.ts "is 25 days for everybody at the start" - passed
- AC2: test/migrate.test.ts "gives the people of a first-version database 25 days and keeps its requests" - passed
- AC3: test/app.test.ts "gives each person an allowance of 25 days" and test/store.test.ts "reads the allowance the database holds" - passed
- AC4: test/store.test.ts "refuses -1, on insert and on update" - passed
- AC5: test/store.test.ts "may be 0, on insert and on update" - passed
- AC6: test/store.test.ts "refuses null, 2.5 and abc, on insert and on update" - passed

## Risk and rollback

The migration only adds a column. To roll back, revert the code but keep the migration file, because the server does not start when an applied migration is missing. If another change takes the same migration number first, this one must be renumbered before merge.

Anyone who can reach the server can read the allowances, as the people API has no access check; the owner accepted this for a demo with made-up people. There is no upper limit on an allowance: an absurdly large number written directly into the database would make listing people fail.

## Out of scope

Changing the allowance in the app, checking requests against it and showing it on the pages.
