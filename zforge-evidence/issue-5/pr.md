# Let people request half a day of leave

## Why

A leave request covers whole days only, so someone who needs a morning or an afternoon off has to take a whole day.

## What changed

- A request can carry an optional part of the day, morning or afternoon, through the form and the API, and then counts 0.5 days.
- A half day is refused when the first and last day differ. Weekend days are still refused.
- The request form has a "Part of the day" field, which keeps its choice when the form is refused.
- A new database migration adds the column. Stored requests stay whole days.
- API responses carry the new field dayPart.
- The list page shows a half day's date once with its part, and the README describes it.

## How verified

npm test passed (139 tests) and npm run build passed. Code review and a manual security review found no bugs or security issues. Not verified: the pages were not looked at in a browser, and no dependency audit was run. Upgrading a filled database is covered by a test only.

- AC1: test/app.test.ts "adds half a day in the %s" - passed
- AC2: test/app.test.ts "offers the whole day first and by default" and "saves half a day in the %s from the form" - passed
- AC3: test/app.test.ts "adds whole days with %j" and "saves whole days when "Whole day" is chosen" - passed
- AC4: test/app.test.ts "refuses half a day over two days and keeps the choice" and "refuses %j and stores nothing" - passed
- AC5: test/app.test.ts "refuses %j and stores nothing" and "refuses an unknown part of the day from the form" - passed
- AC6: test/rules.test.ts "refuses half a day on the weekend day %s" - passed
- AC7: test/app.test.ts "lists half a day in the %s with its date once and 0.5 days" - passed
- AC8: test/migrate.test.ts "adds the part of the day to a filled database, and limits its values" - passed
- AC9: test/app.test.ts "refuses half a day over two days and keeps the choice" - passed

## Risk and rollback

The migration only adds a nullable column. After it has run, a plain revert stops the server from starting: keep the migration file when reverting, or restore an earlier copy of the database, which loses requests made since that copy. Old code counts a stored half day as a whole day. Another change adding a migration with the same number must be renumbered before merge. A client that rejects unknown response fields would be affected.

## Out of scope

Half days at the start or end of a longer period, hours, public holidays, checks for overlapping requests, editing or cancelling, and totals of days.
