# Better dates (issue-38)

## Why

The dates on the list of requests are shown as year, month number and day, which is hard to read and hides the weekday.

## What changed

Planned: the list of requests writes each date like `Mon 4 Jan 2027`, keeping the exact value in the `datetime` attribute of a `time` element.

## How verified

Not built yet. Plan: unit tests for the formatter, including time zones and invalid values; page tests for the list and the form; a check that the API still returns ISO dates; `npm test` and `npm run build`.

## Risk and rollback

Only page output changes. Revert the change to roll back; no data is touched.

## Out of scope

The API, stored data, the browser's date fields, error wording, other languages and shortened date ranges.
