# Review: issue-20

Reviewed `origin/main...HEAD` after main was merged into the branch (commit 546d581). The merge conflict was in README.md only. `src/` and `test/` are the same as at commit 4484c94, which was reviewed before; main added docs/api.md, a README link and a one-line workflow change.

`/code-review medium` was run again. `/simplify` was run on the earlier pass and not repeated, as the code has not changed since.

## Spec compliance

All 7 acceptance criteria are implemented and each has a test. `npm test` (110 passed) and `npm run build` pass on the merged code.

## Fixed (earlier pass)

- The request target was split a second time to get the query, then joined again. The query is now one substring after the path (commit 4484c94).

## Checked, not a defect

- Control characters in the logged path: a temporary test sent a raw `GET /a<byte>` for every byte 0x00-0x1F and 0x7F-0xFF. Node answered each with 400 and no line was written. The test was removed.
- README merge: both the API document link and the "Request log" section are kept.

## Open (not fixed)

- A request queued behind another on the same connection (pipelining) may get no line if the connection drops. The README says "each request". Listed in the spec's risks. Not reproduced.
- When Node itself answers after the app has started on a request (request timeout, malformed chunked body), the line would show `-` although the client got an error status. Raised by code review from knowledge of Node, not reproduced.
- Requests Node rejects as malformed get no line. Listed in the spec's risks.
- A password in an absolute-form request target is logged as sent. Listed in the spec's risks.
- Unknown paths are logged as sent: the spec's open question, answered "Keep it as it is" in the recorded review decision.
- Optional cleanups left as they are: the injectable `log` argument, the `GET /health` check inside the logger and small test trims.
