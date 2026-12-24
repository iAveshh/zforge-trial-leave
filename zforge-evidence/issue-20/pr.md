# Log one line for each HTTP request

## Why

When something fails, nobody can see what was asked of the server.

## What changed

The server writes one line to standard output for each request, when the response closes: arrival time (UTC), method, path without the query, status and duration in milliseconds. The status is "-" if the connection closed before a response was started. `GET /health` is not logged. Headers, cookies, queries and bodies are not read for the line. Routing and the log use the same path value. The README describes the line. No new dependency.

Main has been merged into the branch; the one conflict, in the README, keeps both sides.

## How verified

`npm test` (110 tests passed) and `npm run build` passed on the merged code. A temporary test showed that control and high bytes in a path are refused by Node and not logged. Code review and a manual security review were done; the security review tool was not permitted in this run. A simplification pass was done before the merge, on the same code. An earlier end-to-end pass sent requests to the running server and read the lines; it did not exercise status 500 or a client leaving early, which the tests cover.

- AC1: test/app.test.ts "writes time, method, path, status and milliseconds" - passed
- AC2: test/server.test.ts "keeps requests over a stop with SIGTERM" and "with SIGINT" - passed
- AC3: test/app.test.ts "leaves the query out of the path" - passed
- AC4: test/app.test.ts "logs the status that was sent" - passed
- AC5: test/app.test.ts "leaves out GET /health only" - passed
- AC6: test/app.test.ts "keeps what was typed out of the log" - passed
- AC7: test/app.test.ts "logs - as the status when the client leaves before an answer" - passed

## Risk and rollback

Paths are logged as sent, so text typed into a URL appears in the log, including a user name and password in an absolute-form request target. The review question about replacing unknown paths with a fixed word was answered: keep it as it is.

Requests that Node rejects as malformed, and possibly a queued pipelined request on a dropped connection, get no line. If Node itself answers a request the app has started on, such as on a timeout, the line may show "-" instead of that status; this was not reproduced.

Each request adds one synchronous write. Revert the pull request to roll back; no data or schema changes.

## Out of scope

Log files, log levels, a logging library, structured logs, request ids, a setting to turn the log off, and changes to error output.
