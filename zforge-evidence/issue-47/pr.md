# Answer a wrong method with 405

## Why

A known path asked with the wrong method answered 404, as if the path did not exist.

## What changed

A known path asked with a method it does not serve now answers 405 with an `Allow` header listing the methods it serves. The body is JSON under `/api/` and plain text elsewhere. The router keeps a list of known path shapes and consults it only after no route has answered; the four patterns with a variable segment are shared with the routes. Unknown paths, `HEAD` and `OPTIONS` still answer 404. The README and the API description say so.

## How verified

`npm test` (584 tests) and `npm run build` passed after the last code change. No check was made against a running server by hand. No `/security-review` tool scan ran; the security review was done by reading the code.

- AC1: test/app.test.ts "wrong method" > "answers 405 on /api/requests, allowing GET, POST" - passed
- AC2: test/app.test.ts "wrong method" > "answers 405 on %s, allowing %s" (every row of the spec table) - passed
- AC3: test/app.test.ts "wrong method" > "answers 405 on %s, allowing %s" (content type and body) - passed
- AC4: test/app.test.ts "wrong method" > "answers 404 without Allow on %s, whatever the method" - passed
- AC5: test/app.test.ts "wrong method" > "keeps the 404 for HEAD and OPTIONS on %s" - passed
- AC6: test/app.test.ts, the existing tests of the supported routes - passed
- AC7: test/app.test.ts "wrong method" > "changes no data and sets no cookie" - passed
- AC8: manual check by reading the changes to README.md and docs/api.md - passed

## Risk and rollback

A client that relied on 404 for a wrong method will see 405. A new route needs its own entry in the list of known paths, or a wrong method on it answers 404. No data, dependency or configuration change. Roll back by reverting the pull request.

## Out of scope

`HEAD` and `OPTIONS` keep their current answers and are not listed in `Allow`.
