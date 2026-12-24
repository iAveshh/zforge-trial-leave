# Refuse leave that starts in the past

## Why
People can ask for leave that is already over.

## What changed
Planned: a new request whose first day is before today (UTC) is refused with a message naming today's date, on the form and in the API. Tests get fixed clocks, and the README and API description state the rule.

## How verified
Not built yet. Plan: tests first for yesterday, today, the UTC day boundary, the form and the API, then the test and build commands, and a reading of the tests for any use of the real clock.

## Risk and rollback
Leave already under way or not yet entered can no longer be recorded. No data or schema change; revert to roll back.

## Out of scope
Changing stored requests, how requests are answered, recording past leave, and browser-side date limits.
