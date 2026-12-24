# API

The server listens on `http://127.0.0.1:3000` by default (see the settings in the [README](../README.md#settings)). The sign-in is a demo, so the API asks for no credentials.

Success bodies are JSON, except that of [`GET /leave.ics`](#get-leaveics), which is an iCalendar file. The server sends JSON on one line; the JSON examples here are indented for reading.

## Errors

Error bodies of the routes on this page come in two forms:

| Status | Body | When |
|---|---|---|
| 400 | JSON `{"error": "..."}` | a route refuses the input; the messages are listed under each route |
| 404 | plain text `Not found` | the server has no such method and path |
| 413 | plain text `The request body is too large` | the body sent to a `POST` route is over 16384 bytes |
| 500 | plain text `Something went wrong` | an unexpected failure, such as a database error; the details go to the server log, not to the caller |

A 404 covers an unknown path, a known path with another method (there is no 405) and a path with a trailing slash, such as `/api/people/`.

These are the errors the application sends for these routes; the HTML pages and form routes answer in their own way. Answers that Node's HTTP server gives by itself to malformed or too slow requests are not listed.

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

## GET /leave.ics

Every leave request, of all people and whatever its status, as an iCalendar (RFC 5545) file for calendar programs, ordered by `startDate`, then `id`. The success body is not JSON.

**Request fields:** none. A query string is ignored.

**Response** (200, `text/calendar; charset=utf-8`): one `VCALENDAR` with one all-day `VEVENT` per request. Lines end with CRLF, and a line longer than 75 octets is folded onto further lines that start with a space. With no requests the calendar holds no event.

| Property | Meaning |
|---|---|
| `UID` | `leave-<id>@leave-planner`, from the id of the request |
| `DTSTAMP` | time the request was created, in UTC |
| `DTSTART;VALUE=DATE` | first day of leave |
| `DTEND;VALUE=DATE` | the day after the last day of leave (not included, as iCalendar has it) |
| `DURATION` | instead of `DTEND` when the last day is `9999-12-31`: the number of calendar days |
| `SUMMARY` | name of the person, with `\`, `;`, `,` and line breaks escaped; other control characters except tab are left out |

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl http://127.0.0.1:3000/leave.ics
```

Status `200` (after the request in the `POST` example above was added to a new database):

```
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Leave planner//Leave planner//EN
BEGIN:VEVENT
UID:leave-1@leave-planner
DTSTAMP:20261224T090000Z
DTSTART;VALUE=DATE:20270104
DTEND;VALUE=DATE:20270109
SUMMARY:Asha Verma
END:VEVENT
END:VCALENDAR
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
