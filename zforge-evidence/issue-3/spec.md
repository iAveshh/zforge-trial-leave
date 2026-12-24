# Add a team calendar page (issue-3, #3)

## Problem

The only view of leave is the list of requests on `GET /`, ordered by start date. To learn who is away on a given day, a person has to compare every request's date range by hand.

## Goals

- A calendar page shows one month, with the people who are away on each day.
- A person can move to the previous and the next month, also across a year end.
- The calendar is reachable from the header of every page and is readable on a phone.

## Non-goals

- Changing leave from the calendar.
- A week view, public holidays and half days.
- A JSON API for the calendar.
- Filtering by person, highlighting today, or a month picker.
- Changing where "Switch" (the acting-person picker) leads: it still goes to the list.

## Design

A server-rendered page, like the existing ones, with no client script, no new dependency and no schema change.

**Route** (`src/web/app.ts`): `GET /calendar` with an optional `month` query parameter.

- Without `month`, the page shows the current month in UTC, as all dates in this project are handled. The clock can be passed to `createApp` so tests can fix "today"; the server uses the real time.
- A real month is exactly `YYYY-MM`: four digits for the year, a hyphen, and `01` to `12`. Anything else, including an empty value, is refused with status 400. If `month` is given more than once, the first value counts.
- The refusal is an HTML page with the usual header, the message "Month must be a real month as YYYY-MM, for example 2027-01" and a link to the current month. It does not repeat the rejected value.

**Month rules** (`src/leave/`, plain functions): read a month, give the previous and next month, list the days of a month with their weekday, and say which people are away on each day. All in UTC. Years are `0000` to `9999`; the first month of that range has no previous link and the last has no next link. Years below 100 must not be read as 19xx.

**Data** (`src/db/store.ts`): the store returns the requests that overlap the shown month (start on or before its last day and end on or after its first day), with bound parameters. A request that begins in an earlier month or ends in a later one therefore still shows.

**Who is shown**

- A person is away on a weekday if any of their requests covers that date, both ends included.
- Every request counts whatever its status. Today the only status the app creates is `pending`.
- A person appears once per day even with overlapping requests. Names on a day are in alphabetical order.

**Page** (`src/web/views.ts`, `src/web/html.ts`)

- Heading with the month and year in English, for example "January 2027".
- "Previous month" and "Next month" links to `/calendar?month=YYYY-MM`.
- One list item per day of the month, in date order, with the weekday, the day number and the names. Only the shown month's days appear.
- Saturday and Sunday have their own background and muted text and show no names. Their weekday label keeps the difference readable without colour.
- From a viewport width of `40rem` up, the days lay out as a seven-column grid starting on Monday, with the first day placed under its weekday. Below that the same items stack in one column, one row per day, so full names fit on a 375 pixel screen. The page keeps the existing `40rem` maximum content width.
- The first day's column placement applies only inside the wide-screen media query, so it cannot add columns to the phone layout. Grid columns are `minmax(0, 1fr)` and names wrap anywhere, so a long unbroken name cannot widen the page.
- The month heading is built from a fixed list of English month names and the four-digit year as typed, not from locale date formatting, so early years print correctly.
- "Alphabetical" means `localeCompare` with the `en` locale.
- Every name is escaped.
- The header navigation gets a "Calendar" link next to "Requests" and "New request". It must fit or wrap at 375 pixels.

**Docs**: add `GET /calendar?month=` to the routes table in `README.md`.

## Alternatives

- **A seven-column table at every width.** Familiar, but at 375 pixels each column is about 50 pixels wide, too narrow for names. Rejected.
- **A table that scrolls sideways on phones.** Keeps one layout but hides part of each week. Rejected as hard to read.
- **Initials instead of names.** Fits a grid, but the ticket asks for names.
- **Filtering all requests in memory.** Needs no new query, but reads every request for each month view. A small overlap query is preferred.
- **A client-side calendar library.** Adds a runtime dependency and script to a project that has neither.

## Acceptance criteria

1. `GET /calendar` answers 200 and shows the current month, taken in UTC.
2. `GET /calendar?month=2027-01` answers 200, is headed "January 2027" and lists the 31 days from 1 to 31 January 2027 in order.
3. Each weekday shows the name of every person with a leave request that covers it, including the first and last day of the request, and no one else.
4. A request that crosses the start or end of the shown month shows on its covered weekdays inside that month.
5. A person with overlapping requests appears once on each covered day, and the names on a day are in alphabetical order.
6. Saturdays and Sundays are marked with a distinct style and show no names, also when a request covers them.
7. The page links to the previous and the next month; `2026-12` links forward to `2027-01`, and `2027-01` links back to `2026-12`.
8. `GET /calendar` with `month` set to `2027-13`, `2027-00`, `2027-1`, `january`, `2027-01-01` or an empty value answers 400 with a message that states the expected form `YYYY-MM`.
9. Every HTML page (the request list, the new request form including its error state, the calendar and the calendar's 400 page) has a link to `/calendar` in the header.
10. At 375 pixels wide the calendar shows one day per row with no sideways scrolling; wider screens show a seven-column grid starting on Monday.
11. A name holding HTML is shown as text on the calendar.
12. The page for `0000-01` has no previous link and the page for `9999-12` has no next link.
13. When `month` is given more than once, the first value decides the result.
14. The 400 page links to the current month and does not repeat the rejected value.

## Risks and rollback

- **Readability on a phone** cannot be checked by an automated test alone, and the review tools cannot try a 375 pixel wide page. Tests check the viewport tag, the narrow-screen CSS rule and the markup; a person should look at the page on a phone or a narrow window.
- **Date edges** (month ends, leap years, year ends, very early years) are the likely place for mistakes. They get tests of the plain functions.
- **UTC "current month"**: near midnight at a month end, a person far from UTC may see the neighbouring month by default.
- **Visibility**: the calendar shows names and leave dates to anyone who can reach the server, as the request list already does. The sign-in stays a demo.
- **Repository type**: a web app. No migration, no setting, no new dependency, no deploy change.
- **Rollback**: revert the pull request. No stored data changes.

## Assumptions

- "A leave request that covers it" means any request, whatever its status.
- "Current month" is the month in UTC.
- "Every page" means every HTML page. Plain-text error answers (such as 404) and JSON answers have no header.
- "Readable on a phone" allows a one-column day list instead of a seven-column grid.
- English month and weekday names, weeks starting on Monday.

## Open questions

- If requests can later be declined or cancelled, should the calendar leave them out?
- Should pending requests be marked differently once there are approved ones?
