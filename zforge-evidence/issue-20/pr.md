# Log one line for each HTTP request

## Why

When something fails, nobody can see what was asked of the server.

## What changed

The server writes one line to standard output for each request, when the response closes: arrival time (UTC), method, path without the query, status and duration in milliseconds. The status is "-" if the connection closed before a response was started. `GET /health` is not logged. Headers, cookies, queries and bodies are not read for the line. Routing and the log use the same path value. The README describes the line. No new dependency.

## How verified

`npm test` (110 tests passed) and `npm run build` passed on the final code. Code review, a simplification pass and a manual security review were done; the security review tool was not permitted in this run. No manual run against a browser was made.

- AC1: test/app.test.ts "writes time, method, path, status and milliseconds" - passed
- AC2: test/server.test.ts "keeps requests over a stop with SIGTERM" and "with SIGINT" - passed
- AC3: test/app.test.ts "leaves the query out of the path" - passed
- AC4: test/app.test.ts "logs the status that was sent" - passed
- AC5: test/app.test.ts "leaves out GET /health only" - passed
- AC6: test/app.test.ts "keeps what was typed out of the log" - passed
- AC7: test/app.test.ts "logs - as the status when the client leaves before an answer" - passed

## Risk and rollback

Paths are logged as sent, so text typed into a URL appears in the log, including a user name and password in an absolute-form request target. Requests that Node rejects as malformed, and possibly a queued pipelined request on a dropped connection, get no line. Each request adds one synchronous write. Revert the pull request to roll back; no data or schema changes.

Open question for the approver: should unknown paths be replaced by a fixed word? They are logged as sent.

## Out of scope

Log files, log levels, a logging library, structured logs, request ids, a setting to turn the log off, and changes to error output.
