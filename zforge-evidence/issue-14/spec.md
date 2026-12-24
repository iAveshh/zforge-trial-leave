# Return one request by its id (issue-14, #14)

## Problem

The JSON API can list leave requests and add one, but it cannot return a single request. A client that knows an id has to fetch the whole list and search it.

## Goals

- `GET /api/requests/<id>` returns that one request in the same form as an item of the list.
- An unknown id and a malformed id each get their own status code and a JSON message.

## Non-goals

- Changing or deleting a request.
- An HTML page for one request.
- Access control: the sign-in stays the demo one, and the list is already open to anyone who can reach the server.
- Changes to the database schema or to the existing routes.

## Design

The repository is a single Node service (TypeScript, `node:http`, SQLite) with the SQL in `src/db/` and the routes in `src/web/`.

### Store

`src/db/store.ts` gets a method that returns the request with a given id, or nothing when there is none. It uses the same select and row mapping as the list, so both have the same fields: `id`, `personId`, `personName`, `startDate`, `endDate`, `status`, `createdAt` and `days`.

### Route

`src/web/app.ts` matches `GET` on a path of exactly the form `/api/requests/<segment>`, where the segment is not empty and has no slash. The segment is checked with the existing id rule: digits only, not starting with zero.

| Case | Status | JSON body |
|---|---|---|
| the request exists | 200 | the request object |
| well-formed id, no such request | 404 | `{"error": "No request has the id <id>"}` |
| any other segment | 400 | `{"error": "id must be a positive whole number"}` |

The segment is used as sent, without percent-decoding, and the 404 message repeats it as sent, so a very large id is not shown rounded or in exponent form. A query string is ignored. The exact routes, such as `GET /api/requests`, behave as before.

### Documentation

The route table in `README.md` gets a row for the new route.

## Alternatives

- Filtering the result of the list in the route: no store change, but it reads every request to return one.
- An `id` query parameter on `GET /api/requests`: the ticket asks for a path, and the answer would be a list rather than one request.
- Adding a routing library: not needed for one path with a parameter.

## Acceptance criteria

1. `GET /api/requests/<id>` for a stored request answers 200 with JSON equal to that request's item in `GET /api/requests`.
2. `GET /api/requests/<id>` with a positive whole number that no request has, including one longer than 20 digits, answers 404 with a JSON body whose `error` is a message naming the id as sent.
3. `GET /api/requests/<id>` with `abc`, `0`, `-1`, `1.5` or `01` as the id answers 400 with a JSON body whose `error` is a message.
4. `GET /api/requests`, with and without `personId`, and `POST /api/requests` behave as before.
5. `GET /api/requests/`, `GET /api/requests/1/x` and `DELETE /api/requests/1` answer 404 with the plain text `Not found`, as unknown routes do.
6. `README.md` lists `GET /api/requests/<id>`.
7. A query string does not change the answer: `GET /api/requests/<id>?x=1` answers as `GET /api/requests/<id>` does.

## Risks and rollback

- The new path match could capture other routes. It is limited to `GET` and one non-empty segment, and tests cover the neighbouring paths.
- Ids are sequential, so requests can be walked one by one. This exposes nothing that the list does not already return.
- No migration or data change. Rollback is reverting the pull request.
- Tier medium, as given by the run. Nothing here looks riskier.

## Assumptions

- "A positive whole number" means what the API already accepts for `personId`: digits with no sign, no decimal point and no leading zero.
- A trailing slash with no id, or further path segments, is an unknown route rather than a bad id.
- The wording of the error messages is free.

## Open questions

None
