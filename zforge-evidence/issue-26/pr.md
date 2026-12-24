# Show the days left on the person page (issue-26)

## Why

A person cannot see how many days of holiday they have left this year.

## What changed

Planned, not built yet: the person page shows the allowance, the holiday days asked for in the current UTC year and the days left. Only holiday counts, and the page says that sick and other leave do not. Pending and approved requests count, only with their days in that year. Days left below zero are marked in words. The count is the one the report page already uses.

## How verified

Not built yet. Plan: tests for the counting rules (types, statuses, year ends, half days, holidays) and page tests with a fixed clock, the existing report tests, then the test run and the build.

## Risk and rollback

Low to the data: no schema or API change. The branch must first contain the default branch, where the shared count lives; the report page's figures must not change. Rollback is a revert of the pull request.

## Out of scope

Moving days to the next year, blocking requests over the allowance, editing the allowance, changing the report page, and showing the figures elsewhere.
