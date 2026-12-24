# Answer unknown API routes with JSON (issue-29, #29)

## Problem

A request for an unknown path under `/api/` gets status 404 with the plain-text body `Not found`. API clients expect JSON, so parsing the answer fails. The cause is the single fallback in `src/web/app.ts`, which answers every unmatched request with plain text.

## Goals

- An unmatched request under `/api/` gets 404 with a JSON body that carries a message.
- Every other unmatched request keeps its present answer.

## Non-goals

- Error codes.
- Changing the other error answers, such as the plain-text 413 (body too large) and 500, including on API routes.
- Answering 405 for a known path with an unsupported method.

## Design

The change is in the `default` case of the route switch in `handle` (`src/web/app.ts`). When the path, without its query string, starts with `/api/`, it answers with the existing `sendJson` helper: status 404 and body `{"error":"Not found"}`. Otherwise it calls `sendText` with 404 and `Not found`, as today.

The `error` field is the shape the API already uses for its 400 answers, so clients read one field for the message.

The match is a case-sensitive prefix test on the path as received, the same way routes are matched now. So `/api/` and `/api/nothing` are under the API, while `/api`, `/apix`, `/API/x` and `//api/x` are not.

Tests go in `test/app.test.ts`. The "Pages and API" section of `README.md` gets one sentence about the answer for unmatched API requests. No schema, dependency or configuration change.

## Alternatives

- Answer all unmatched requests with JSON: rejected, because the ticket says other unknown paths keep their present answer.
- Keep a list of known API paths, so that only unknown paths get JSON and a wrong method on a known path stays plain text: rejected, because it duplicates the route table and leaves API clients with a non-JSON 404.
- Add a router or framework with its own API fallback: rejected as far more than this needs.

## Acceptance criteria

1. A GET request for an unknown path under `/api/` (for example `/api/nothing`, `/api/`, `/api/requests/1` and `/api/nothing?x=1`) gets status 404, content type `application/json; charset=utf-8` and body `{"error":"Not found"}`.
2. A `POST`, `PUT` or `DELETE` request for an unknown path under `/api/` gets the same answer. A `HEAD` request gets the same status and content type, with no body.
3. A request with an unsupported method for a known API path (for example `DELETE /api/requests`) gets the same answer.
4. An unmatched request outside `/api/` (for example `/nothing`, `/api`, `/apix`) gets status 404, content type `text/plain; charset=utf-8` and body `Not found`.
5. The existing API routes answer as before, and the existing tests pass.

## Risks and rollback

The risk is low: only the body and content type of 404 answers under `/api/` change. A client that matched the plain text `Not found` there would see JSON instead. No data or migration is involved. Rollback is reverting the pull request.

## Assumptions

- "A message" means a text in the `error` field, as in the other API errors. The wording is `Not found`.
- A method and path pair with no route counts as not existing, so a wrong method on a known API path also gets the JSON 404.
- `/api` without a trailing slash is not "under `/api/`" and keeps the plain-text answer.

## Open questions

- Should a wrong method on a known API path (such as `DELETE /api/requests`) get the JSON 404 as proposed, or keep its present plain-text answer?
