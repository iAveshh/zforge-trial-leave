# Add a report of days per type (issue-35, #35)

## Problem

The owner adds up the days of each leave type per person by hand. The app lists single requests and exports them, but has no totals.

## Goals

- One page, `GET /report?year=YYYY`, showing for each person the days of each type and the total for that year.
- The page is reachable from the header of every page.

## Non-goals

- Charts and downloads.
- A JSON route for the report.
- Filters by person or team, sorting, paging, a year picker or previous and next year links.
- Totals across people.
- Changes to the database, to how days are counted on other pages, to cancelling, or to the public holiday list.

## Design

**Route.** `GET /report` in `src/web/app.ts`, with an entry in `KNOWN_PATHS` so that other methods get 405 with `Allow: GET`.

**Year.** Without `year`, the current year in UTC, read from the injected clock (`now`). A year is exactly four digits (`0000` to `9999`), as in the calendar's `month`. Anything else, including an empty value, gets status 400 with an HTML error page in the manner of the calendar's: a fixed message and a link to `/report`. The typed value is not echoed. When `year` is given more than once, the first value counts, as for `month`.

**Counting**, as a plain function in `src/leave/`:

- Only pending and approved requests count. Declined and cancelled ones do not. The function names the two statuses that count, so any other status is left out.
- Only the days that fall in the year count. A request from December into January is split between the two years.
- Days are counted as elsewhere: Monday to Friday, without the listed public holidays, with `countLeaveDays` on the request's period cut to 1 January through 31 December.
- A half day counts 0.5 when its date is in the year. This follows the stored request's day count shown elsewhere: should its date be added to the holiday list after it was stored, it still counts 0.5.

The requests come from the existing `listRequestsBetween`; no new SQL or migration is needed.

**Cancelling** (ticket 22) is merged into the default branch but was not yet in this pull request's branch when this draft was written. There, a request can have the status `cancelled` and `listRequestsBetween` already leaves such requests out. The report does not rely on that alone: the counting function excludes them by its own rule.

**Page**, in `src/web/views.ts`. The title names the year. A short line says that pending and approved requests are counted and declined and cancelled ones are not. A table has the columns Name, holiday, sick, other (from `LEAVE_TYPES`) and Total. There is one row for every person, in the order of `listPeople` (by id), with zeros for a person with no days. The name links to the person's page and is escaped.

**Header.** A "Report" link to `/report` is added to the navigation in `src/web/html.ts`. The existing navigation already wraps on narrow screens.

**Docs.** A row for the route in the README table of pages.

## Alternatives

- Count approved requests only: the totals would show only agreed leave, but would leave out, for example, sick days nobody has answered yet. The requester chose pending and approved.
- Show approved and pending in separate columns: more complete, but twice the columns, which the ticket does not ask for and which is hard to read on a narrow screen.
- Count a whole request in the year it starts: simpler, but the yearly totals would be wrong for requests across New Year.
- Add up in SQL: the day count depends on weekends and holidays, which are in TypeScript.

## Acceptance criteria

1. `GET /report?year=2027` answers 200 with an HTML table holding one row per person, with that person's days of holiday, sick and other and their total.
2. A person with no counted days in the year (no requests, only declined or cancelled ones, or only ones in other years) is listed with 0 in every column.
3. Pending and approved requests are counted, declined and cancelled requests are not, and the page says so.
4. Weekends and listed public holidays inside a request for whole days are not counted.
5. A request that crosses New Year adds to each year only the counted days that fall in that year.
6. A half-day request adds 0.5 to its type and to the total.
7. `GET /report` without `year` shows the current year in UTC.
8. `year` values that are not exactly four digits, such as an empty value, `27`, `20270`, `abcd` or `2027-01`, get status 400.
9. Every page header has a link to `/report`.
10. A method other than GET on `/report` is answered as on other known paths (405 with `Allow: GET`; `HEAD` and `OPTIONS` get 404).
11. The README table of pages describes the route.
12. The rows are ordered by person id, and each name is HTML-escaped and links to `/people/<id>`.
13. The 400 page is HTML, links to `/report` and does not contain the typed value.

## Risks and rollback

- The default branch has moved on since this branch was made, and changes the same files (`src/web/app.ts`, `src/web/views.ts`, `src/web/html.ts`, README). Merging can conflict. It also limits new requests to 90 calendar days and to a start at most 7 days before today, so tests of the report must stay within these limits or store their data another way.
- Holidays are listed for 2027 only. For other years, including the current year 2026 at the time of writing, a weekday that was a public holiday is counted as a leave day, as everywhere else in the app.
- The report shows sick days per person to anyone who can reach the server. The list and person pages already show each request with its type, and the sign-in is a demo, so no new data is exposed, but it is now summed up.
- The page reads all requests of one year on each call. This is small for a team of this size.
- Rollback: revert the pull request. Nothing stored changes.

## Assumptions

- "Each person" means everyone in the app, also those without any leave.
- Pending requests count along with approved ones (confirmed by the requester in the revision request).
- "Days" are counted days (weekdays without listed holidays, half days as 0.5), not calendar days.
- A four-digit number is a year; no narrower range is wanted.
- Anyone using the app may open the report, not only managers.

## Open questions

None
