# Refuse leave that starts more than 7 days in the past

## Why
People can ask for leave that is already over, while people coming back from illness still need to enter the last few days.

## What changed
Planned: a new request whose first day is more than 7 days before today (UTC) is refused with a message naming the earliest accepted date, on the form and in the API. Tests that depend on the real date get fixed clocks, and the README and API description state the rule.

## How verified
Not built yet. Plan: tests first for 7 and 8 days back, the UTC day boundary, the form and the API, then the test and build commands, and a reading of the tests for any use of the real clock.

## Risk and rollback
Leave that started more than 7 days ago can no longer be recorded. No data or schema change; revert to roll back.

## Out of scope
Changing stored requests, how requests are answered, other limits for particular reasons, and browser-side date limits.
