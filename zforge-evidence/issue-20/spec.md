# Log one line for each HTTP request (issue-20, #20)

## Problem

When something fails, nobody can see what was asked of the server. It writes only startup messages and, for an unexpected error, the error itself.

## Goals

- One line on standard output for each request, with time, method, path without the query, status and duration in milliseconds.
- Health checks stay out of the log.
- What people type (names, notes, form fields) does not get into the log.

## Non-goals

- Log files and log levels.
- A logging library, structured (JSON) logs, request ids or a setting to turn the log off.
- Changing how unexpected errors are written to standard error.

## Design

The change is in `src/web/app.ts`, in `createApp`, so that every request the app handles passes through one place.

- `createApp(store, log)` gets an optional second argument, a function that takes one line. It defaults to `console.log`, so `src/server.ts` needs no change. Tests pass their own function to collect the lines.
- For each request, note the arrival time and a monotonic start (`performance.now()`), then write the line when the response closes (the `close` event of the response). This covers normal answers, redirects, 404, 413, 500 and clients that leave early.
- Line format, fields separated by one space: `2027-01-04T09:00:00.000Z GET /api/requests 200 3ms`. The time is when the request arrived, in UTC (ISO 8601). The duration is a whole number of milliseconds.
- The path is the request target cut at the first `?`, the same value the routing uses, so the log and the routing cannot disagree. It is not decoded, so percent-encoded characters stay encoded.
- Whether a response was started is decided by `res.headersSent`, read inside the `close` listener. If it was not, the status field is `-`, so the line does not claim a status that was never sent (`res.statusCode` is 200 by default and must not be used then). The typical case is a post abandoned partway through its body.
- A request is left out only when the method is `GET` and the path is exactly `/health`, with or without a query.
- The line is built only from the time, method, path, status and duration. Headers, cookies, the query and the body are never read for it.

Also add a short note to `README.md` that describes the line and what is left out.

Repository type: a single Node web service. There is no database, API or page change, and no new dependency.

## Alternatives

- Log in `handle` after each route: easy to miss a route or the error paths. Rejected.
- Log on the `finish` event: it does not fire when the client leaves early, so some requests would have no line. Rejected.
- Add a logging package: more than one line per request needs. Rejected.
- Log a route name instead of the raw path (unknown paths shown as a fixed word): safer against text typed into a URL, but it hides what was asked, which is the point of the ticket. Rejected, see Open questions.

## Acceptance criteria

1. A request other than `GET /health` writes exactly one line with, in order, the arrival time (ISO 8601, UTC), method, path, status and duration in milliseconds.
2. By default the line goes to standard output of the running server.
3. The logged path has no query string: for `GET /api/requests?personId=2` it is `/api/requests`.
4. The status in the line is the status sent, including 303, 400, 404, 413 and 500.
5. `GET /health`, with or without a query, writes no line.
6. For form and JSON posts, an `act_as` cookie and a query that carry a marker text, the marker does not appear in any request line.
7. A request whose connection closes before a response is started writes one line with `-` as the status.

## Risks and rollback

- The path is logged as sent. No route of the app puts a name, note or form field in a path, but someone who types such text into a URL (a request that ends in 404) will see it in the log.
- A request target in absolute form (`http://user:password@host/path`, as sent to a proxy) is also logged as sent. Browsers do not send this to a server.
- Requests that Node rejects before the app sees them (malformed HTTP) get no line. A pipelined response still waiting behind another when the connection drops may get none either.
- The response can reach the client before the line is written, so tests wait for the line, and show that `/health` is silent by sending a logged request after it.
- The existing error output on standard error is unchanged. It prints the error object, which is not filtered. Known validation and JSON errors are answered without printing.
- One synchronous write per request. This is small for a team tool.
- Rollback: revert the pull request. No data or schema is touched.

## Assumptions

- "Time" means the moment the request arrived; "milliseconds" means how long it took until the response closed.
- "Names, notes and form fields never appear" is about data the app receives in bodies, cookies and queries, and about what its own routes put in paths. It does not require filtering arbitrary paths a client invents.
- A plain text line is enough; no particular format was asked for.
- Only `GET /health` is left out; other methods on `/health` are logged.

## Open questions

- Should paths the app does not know be replaced by a fixed word, so that text typed into a URL can never reach the log? The spec logs them as sent.
