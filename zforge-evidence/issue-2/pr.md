# Do not count public holidays as leave days

## Why

A public holiday that fell on a weekday inside a leave request was charged as a leave day.

## What changed

- The app has one fixed list of public holidays in `src/leave/holidays.ts`, with four 2027 dates.
- The shared day count skips listed dates, so the check on a new request, the list page and the API agree. A period with only weekend days and holidays is refused.
- The new request page shows the coming holidays below the form, or says that none are listed. Their heading is smaller than the page title.
- The README and `docs/api.md` describe the new counting rule.

## How verified

On the current head the test command passed (122 of 122 tests) and the build command passed. The diff was reviewed for correctness and security. Two findings are fixed: outdated text in `docs/api.md`, and a holidays heading that looked larger than the page title. The security review was done by reading, without an automated scan.

- AC1: test/holidays.test.ts "holds the fixed list, in date order" - passed
- AC2: test/days.test.ts "does not count a holiday on a weekday" - passed
- AC3: test/days.test.ts "is not changed by a holiday on a weekend" - passed
- AC4: test/app.test.ts "refuses a period with no working day on the form" and "refuses a period with no working day through the API" - passed
- AC5: test/app.test.ts "lists holidays from today on, in date order, on %s" and "says when none is left" - passed
- AC6: test/app.test.ts "reports the same count on the list page and from the API" - passed

Not verified: the layout at 375 pixels and the new heading size were not tried in a browser by this verification and rest on the CSS and its tests. Type checking of the test files was not run.

## Risk and rollback

Saved requests that include a listed holiday now show one day less for each, and one made only of holidays and weekend days shows 0 days. The list covers 2027 only, so holidays in other years are still counted. "Today" is the UTC date. There are no schema or data changes, so reverting the pull request restores the old behaviour.

## Out of scope

Holidays per country or office, editing the list in the app, and half days.
