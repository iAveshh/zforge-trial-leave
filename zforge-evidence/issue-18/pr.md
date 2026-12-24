# Refuse leave that starts more than two years ahead

## Why

A typing error in the year of a leave request, such as 2207, was accepted and saved.

## What changed

A request that starts more than 730 days after today (UTC) is now refused with a message that names the latest allowed date, in the form and in the API. Exactly 730 days ahead is accepted. The check is in the request rules, and the leave store reads an injectable clock for each request, so tests use fixed dates. The README and the API description in docs state the limit. The rules now reuse the existing day-length constant instead of a second copy.

## How verified

After the merge of main, `npm test` (6 files, 111 tests) and `npm run build` passed. A code review of the source and test changes found no bugs; they have not changed since. The security review was done by hand, because the security review skill was denied in the first verify run, and found no issues. The form was not tried in a real browser in this run.

- AC1: test/rules.test.ts "accepts a start 730 days ahead and refuses 731" - passed
- AC2: test/rules.test.ts "accepts a start 730 days ahead and refuses 731" - passed
- AC3: test/app.test.ts "refuses a start too far ahead" - passed
- AC4: test/app.test.ts "refuses a start too far ahead in the form and keeps the typed dates" - passed
- AC5: test/rules.test.ts "accepts a start 730 days ahead and refuses 731", run at 00:00:00Z and 23:59:59Z - passed
- AC6: test/rules.test.ts "reports a mistyped start year as too late, not as an end before the start" - passed
- AC7: manual check of the changed tests, which use a fixed date or clock - passed
- AC8: manual check of the request rules paragraph in README.md - passed
- AC9: test/store.test.ts "reads its clock for each request" - passed

## Risk and rollback

A genuine request more than 730 days ahead is now refused. The server clock decides the limit. Requests already stored are unchanged. No data or schema change; revert the pull request to roll back.

## Out of scope

A minimum notice, limits on past dates, a browser-side date maximum, and changes to stored requests.
