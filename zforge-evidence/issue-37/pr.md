# Guard the start page's database work as requests grow

## Why

The start page is reported to be slow with 5,000 requests. The requester asked for one query for the list, each request formatted once, and a test that the number of SQL statements does not grow. The code already behaves this way, but no test protected it.

This pull request does not make the page faster, and the cause of the slowness is not known.

## What changed

Three new test files and no change to the app's code or data:

- a test helper that records every SQL statement execution on a database, with its own test;
- a test of the start page with 0, 1 and 5,000 stored requests that checks the statement count stays the same, exactly one statement reads the requests, each request has its days counted once, and the page shows one page of 50 rows.

The acceptance criterion on rows was changed after the original spec and plan approvals, from 5,000 rows to 50, because the list now has pages. The plan still shows the old number.

## How verified

After the latest merge of the main branch, the tests (831 passed) and the build passed. In an earlier run, the list function was temporarily changed to do extra work for each request to check that the start page tests can fail: both failed, and the change was then removed. That check was not repeated after the latest merge. The code and security reviews had no findings. The security review was done by reading the diff, and no dependency scanner was run. The page was not timed against a target.

- AC1: test/start-page.test.ts, "runs as many statements for 5,000 requests as for none, one of them reading the requests" - passed
- AC2: test/start-page.test.ts, "runs as many statements for 5,000 requests as for none, one of them reading the requests" - passed
- AC3: test/start-page.test.ts, "counts the days of each request once and shows one page of rows" - passed
- AC4: test/count-statements.test.ts, "counts every execution, also repeated ones of one prepared statement, and exec" - passed
- AC5: manual check that the day count source file is not in the diff against the base branch - passed
- AC6: manual check that the diff adds only new test files, and the test and build commands exit 0 - passed

## Risk and rollback

There is no change to the app's code or data. The 5,000-request test adds a little time to the test run. Reverting the pull request undoes it.

## Out of scope

Making the page measurably faster, changing how paging works, reading only the shown page from the database, database indexes, caching and hosting changes. The page still reads every stored request and counts its days before showing 50, so the reported slowness will probably remain. The requester has accepted the guard test as the whole of this ticket and said that no response time target is needed.
