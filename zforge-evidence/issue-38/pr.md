# Better dates (issue-38)

## Why

The dates on the list of requests are shown as year, month number and day, which is hard to read, and a single-day request shows the same date twice.

## What changed

Planned: the list of requests writes each date like `4 Jan 2027`, without the weekday, keeping the exact value in the `datetime` attribute of a `time` element. A request that starts and ends on the same day shows the date once.

## How verified

Not built yet. Plan: unit tests for the formatter, including time zones and invalid values; page tests for the list (range and single day) and the form; a check that the API still returns ISO dates; `npm test` and `npm run build`.

## Risk and rollback

Only page output changes. Revert the change to roll back; no data is touched.

## Out of scope

The API, stored data, the browser's date fields, error wording, other languages and shortening ranges of different days.
