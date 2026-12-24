# Better dates (issue-38, #38)

## Problem

The ticket says "The dates on the pages are hard to read." The list of requests (`GET /`) prints each first and last day as stored, `YYYY-MM-DD` (for example `2027-01-04 to 2027-01-08`). A reader has to translate the month number. A request for a single day prints the same date twice. This is the only place a page prints a date as text (`src/web/views.ts`).

## Goals

- Every date a page prints is written as day, short month name and year, without the weekday, for example `4 Jan 2027`.
- A request whose first and last day are the same shows that date once.
- The shown date is the stored calendar date, whatever the time zone or language of the server.

## Non-goals

- The API: its requests, responses and errors stay `YYYY-MM-DD` (the ticket puts the API out of scope).
- The stored data, the rules and the database schema.
- The date fields of the new-request form. The browser draws them in its own format, and their values must stay `YYYY-MM-DD`.
- The wording of validation errors.
- Other languages, a setting for the format, shortening a range of different days (such as `4 to 8 Jan 2027`) and relative words (such as `next week`).

## Design

- A pure function in the web layer (`src/web/`) turns a `YYYY-MM-DD` string into `D Mmm YYYY`:
  - English three-letter month names (`Jan` to `Dec`), fixed in the code, to match the pages' `lang="en"`;
  - the day without a leading zero, the four-digit year always shown, no weekday;
  - the date parts read in UTC, as `src/leave/days.ts` does.
- A value that is not a real ISO date (per `isIsoDate`) is returned unchanged, so the page never shows `Invalid Date`. The page shows such a value as escaped text without a `time` element, since it is not a valid `datetime`.
- The list page renders each shown date as `<time class="date" datetime="2027-01-04">4 Jan 2027</time>`. The text is for the reader; the `datetime` attribute keeps the exact value. Both are escaped.
- When the stored first and last day are equal, the cell holds one such element and no `to`. Otherwise it holds `<first day> to <last day>`.
- The existing `.date { white-space: nowrap; }` rule keeps each date on one line.
- No new dependency, route, setting or migration.

## Alternatives

- `Intl.DateTimeFormat` or `toLocaleDateString`: the text depends on the ICU data of the Node build (month abbreviations and punctuation can differ between versions), which makes output and tests less stable. One short list of month names is enough here.
- With the weekday (`Mon 4 Jan 2027`), as the first draft proposed: the requester asked for no weekday.
- Numbers only (`04/01/2027`): read differently by British and American readers.
- Formatting in the browser with a script: the pages have no scripts, and this would add one for a server-side task.

## Acceptance criteria

1. On `GET /`, a request from 2027-01-04 to 2027-01-08 shows `4 Jan 2027 to 8 Jan 2027`, with no weekday.
2. On `GET /`, a request whose first and last day are both 2027-01-04 shows `4 Jan 2027` once in its dates cell, without `to`.
3. On `GET /`, the visible text of the dates column contains no `YYYY-MM-DD` date for stored valid dates.
4. Each valid date shown on `GET /` is a `time` element with class `date` whose `datetime` attribute is the stored `YYYY-MM-DD` value.
5. The formatter gives the same text when the process time zone is west or east of UTC (for example `America/New_York` and `Pacific/Auckland`).
6. The formatter returns a string that is not a real ISO date unchanged, and the page shows it HTML-escaped.
7. The responses of `GET /api/requests` and `POST /api/requests` still give `startDate` and `endDate` as `YYYY-MM-DD`, both of them also for a single day.
8. The new-request form keeps `input type="date"` fields, and after a refused submission their values are the submitted `YYYY-MM-DD` strings.

## Risks and rollback

- Longer date text can widen the dates column, and on a narrow page the two dates may wrap onto two lines. This is judged from the CSS; a browser check is part of review where the tools allow it.
- A time zone slip could show the day before or after; reading in UTC and criterion 5 cover this.
- Anything that reads the page text and expects ISO dates would need the `datetime` attribute instead. The existing page test must be updated to assert the visible text: an assertion on the ISO string alone would still pass, because it remains in the attribute.
- Rollback: revert the change. No data or API changes, so nothing else to undo.

## Assumptions

- "Every page that shows a date" means the dates the app prints itself, today only the list of requests. The browser's own date fields on the form are not included, because the page cannot set their format.
- "Both dates are the same day" means the first and last day of one request are equal.

## Open questions

None
