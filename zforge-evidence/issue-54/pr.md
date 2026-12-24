# Refuse leave that starts more than 7 days in the past

## Why
People can ask for leave that is already over, while people coming back from illness still need to enter the last few days.

## What changed
A new request whose first day is more than 7 days before today (UTC) is refused and not stored. The form and the API answer with status 400 and a message naming the earliest accepted date. The rule is one check in the request rules. Tests that add requests now run on fixed clocks, including the test that starts the built server. The README and the API description state the rule.

The ticket also says a request starting before today is refused, which contradicts its 7-day line. The approved spec reads it as: refused only when more than 7 days before today. Requests already stored are not changed.

## How verified
The test and build commands passed (543 tests in 12 files). The diff and its security were reviewed by hand. The tests were not run with a changed system date, and the app was not tried by hand in a browser.

- AC1: test/rules.test.ts "accepts a start 7 days ago" - passed
- AC2: test/rules.test.ts "refuses a start 8 days ago, also when the leave ends after today" and test/store.test.ts "stores nothing for a start more than 7 days ago" - passed
- AC3: test/rules.test.ts "accepts a start yesterday" and "accepts a start today" - passed
- AC4: test/rules.test.ts "counts the 7 days from the UTC date, for half a day too" - passed
- AC5: test/app.test.ts "refuses a start too far back" - passed
- AC6: test/app.test.ts "refuses a start too far back in the form and keeps the typed values" - passed
- AC7: test/app.test.ts "still lists, exports, shows and answers a stored request older than the limit" - passed
- AC8: manual check, read the tests for use of the real clock - passed
- AC9: manual check, read README.md and docs/api.md - passed

## Risk and rollback
Leave that started more than 7 days ago can no longer be recorded, whatever the reason. The examples with fixed dates in the README and API description will be refused once those dates are more than 7 days old. No data or schema change; revert to roll back.

## Out of scope
Changing stored requests, how requests are answered, other limits for particular reasons, and browser-side date limits.
