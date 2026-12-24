# Offer the leave as a calendar feed (issue-45, #45)

## Problem

People want to see leave in their own calendar program. The planner only shows it on its own pages and as JSON.

## Goals

- One URL, `GET /leave.ics`, gives every pending and approved leave request as an iCalendar (RFC 5545) file that calendar programs can read.

## Non-goals

- Subscriptions per person (no per-person or filtered feed).
- A link or button on the HTML pages.
- Sign-in, tokens or any other access control.
- Holidays, time zones, reminders, recurrence, or splitting a request around weekends.

## Design

- A new pure function in `src/leave/` (for example `toCalendar(requests)`) turns the list of requests into the iCalendar text. It has no database or HTTP access.
- `src/web/app.ts` gets a `GET /leave.ics` route that calls it with `store.listRequests()`, without the declined and cancelled requests, and answers 200 with `Content-Type: text/calendar; charset=utf-8`. A query string is ignored.
- Calendar: `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID` naming the leave planner, one `VEVENT` per request in the order of the list, `END:VCALENDAR`. Every line, the last one included, ends with CRLF.
- Event properties:
  - `UID`: built from the request id (for example `leave-7@leave-planner`), so it is the same on every read.
  - `DTSTAMP`: the request's creation time in the form `YYYYMMDDTHHMMSSZ`.
  - `DTSTART;VALUE=DATE`: the first day of leave, `YYYYMMDD`.
  - `DTEND;VALUE=DATE`: the day after the last day of leave, computed in UTC.
  - `SUMMARY`: the person's name, followed for half a day by `, morning` or `, afternoon`, escaped. The event stays all-day.
  - No `STATUS`.
- Escaping of the title: backslash becomes `\\`, semicolon `\;`, comma `\,`, and each line break (CRLF, CR or LF) becomes the two characters `\n`. Backslash is handled first so that it is not escaped twice. Other control characters except tab are removed, as iCalendar text may not hold them.
- Folding: a content line longer than 75 octets of UTF-8, not counting CRLF, is split into lines of at most 75 octets. Each continuation line starts with one space, which counts towards the 75. A split never falls inside a multi-byte character.
- The last date the app accepts, `9999-12-31`, has no next day in the four-digit date form. An event ending on it carries `DURATION:P<n>D` (n calendar days, both ends counted) instead of `DTEND`.
- Documentation: add the route to the table in `README.md` and describe it in `docs/api.md`, including that its success body is not JSON.
- No schema change, migration or new dependency.

## Alternatives

- An iCalendar library: handles escaping and folding, but adds a dependency for a small, well-defined output.
- Building the text inside the route: fewer files, but escaping and folding are easier to test as a pure function.
- `DURATION` for every event: avoids date arithmetic, but the ticket speaks of the end date that is not included, so `DTEND` is the normal form.

## Acceptance criteria

1. `GET /leave.ics` answers 200 with `Content-Type: text/calendar; charset=utf-8`, and the body starts with `BEGIN:VCALENDAR`, holds `VERSION:2.0` and a `PRODID`, ends with `END:VCALENDAR`, and uses CRLF for every line ending.
2. The body holds exactly one `VEVENT` for each stored pending or approved request, of all people, and none for a declined or cancelled one, each with a `UID` unique among the events and unchanged between two reads, and a `DTSTAMP` equal to the request's creation time. No event has a `STATUS`.
3. Each event is all-day, its `DTSTART;VALUE=DATE` is the request's start date and its `SUMMARY` (after unfolding and unescaping) is the person's name, followed for half a day by `, morning` or `, afternoon`.
4. `DTEND;VALUE=DATE` is the day after the request's end date, also across a month end, a year end and 29 February.
5. Commas, semicolons and backslashes in a name are escaped with a backslash, and CRLF, CR and LF in a name are written as `\n`, and other control characters except tab are removed, so a name cannot add a property or an event.
6. No physical line is longer than 75 octets without CRLF; longer content lines are folded with a leading space, no multi-byte character is split, and unfolding restores the original line.
7. With no requests the answer is 200 with a calendar that holds no `VEVENT`.
8. A request ending on `9999-12-31` gives an event with `DURATION` covering all its days and no `DTEND`, not a malformed date.
9. `README.md` and `docs/api.md` describe `GET /leave.ics`.

## Risks and rollback

- The feed needs no credentials, so anyone who can reach the server can read names and leave dates. The pages and `GET /api/requests` already show the same data to them. A calendar program may copy the data to its provider.
- Wrong escaping or folding could let a calendar program reject the file or read a name as extra content. Unit tests cover it.
- The server listens on `127.0.0.1` by default, so a calendar service on another machine cannot fetch the URL unless the deployment makes it reachable.
- A `UID` comes from the request id. If the database is recreated, ids repeat and a subscribed program could overwrite old events with new ones.
- A request that is declined or cancelled drops out of the feed. A program that imported it once, rather than subscribing, keeps the event.
- Rollback: revert the change. Nothing is stored or migrated. Calendar programs that already copied events keep them until they are refreshed or removed there.

## Assumptions

- The feed holds pending and approved requests, past ones included. Declined and cancelled requests are left out (decided on the pull request).
- The event title is the name, without the status or the word "leave". For half a day the part follows it, as on the calendar page, for example "Carla Mendes, morning" (decided on the pull request).
- One request is one continuous event, weekends inside it included.
- "Calendar feed" means a file at a fixed URL that can be imported or subscribed to as a whole.
- RFC 5545 expects at least one component in a calendar. With no requests the feed still returns an empty calendar, not an error.

## Open questions

- None. Pending requests get no `STATUS`, declined and cancelled ones are left out, and a half day is named in the title (decided on the pull request).
