# Answer unknown API routes with JSON

## Why

Unknown paths under `/api/` answer with plain text, which breaks API clients.

## What changed

Planned: an unmatched request under `/api/` gets 404 with the JSON body `{"error":"Not found"}`. This includes an unsupported method on a known API path. Other unmatched requests keep the plain-text answer. Tests and a README sentence come with it.

## How verified

Not built yet. The plan is to add tests for the status, content type and body of unmatched requests inside and outside `/api/`, then run `npm test` and `npm run build`.

## Risk and rollback

Low risk: only 404 answers under `/api/` change. A client that matched the plain text there would see JSON. Roll back by reverting the pull request.

## Out of scope

Error codes, the plain-text 413 and 500 answers, and 405 answers.
