# Show the days left on the person page (issue-26)

## Why

A person cannot see how many days of leave they have left this year.

## What changed

Planned, not built yet: the person page shows the allowance, the days asked for in the current UTC year and the days left. Pending and approved requests of all types count, only with their days in that year. Days left below zero are marked in words.

## How verified

Not built yet. Plan: unit tests for the counting rule (year ends, half days, holidays, statuses) and page tests with a fixed clock, then the test run and the build.

## Risk and rollback

Low to the data: no schema or API change. Sick and other leave count against the allowance, which is an open question. Rollback is a revert of the pull request.

## Out of scope

Moving days to the next year, blocking requests over the allowance, editing the allowance, and showing the figures elsewhere.
