# Describe the API errors in docs/api.md (issue-17, #17)

## Problem

A developer who calls the API has to read the code to learn its errors. The README lists the routes but no error status, error message or response field.

## Goals

- One page, `docs/api.md`, that describes each API route: its fields, one example and every error status with its cause.
- The README links to that page.
- Every statement on the page matches the code.

## Non-goals

- Changing the API, its status codes, its messages or any code under `src/`.
- Describing the HTML pages and form routes (`GET /`, `GET /requests/new`, `POST /requests`, `POST /act-as`). They stay in the README table.
- An OpenAPI file, generated documentation or a docs tool.

## Design

This is a documentation-only change in two files. The sources of truth are `src/web/app.ts`, `src/leave/rules.ts`, `src/leave/days.ts` and `src/db/store.ts`.

### `docs/api.md`

A short introduction, then the errors common to routes, then one section per route.

The introduction states the default address (`http://127.0.0.1:3000`), that success bodies are JSON, that the sign-in is a demo so the API asks for no credentials, and that error bodies come in two forms: route validation errors (400) are JSON `{"error": "..."}`, while 404, 413 and 500 are plain text.

| Route | Request fields | Success | Error statuses |
|---|---|---|---|
| `GET /api/people` | none | 200, array of `id`, `name`, `role` (`employee` or `manager`), by `id` | 500 |
| `GET /api/requests` | optional query `personId` | 200, array of requests, by `startDate` then `id` | 400, 500 |
| `POST /api/requests` | JSON body `personId`, `startDate`, `endDate` | 201, the new request | 400, 413, 500 |
| `GET /health` | none | 200, `{"ok": true}` | none of its own |

A request object has `id`, `personId`, `personName`, `startDate`, `endDate`, `status` (`pending` for a new one), `createdAt` (UTC, `YYYY-MM-DDTHH:MM:SSZ`) and `days` (Monday to Friday from start to end, both included; holidays are not considered).

Error causes to document, with the exact message text:

- `GET /api/requests`, 400: `personId must be a positive whole number`, when `personId` is present but is not written as digits starting with 1 to 9 (this includes an empty value). An id that no person has is not an error: the answer is 200 with `[]`.
- `POST /api/requests`, 400, listed in the order the code checks them, so only the first failure is reported:
  1. `The body must be JSON` (includes an empty body)
  2. `A request must be an object`
  3. `Person must be a positive whole number` (a JSON number is needed; `"1"` is refused)
  4. `Start date must be a real date as YYYY-MM-DD`
  5. `End date must be a real date as YYYY-MM-DD`
  6. `End date must not be before the start date`
  7. `A request can cover at most 366 calendar days`
  8. `The period has no working day`
  9. `No person has the id <personId>`
- `POST /api/requests`, 413: `The request body is too large`, when the body is over 16384 bytes. This is checked before the JSON is parsed.
- 500: `Something went wrong`, on an unexpected failure such as a database error. The details go to the server log, not to the caller.
- 404: `Not found`, for any method and path pair the server does not have, including a known path with another method (there is no 405) and a path with a trailing slash.

Also state the behaviour a caller could otherwise guess wrong: the `Content-Type` of the POST body is not checked, and unknown fields in it are ignored.

`GET /health` does not query the database, so a 200 says only that the server answers.

Each route section holds one example: the request as a `curl` command and the response status and body. The values must be consistent with the seeded people in `db/migrations/001_first.sql`.

### `README.md`

Add a link to `docs/api.md` under "Pages and API", and change the `docs/` row of the "Folders" table from "plans" to "plans and the API description" so that it stays true.

## Alternatives

- Extend the README table instead. Rejected: the ticket asks for `docs/api.md`, and the error list would crowd the README.
- Add an OpenAPI description. Rejected: more than the ticket asks, and hard to read without a tool.
- Add a test that compares the page with the server's answers. Rejected for this ticket: it adds test code to a documentation request. The page is checked against the code and the existing tests instead.

## Acceptance criteria

1. `docs/api.md` has a section for each of `GET /api/people`, `GET /api/requests`, `POST /api/requests` and `GET /health`.
2. Each of those sections lists the route's request fields (or says there are none) and its response fields.
3. Each of those sections has one example with the request, the response status and the response body.
4. Each of those sections names every error status the route can answer with and each cause, with the message text exactly as in the code; `GET /health` says it has no error of its own.
5. `docs/api.md` describes the 404 answer for an unknown method or path, and says which errors are JSON and which are plain text.
6. `README.md` has a working relative link to `docs/api.md`.
7. Every status, message, field, limit and example response in `docs/api.md` agrees with what the code on this branch does.
8. The change touches no file other than `docs/api.md` and `README.md` (zforge's evidence folder aside), and `npm test` and `npm run build` succeed.

## Risks and rollback

- The page can be wrong or go stale when the API changes, because no test ties it to the code. Review checks each statement against the source.
- No runtime, database, dependency or configuration change. Rollback is reverting the commit.
- The ticket text contains no request to change gates, configuration or secrets.

## Assumptions

- "API route" means the JSON routes: the three under `/api/` and `GET /health`.
- "Every error status" means the statuses the application code sends (400, 404, 413, 500). Answers that Node's HTTP server gives by itself to malformed or too slow requests are not listed; the page says so in one sentence.
- The page is in English, like the README.

## Open questions

None
