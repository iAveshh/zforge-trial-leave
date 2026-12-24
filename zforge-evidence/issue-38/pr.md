# Better dates (issue-38)

## Why

The dates on the list of requests were shown as year, month number and day, which is hard to read, and a single-day request showed the same date twice.

## What changed

The list of requests writes each date like `4 Jan 2027`, without the weekday, and keeps the exact value in the `datetime` attribute of a `time` element. A request that starts and ends on the same day shows the date once. A stored value that is not a real date is shown unchanged, as escaped text. The formatter reads dates in UTC and uses fixed English month names. No new dependency, route or migration.

## How verified

`npm test && npm run build` passed (152 tests). The security review was done by hand.

- AC1: test/app.test.ts "shows the first and last day as readable text, keeping the stored value" - passed
- AC2: test/app.test.ts "shows a single day once" - passed
- AC3: test/app.test.ts "shows the first and last day as readable text, keeping the stored value" - passed
- AC4: test/app.test.ts "shows the first and last day as readable text, keeping the stored value" and "shows a single day once" - passed
- AC5: test/dates.test.ts "gives the stored day in %s" (America/New_York, Pacific/Auckland) - passed
- AC6: test/dates.test.ts "returns %j unchanged" and test/app.test.ts "shows a stored value that is not a date as escaped text, without a time element" - passed
- AC7: test/app.test.ts "keeps ISO dates for %s" (several days, a single day) - passed
- AC8: test/app.test.ts "shows a form error and keeps the typed dates" - passed

Not verified: the layout was not checked in a browser. From the CSS, each date stays on one line and a range can wrap on a narrow page.

## Risk and rollback

Only page output changes. Anything that reads ISO dates from the page text would need the `datetime` attribute instead. Revert the change to roll back; no data is touched.

## Out of scope

The API, stored data, the browser's date fields, error wording, other languages and shortening ranges of different days.
