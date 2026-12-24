# API

The server listens on `http://127.0.0.1:3000` by default (see the settings in the [README](../README.md#settings)). The sign-in is a demo, so the API asks for no credentials.

Success bodies are JSON, except that of [`GET /leave.ics`](#get-leaveics), which is an iCalendar file. The server sends JSON on one line; the JSON examples here are indented for reading.

## Errors

Error bodies of the routes on this page come in two forms:

| Status | Body | When |
|---|---|---|
| 400 | JSON `{"error": "..."}` | a route refuses the input; the messages are listed under each route |
| 404 | JSON `{"error": "..."}` | the path names something that does not exist, as under [GET /api/requests/&lt;id&gt;](#get-apirequestsid) |
| 404 | under `/api/`, JSON `{"error": "Not found"}`; elsewhere, plain text `Not found` | the server has no such path, or the method is `HEAD` or `OPTIONS` and it has no such method and path |
| 405 | under `/api/`, JSON `{"error": "Method not allowed"}`; elsewhere, plain text `Method not allowed` | the path is served, but not for this method; the `Allow` header names the methods it serves |
| 413 | plain text `The request body is too large` | the body sent to another `POST` route is over 16384 bytes |
| 403, 404, 409, 415 | JSON `{"error": "..."}` | the decision or cancel route refuses the request; see the errors of [the decision route](#post-apirequestsiddecision) and [the cancel route](#post-apirequestsidcancel) |
| 413 | JSON `{"error": "..."}` | the body sent to the decision or cancel route is over 16384 bytes |
| 500 | plain text `Something went wrong` | an unexpected failure, such as a database error; the details go to the server log, not to the caller |

The second 404 covers an unknown path, including one with a trailing slash, such as `/api/people/`. A known path asked with another method gets 405 with an `Allow` header, such as `Allow: GET, POST` for `/api/requests`; this does not look at whether the id in the path exists. `HEAD` and `OPTIONS` get no 405: they still get 404, and `Allow` never lists them.

These are the errors the application sends for these routes; the HTML pages and form routes answer in their own way. Answers that Node's HTTP server gives by itself to malformed or too slow requests are not listed.

## The request object

`GET /api/requests`, `GET /api/requests/<id>`, `POST /api/requests`, `POST /api/requests/<id>/decision` and `POST /api/requests/<id>/cancel` answer with request objects.

| Field | Type | Meaning |
|---|---|---|
| `id` | number | id of the request |
| `personId` | number | id of the person |
| `personName` | string | name of the person |
| `startDate` | string | first day, `YYYY-MM-DD` |
| `endDate` | string | last day, `YYYY-MM-DD` |
| `type` | string | `holiday`, `sick` or `other` |
| `status` | string | `pending` for a new request, then `approved` or `declined` once a manager has answered it |
| `status` | string | `pending` for a new request, then `approved` or `declined` once a manager has answered it, or `cancelled` once the person has cancelled it |
| `dayPart` | string or `null` | `morning` or `afternoon` for half a day, `null` for whole days |
| `note` | string or `null` | the note given with the request, `null` when there is none |
| `createdAt` | string | time of creation in UTC, `YYYY-MM-DDTHH:MM:SSZ` |
| `days` | number | `0.5` for half a day; otherwise the days from Monday to Friday from start to end, both included, without the public holidays listed in [`holidays.ts`](../src/leave/holidays.ts) |

## GET /api/people

The people, ordered by `id`.

**Request fields:** none.

**Response fields** (200, an array):

| Field | Type | Meaning |
|---|---|---|
| `id` | number | id of the person |
| `name` | string | name |
| `role` | string | `employee` or `manager` |
| `team` | string | name of the person's team |
| `allowanceDays` | number | days of leave per year, a whole number, 0 or more; 25 by default |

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
  { "id": 1, "name": "Asha Verma", "role": "employee", "team": "Maple", "allowanceDays": 25 },
  { "id": 2, "name": "Ben Okafor", "role": "employee", "team": "Maple", "allowanceDays": 25 },
  { "id": 3, "name": "Carla Mendes", "role": "employee", "team": "Maple", "allowanceDays": 25 },
  { "id": 4, "name": "Dmitri Sokolov", "role": "employee", "team": "Cedar", "allowanceDays": 25 },
  { "id": 5, "name": "Elin Haugen", "role": "employee", "team": "Cedar", "allowanceDays": 25 },
  { "id": 6, "name": "Farid Haddad", "role": "manager", "team": "Cedar", "allowanceDays": 25 }
]
```

## GET /api/requests

All requests, or those of one person, one team or both filters together, ordered by `startDate`, then `id`.

**Request fields:**

| Field | Where | Required | Meaning |
|---|---|---|---|
| `personId` | query | no | only this person's requests; digits, starting with 1 to 9 |
| `team` | query | no | only the requests of the people now in this team; the name must match exactly, including case and spaces; an empty value matches nobody; if given more than once, the first counts |

**Response fields** (200): an array of [request objects](#the-request-object): `id`, `personId`, `personName`, `startDate`, `endDate`, `type`, `dayPart`, `note`, `status`, `createdAt`, `days`.

An id that no person has, a team that no person is in, and a `personId` outside the named `team` are not errors: the answer is 200 with `[]`. `team` only narrows the answer; it is not access control.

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
    "type": "holiday",
    "dayPart": null,
    "note": "Moving house",
    "status": "pending",
    "createdAt": "2026-12-24T09:00:00Z",
    "days": 5
  }
]
```

The requests of one team:

```
curl "http://127.0.0.1:3000/api/requests?team=Maple"
```

## GET /api/requests/&lt;id&gt;

One request.

**Request fields:**

| Field | Where | Required | Meaning |
|---|---|---|---|
| `id` | path | yes | id of the request; digits, starting with 1 to 9 |

The id is read as sent, without percent-decoding. A query string is ignored.

**Response fields** (200): one [request object](#the-request-object): `id`, `personId`, `personName`, `startDate`, `endDate`, `status`, `createdAt`, `days`.

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 400 | `id must be a positive whole number` | the id is not written as digits starting with 1 to 9 |
| 404 | `No request has the id <id>` | no request has that id; `<id>` is the id as sent |
| 500 | `Something went wrong` | unexpected failure |

A path with nothing after `/api/requests/`, or with a further `/`, is an unknown path.

**Example**

```
curl http://127.0.0.1:3000/api/requests/1
```

Status `200` (after the request in the `POST` example below was added to a new database):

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

## POST /api/requests

Adds a request.

**Request fields** (a JSON object in the body):

| Field | Type | Required | Meaning |
|---|---|---|---|
| `personId` | number | yes | a positive whole number; the string `"1"` is refused |
| `startDate` | string | yes | first day, a real date as `YYYY-MM-DD`, at most 7 days before and at most 730 days after today (UTC) |
| `endDate` | string | yes | last day, a real date as `YYYY-MM-DD`, not before `startDate` |
| `type` | string | no | `holiday`, `sick` or `other`, written exactly so; `holiday` when the field is absent |
| `dayPart` | string or `null` | no | `morning` or `afternoon` for half a day, with `startDate` equal to `endDate`; missing or `null` means whole days |
| `note` | string or `null` | no | one line of at most 200 characters (Unicode code points), counted after trimming; an empty or blank note is stored as `null` |

The `Content-Type` header is not checked, and other fields in the object are ignored.

**Response fields** (201): the new [request object](#the-request-object): `id`, `personId`, `personName`, `startDate`, `endDate`, `type`, `dayPart`, `note`, `status`, `createdAt`, `days`.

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
| 400 | `Start date must be no later than <date> (730 days after today)` | `startDate` is more than 730 days after today (UTC); `<date>` is the latest accepted start date |
| 400 | `Start date must be no earlier than <date> (7 days before today)` | `startDate` is more than 7 days before today (UTC); `<date>` is the earliest accepted start date |
| 400 | `End date must not be before the start date` | `endDate` is earlier than `startDate` |
| 400 | `A request can cover at most 90 calendar days` | the period is longer, counting both ends |
| 400 | `Part of the day must be morning or afternoon` | `dayPart` is present and is not `morning`, `afternoon` or `null` |
| 400 | `Half a day needs the same first and last day` | `dayPart` is `morning` or `afternoon` and `startDate` differs from `endDate` |
| 400 | `The period has no working day` | the period holds no day from Monday to Friday that is not a listed public holiday |
| 400 | `Type must be holiday, sick or other` | `type` is present and is not one of those three strings; `null` and an empty string count |
| 400 | `Note must be text` | `note` is neither a string nor `null` |
| 400 | `Note must be a single line without control characters` | the trimmed `note` holds a control character, such as a line break, a tab or NUL |
| 400 | `Note can be at most 200 characters` | the trimmed `note` is longer |
| 400 | `No person has the id <personId>` | no person has that id; `<personId>` is the number sent |
| 400 | `This person already has a request from <startDate> to <endDate> that shares a day with this one` | the period shares a calendar day, weekends included, with a request of the same person that is not declined, except that a morning and an afternoon of the same day do not overlap; the dates are those of the conflicting request, the one that starts first if there are several |
| 400 | `This person already has a request from <startDate> to <endDate> that shares a day with this one` | the period shares a calendar day, weekends included, with a request of the same person that is neither declined nor cancelled; the dates are those of that request, the one that starts first if there are several |
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl -X POST http://127.0.0.1:3000/api/requests -d '{"personId": 1, "startDate": "2027-01-04", "endDate": "2027-01-08", "type": "holiday", "note": "Moving house"}'
```

Status `201` (on a new database):

```json
{
  "id": 1,
  "personId": 1,
  "personName": "Asha Verma",
  "startDate": "2027-01-04",
  "endDate": "2027-01-08",
  "type": "holiday",
  "dayPart": null,
  "note": "Moving house",
  "status": "pending",
  "createdAt": "2026-12-24T09:00:00Z",
  "days": 5
}
```

## POST /api/requests/&lt;id&gt;/decision

A manager approves or declines a pending request. Nobody can answer their own request, and an answer cannot be changed.

**Request fields:**

| Field | Where | Required | Meaning |
|---|---|---|---|
| `id` | path | yes | id of the request |
| `decision` | body | yes | `approved` or `declined` |
| `actorId` | body | yes | id of the manager who answers; a number, the string `"6"` is refused |

The body is a JSON object, and the `Content-Type` header must be `application/json` (parameters such as a charset are allowed). Other fields in the object are ignored.

**Response fields** (200): the updated [request object](#the-request-object): `id`, `personId`, `personName`, `startDate`, `endDate`, `status`, `createdAt`, `days`.

**Errors:**

The causes are checked in the order below. Only the first failure is reported.

| Status | Message | Cause |
|---|---|---|
| 413 | `The request body is too large` | the body is over 16384 bytes |
| 415 | `The content type must be application/json` | the `Content-Type` header is missing or names another type |
| 404 | `No such request` | `<id>` is not a positive whole number |
| 400 | `The body must be JSON` | the body is not valid JSON; an empty body counts |
| 400 | `The body must be a JSON object` | the JSON is not an object, for example an array, a number or `null` |
| 400 | `The decision must be approved or declined` | `decision` is missing or is something else |
| 400 | `actorId must be a positive whole number` | `actorId` is missing, is not a number, or is not a positive whole number |
| 403 | `Only a manager can answer a request` | no person has the id `actorId`, or that person is not a manager |
| 404 | `No such request` | no request has that id |
| 403 | `You cannot answer your own request` | the request is the manager's own |
| 409 | `The request is already answered` | the request is no longer `pending` |
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl -X POST http://127.0.0.1:3000/api/requests/1/decision -H "Content-Type: application/json" -d '{"decision": "approved", "actorId": 6}'
```

Status `200` (after the request in the `POST /api/requests` example was added to a new database):

```json
{
  "id": 1,
  "personId": 1,
  "personName": "Asha Verma",
  "startDate": "2027-01-04",
  "endDate": "2027-01-08",
  "status": "approved",
  "createdAt": "2026-12-24T09:00:00Z",
  "days": 5
}
```

## POST /api/requests/&lt;id&gt;/cancel

A person cancels their own pending request. The request is kept with the status `cancelled`: it no longer blocks a new request for its days and is not shown on the calendar. It cannot be answered, and a cancellation cannot be undone.

**Request fields:**

| Field | Where | Required | Meaning |
|---|---|---|---|
| `id` | path | yes | id of the request |
| `actorId` | body | yes | id of the person whose request it is; a number, the string `"1"` is refused |

The body is a JSON object, and the `Content-Type` header must be `application/json` (parameters such as a charset are allowed). Other fields in the object are ignored.

**Response fields** (200): the updated [request object](#the-request-object).

**Errors:**

The causes are checked in the order below. Only the first failure is reported.

| Status | Message | Cause |
|---|---|---|
| 413 | `The request body is too large` | the body is over 16384 bytes |
| 415 | `The content type must be application/json` | the `Content-Type` header is missing or names another type |
| 404 | `No such request` | `<id>` is not a positive whole number |
| 400 | `The body must be JSON` | the body is not valid JSON; an empty body counts |
| 400 | `The body must be a JSON object` | the JSON is not an object, for example an array, a number or `null` |
| 400 | `actorId must be a positive whole number` | `actorId` is missing, is not a number, or is not a positive whole number |
| 404 | `No such request` | no request has that id |
| 403 | `You can only cancel your own request` | the request belongs to someone else, whatever the role of `actorId`; an id that no person has owns no request |
| 409 | `Only a pending request can be cancelled` | the request is approved, declined or already cancelled |
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl -X POST http://127.0.0.1:3000/api/requests/1/cancel -H "Content-Type: application/json" -d '{"actorId": 1}'
```

Status `200` (after the request in the `POST /api/requests` example was added to a new database):

```json
{
  "id": 1,
  "personId": 1,
  "personName": "Asha Verma",
  "startDate": "2027-01-04",
  "endDate": "2027-01-08",
  "dayPart": null,
  "note": "Moving house",
  "status": "cancelled",
  "createdAt": "2026-12-24T09:00:00Z",
  "days": 5
}
```

## GET /leave.ics

Every pending and approved leave request, of all people, as an iCalendar (RFC 5545) file for calendar programs, ordered by `startDate`, then `id`. Declined and cancelled requests are left out, and events carry no `STATUS`. The success body is not JSON.

**Request fields:** none. A query string is ignored.

**Response** (200, `text/calendar; charset=utf-8`): one `VCALENDAR` with one all-day `VEVENT` per such request. Lines end with CRLF, and a line longer than 75 octets is folded onto further lines that start with a space. With no such requests the calendar holds no event.

| Property | Meaning |
|---|---|
| `UID` | `leave-<id>@leave-planner`, from the id of the request |
| `DTSTAMP` | time the request was created, in UTC |
| `DTSTART;VALUE=DATE` | first day of leave |
| `DTEND;VALUE=DATE` | the day after the last day of leave (not included, as iCalendar has it) |
| `DURATION` | instead of `DTEND` when the last day is `9999-12-31`: the number of calendar days |
| `SUMMARY` | name of the person, followed for half a day by `, morning` or `, afternoon` (the event is still all-day), with `\`, `;`, `,` and line breaks escaped; other control characters except tab are left out |

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 500 | `Something went wrong` | unexpected failure |

**Example**

```
curl http://127.0.0.1:3000/leave.ics
```

Status `200` (after the request in the `POST /api/requests` example was added to a new database):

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
| `version` | string | the `version` field of the app's `package.json`, read when the server starts |
| `schema` | number | the number of the newest migration recorded in the database, `0` when none is; read when the server starts |

**Errors:** none of its own.

**Example**

```
curl http://127.0.0.1:3000/health
```

Status `200`:

```json
{ "ok": true, "version": "0.1.0", "schema": 7 }
```
