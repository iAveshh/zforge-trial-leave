# Better dates (issue-38, #38)

## Problem

The ticket says "The dates on the pages are hard to read." The list of requests (`GET /`) prints each first and last day as stored, `YYYY-MM-DD` (for example `2027-01-04 to 2027-01-08`). A reader has to translate the month number and cannot see which weekday it is, although only Monday to Friday count as leave. This is the only place a page prints a date as text (`src/web/views.ts`).

## Goals

- Dates in the list of requests are written with the weekday, the day, the month name and the year, for example `Mon 4 Jan 2027`.
- The shown date is the stored calendar date, whatever the time zone or language of the server.

## Non-goals

- The API: its requests, responses and errors stay `YYYY-MM-DD` (the ticket puts the API out of scope).
- The stored data, the rules and the database schema.
- The date fields of the new-request form. The browser draws them in its own format, and their values must stay `YYYY-MM-DD`.
- The wording of validation errors.
- Other languages, a setting for the format, shortened ranges (such as `4 to 8 Jan 2027`) and relative words (such as `next week`).

## Design

- A pure function in the web layer (`src/web/`) turns a `YYYY-MM-DD` string into `Ddd D Mmm YYYY`:
  - English three-letter weekday (`Mon` to `Sun`) and month (`Jan` to `Dec`) names, fixed in the code, to match the pages' `lang="en"`;
  - the day without a leading zero, the four-digit year always shown;
  - the weekday and the date parts read in UTC, as `src/leave/days.ts` does.
- A value that is not a real ISO date (per `isIsoDate`) is returned unchanged, so the page never shows `Invalid Date`.
- The list page renders each date as `<time class="date" datetime="2027-01-04">Mon 4 Jan 2027</time>`. The text is for the reader; the `datetime` attribute keeps the exact value. Both are escaped.
- The layout stays `<first day> to <last day>`, also when both are the same day. The existing `.date { white-space: nowrap; }` rule keeps each date on one line, so a narrow page breaks only between the two dates.
- No new dependency, route, setting or migration.

## Alternatives

- `Intl.DateTimeFormat` or `toLocaleDateString`: the text depends on the ICU data of the Node build (month abbreviations and punctuation differ between versions), which makes output and tests less stable. Two short name lists are enough here.
- Full names (`Monday 4 January 2027`): clearer still, but too wide for the table on a phone.
- Numbers only (`04/01/2027`): read differently by British and American readers.
- Formatting in the browser with a script: the pages have no scripts, and this would add one for a server-side task.

## Acceptance criteria

1. On `GET /`, a request from 2027-01-04 to 2027-01-08 shows `Mon 4 Jan 2027` to `Fri 8 Jan 2027`.
2. On `GET /`, the visible text of the dates column contains no `YYYY-MM-DD` date for stored valid dates.
3. Each date on `GET /` is a `time` element with class `date` whose `datetime` attribute is the stored `YYYY-MM-DD` value.
4. The formatter gives the same text when the process time zone is west or east of UTC (for example `America/New_York` and `Pacific/Auckland`).
5. The formatter returns a string that is not a real ISO date unchanged, and the page shows it HTML-escaped.
6. The responses of `GET /api/requests` and `POST /api/requests` still give `startDate` and `endDate` as `YYYY-MM-DD`.
7. The new-request form keeps `input type="date"` fields, and after a refused submission their values are the submitted `YYYY-MM-DD` strings.

## Risks and rollback

- Longer date text widens the dates column. On a 375 pixel wide page the two dates wrap onto two lines; this is judged from the CSS and the tests, and a browser check of the whole width is part of review where the tools allow it.
- A time zone slip could show the day before or after; reading in UTC and criterion 4 cover this.
- Anything that reads the page text and expects ISO dates would need the `datetime` attribute instead. The existing page test must be updated to assert the visible text: it would still pass unchanged, because the ISO string remains in the attribute.
- Rollback: revert the change. No data or API changes, so nothing else to undo.

## Assumptions

- "Easier to read" means an unambiguous written date with weekday and month name, in English.
- "The dates on the pages" means the dates the app prints itself, not the browser's own date fields.

## Open questions

- Is `Mon 4 Jan 2027` the wanted format? Without another answer it is used.
