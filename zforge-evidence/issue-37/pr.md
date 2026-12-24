# Keep the start page's database work flat as requests grow (issue-37)

## Why

The start page is reported to be slow with 5,000 requests. The requester asked for one query for the list, each request formatted once, and a test that the number of SQL statements does not grow. The code already behaves this way, but no test protects it.

## What changed

Planned: tests only. They count the SQL statements run for the start page with 0, 1 and 5,000 requests, and check that each request is counted and shown once. The day count is left as it is.

## How verified

Not built yet. Planned: the new tests, the existing tests, and a build.

## Risk and rollback

There is no change to the app's code or data. Reverting the pull request undoes it.

## Out of scope

Making the page measurably faster, paging, reading the list of people once, database indexes, caching and hosting changes. The reported slowness will probably remain.
