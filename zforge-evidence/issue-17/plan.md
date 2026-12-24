# Plan: describe the API errors in docs/api.md (issue-17, #17)

Goal: add `docs/api.md` and link it from the README. Tier: low. Spec: `zforge-evidence/issue-17/spec.md`.

## Constraints

- Change only `docs/api.md` and `README.md`. Nothing under `src/`, `test/` or `db/` changes.
- The only project commands are `npm ci`, `npm test` and `npm run build`. Run `npm ci` first if `node_modules/` is missing.
- Sources of truth: `src/web/app.ts`, `src/leave/rules.ts`, `src/leave/days.ts`, `src/db/store.ts`, `db/migrations/001_first.sql`.
- Test first: the spec allows no test file, so each task starts with a check made with the file tools that fails before the change and passes after it. The `curl` examples are not run; they are checked against the source.

## Task 1: the API page (criteria 1, 2, 3, 4, 5, 7)

File: create `docs/api.md`.

1. Failing check: search `docs/api.md` for `^## (GET|POST) /` with the file search tool. Expected before: the file does not exist. Expected after: four headings (`GET /api/people`, `GET /api/requests`, `POST /api/requests`, `GET /health`).
2. Create the file with exactly this content:

`````markdown
# API

The server listens on `http://127.0.0.1:3000` by default (see the settings in the [README](../README.md#settings)). The sign-in is a demo, so the API asks for no credentials.

Success bodies are JSON. The server sends them on one line; the examples here are indented for reading.

## Errors

Error bodies come in two forms:

| Status | Body | When |
|---|---|---|
| 400 | JSON `{"error": "..."}` | a route refuses the input; the messages are listed under each route |
| 404 | plain text `Not found` | the server has no such method and path |
| 413 | plain text `The request body is too large` | the body of a `POST` is over 16384 bytes |
| 500 | plain text `Something went wrong` | an unexpected failure, such as a database error; the details go to the server log, not to the caller |

A 404 covers an unknown path, a known path with another method (there is no 405) and a path with a trailing slash, such as `/api/people/`.

These are the errors the application sends. Answers that Node's HTTP server gives by itself to malformed or too slow requests are not listed.

## The request object

`GET /api/requests` and `POST /api/requests` answer with request objects.

| Field | Type | Meaning |
|---|---|---|
| `id` | number | id of the request |
| `personId` | number | id of the person |
| `personName` | string | name of the person |
| `startDate` | string | first day, `YYYY-MM-DD` |
| `endDate` | string | last day, `YYYY-MM-DD` |
| `status` | string | `pending` for a new request |
| `createdAt` | string | time of creation in UTC, `YYYY-MM-DDTHH:MM:SSZ` |
| `days` | number | days from Monday to Friday from start to end, both included; holidays are not considered |

## GET /api/people

The people, ordered by `id`.

**Request fields:** none.

**Response fields** (200, an array):

| Field | Type | Meaning |
|---|---|---|
| `id` | number | id of the person |
| `name` | string | name |
| `role` | string | `employee` or `manager` |

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl http://127.0.0.1:3000/api/people
```

Status `200`:

```json
[
  { "id": 1, "name": "Asha Verma", "role": "employee" },
  { "id": 2, "name": "Ben Okafor", "role": "employee" },
  { "id": 3, "name": "Carla Mendes", "role": "employee" },
  { "id": 4, "name": "Dmitri Sokolov", "role": "employee" },
  { "id": 5, "name": "Elin Haugen", "role": "employee" },
  { "id": 6, "name": "Farid Haddad", "role": "manager" }
]
```

## GET /api/requests

All requests, or one person's, ordered by `startDate`, then `id`.

**Request fields:**

| Field | Where | Required | Meaning |
|---|---|---|---|
| `personId` | query | no | only this person's requests; digits, starting with 1 to 9 |

**Response fields** (200): an array of [request objects](#the-request-object): `id`, `personId`, `personName`, `startDate`, `endDate`, `status`, `createdAt`, `days`.

An id that no person has is not an error: the answer is 200 with `[]`.

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 400 | `personId must be a positive whole number` | `personId` is present but is not written as digits starting with 1 to 9; an empty value counts |
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl "http://127.0.0.1:3000/api/requests?personId=1"
```

Status `200` (after the request in the `POST` example below was added to a new database):

```json
[
  {
    "id": 1,
    "personId": 1,
    "personName": "Asha Verma",
    "startDate": "2027-01-04",
    "endDate": "2027-01-08",
    "status": "pending",
    "createdAt": "2026-12-24T09:00:00Z",
    "days": 5
  }
]
```

## POST /api/requests

Adds a request.

**Request fields** (a JSON object in the body):

| Field | Type | Required | Meaning |
|---|---|---|---|
| `personId` | number | yes | a positive whole number; the string `"1"` is refused |
| `startDate` | string | yes | first day, a real date as `YYYY-MM-DD` |
| `endDate` | string | yes | last day, a real date as `YYYY-MM-DD`, not before `startDate` |

The `Content-Type` header is not checked, and other fields in the object are ignored.

**Response fields** (201): the new [request object](#the-request-object): `id`, `personId`, `personName`, `startDate`, `endDate`, `status`, `createdAt`, `days`.

**Errors:**

The size of the body is checked first, then the causes of 400 in the order below. Only the first failure is reported.

| Status | Message | Cause |
|---|---|---|
| 413 | `The request body is too large` | the body is over 16384 bytes |
| 400 | `The body must be JSON` | the body is not valid JSON; an empty body counts |
| 400 | `A request must be an object` | the JSON is not an object, for example an array, a number or `null` |
| 400 | `Person must be a positive whole number` | `personId` is missing, is not a number, or is not a positive whole number |
| 400 | `Start date must be a real date as YYYY-MM-DD` | `startDate` is missing, is not a string, or is not a real date in that form |
| 400 | `End date must be a real date as YYYY-MM-DD` | `endDate` is missing, is not a string, or is not a real date in that form |
| 400 | `End date must not be before the start date` | `endDate` is earlier than `startDate` |
| 400 | `A request can cover at most 366 calendar days` | the period is longer, counting both ends |
| 400 | `The period has no working day` | the period holds no day from Monday to Friday |
| 400 | `No person has the id <personId>` | no person has that id; `<personId>` is the number sent |
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl -X POST http://127.0.0.1:3000/api/requests -d '{"personId": 1, "startDate": "2027-01-04", "endDate": "2027-01-08"}'
```

Status `201` (on a new database):

```json
{
  "id": 1,
  "personId": 1,
  "personName": "Asha Verma",
  "startDate": "2027-01-04",
  "endDate": "2027-01-08",
  "status": "pending",
  "createdAt": "2026-12-24T09:00:00Z",
  "days": 5
}
```

## GET /health

Says that the server answers. It does not query the database.

**Request fields:** none.

**Response fields** (200):

| Field | Type | Meaning |
|---|---|---|
| `ok` | boolean | always `true` |

**Errors:** none of its own.

**Example**

```
curl http://127.0.0.1:3000/health
```

Status `200`:

```json
{ "ok": true }
```
`````

3. Run the check of step 1: four headings.
4. Compare every message, status, field, limit and example with the source files listed above. Each quoted message must be found by a literal search in `src/web/app.ts` or `src/leave/rules.ts` (the two with a variable part, `366` and `<personId>`, in `rules.ts` and `src/db/store.ts`). Fix the page, not the code, on any difference.
5. Run `npm test` (expected: passes) and `npm run build` (expected: passes).
6. Commit: `docs: describe the API routes and errors (#17)`

## Task 2: link from the README (criteria 6, 8)

File: modify `README.md`.

1. Failing check: search `README.md` for `docs/api.md`. Expected before: no match. Expected after: one match.
2. Under `## Pages and API`, after the paragraph that ends "handled in UTC.", add a blank line and:

```
The JSON routes, with their fields, examples and errors, are described in [docs/api.md](docs/api.md).
```

3. In the "Folders" table replace the row ``| `docs/` | plans |`` with ``| `docs/` | plans and the API description |``.
4. Run the check of step 1: one match; `docs/api.md` exists, so the relative link works.
5. Run `npm test` (expected: passes) and `npm run build` (expected: passes).
6. Run `git status`. Expected: apart from `zforge-evidence/`, the only changed files of this work are `README.md` and `docs/api.md`.
7. Commit: `docs: link the API description from the README (#17)`

## Acceptance criteria map

| Criterion | Task |
|---|---|
| 1 sections per route | 1 |
| 2 request and response fields | 1 |
| 3 one example each | 1 |
| 4 every error status and cause | 1 |
| 5 404 and JSON or plain text | 1 |
| 6 README link | 2 |
| 7 agrees with the code | 1 (step 4) |
| 8 only two files; test and build pass | 1 (step 5), 2 (steps 5 and 6) |
