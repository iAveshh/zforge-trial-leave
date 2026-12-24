# Answer a wrong method with 405

## Why

A known path asked with the wrong method answers 404, as if the path did not exist.

## What changed

Planned: a known path asked with a method it does not serve answers 405 with an `Allow` header listing the methods it serves. The body is JSON under `/api/` and plain text elsewhere. Unknown paths still answer 404. The README and the API description are updated.

## How verified

Not built yet. Plan: tests for every known path and its `Allow` value, for unknown paths, and for `HEAD` and `OPTIONS` staying as they are, then the test suite and the build.

## Risk and rollback

A client that relied on 404 for a wrong method will see 405. No data, dependency or configuration change. Roll back by reverting the pull request.

## Out of scope

`HEAD` and `OPTIONS` keep their current answers and are not listed in `Allow`.
