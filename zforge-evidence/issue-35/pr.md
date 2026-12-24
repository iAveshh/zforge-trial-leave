# Add a report of days per type

## Why

The owner adds up the days of each leave type per person by hand.

## What changed

Planned, not built yet:

- A page at `/report` showing, for one year, each person's days of holiday, sick and other leave and the total.
- Pending and approved requests count; declined and cancelled ones do not. A request across New Year is split between the years.
- A "Report" link in the header and a README row.

## How verified

Not built yet. The plan is to add tests for the counting (year boundaries, half days, holidays, declined and cancelled requests) and for the page (status codes, default year, header link), then run the tests and the build.

## Risk and rollback

No stored data changes; reverting the pull request removes the page. Public holidays are listed for 2027 only, so totals for other years count holiday weekdays as leave days. The default branch has since changed some of the same files, so merging can conflict.

## Out of scope

Charts, downloads, a JSON route, filters and a year picker.
