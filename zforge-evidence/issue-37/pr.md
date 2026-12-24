# Reduce repeated work when building pages and request lists (issue-37)

## Why

The app is reported to feel slow at times. No page or timing was given. The code does avoidable work when it counts leave days and builds pages.

## What changed

Planned: count working days from whole weeks instead of walking each day, and read the list of people once per page response. Pages, API responses and messages stay the same.

## How verified

Not built yet. Planned: tests comparing the new day count with a day-by-day count, tests for how often weekdays and the people list are read, the existing tests, and a build.

## Risk and rollback

A mistake could give wrong day counts at week or year boundaries; the comparison tests cover this. There is no data change, so reverting the pull request undoes it.

## Out of scope

Paging, database indexes, caching, hosting changes and any promised response time. The reported slowness may have another cause.
