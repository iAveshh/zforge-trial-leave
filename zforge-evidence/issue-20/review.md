# Review: issue-20

Reviewed `origin/main...HEAD` (README.md, src/web/app.ts, test/app.test.ts, test/server.test.ts) with `/code-review medium` and `/simplify`.

## Spec compliance

All 7 acceptance criteria are implemented and each has a test. `npm test` (110 passed) and `npm run build` pass on the final commit 4484c94.

## Fixed

- The request target was split a second time to get the query, then joined again. The query is now one substring after the path (commit 4484c94).

## Checked, not a defect

- Code review suggested bytes 0x80-0xFF in a URL could put terminal control characters in the log (unverified). A temporary raw-socket test sent `GET /a<0x9B>2J%20`: Node answered `400 Bad Request` and no line was written. Only byte 0x9B was tried. The test was removed.

## Open (not fixed)

- A password in an absolute-form request target (`http://user:password@host/path`) is logged as sent. Listed in the spec's risks.
- Requests Node rejects as malformed, and possibly a queued pipelined response on a dropped connection, get no line. The README says "each request". Listed in the spec's risks.
- Spec open question: unknown paths are logged as sent.
- Optional cleanups left as they are: the injectable `log` argument (the spec asks for it), the `GET /health` check inside the logger, parsing the target with `URL` (the spec wants routing and log to share the raw path), and small test trims.
