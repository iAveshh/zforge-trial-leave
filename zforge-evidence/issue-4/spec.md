# Export leave requests as CSV (issue-4, #4)

## Problem

The person who does payroll types the leave requests into a spreadsheet by hand. The app shows them only as an HTML page and as JSON.

## Goals

- Download the leave requests as a CSV file, all of them or those that overlap a period.
- The file opens correctly in a spreadsheet, and a name cannot run as a formula.
- The list page links to the export.

## Non-goals

- Excel files, choosing the columns, and half days.
- Date fields or a period picker on the list page. The period is given in the address.
- Sign-in or access control. The sign-in stays the demo described in the README.
- Database changes: no migration.

## Design

### Route

`GET /export.csv?from=YYYY-MM-DD&to=YYYY-MM-DD`, both parameters optional and independent.

- `from` alone keeps requests whose last day is on or after `from`. `to` alone keeps requests whose first day is on or before `to`. Both together keep requests that meet both conditions, so a request that touches either end day is included.
- A parameter that is present must be a real date (`isIsoDate`), so `from=` with no value is refused, as `personId=` is today. `to` may equal `from` and must not be before it. The period has no length limit.
- A refusal is status 400, `text/plain`, with one of: `from must be a real date as YYYY-MM-DD`, `to must be a real date as YYYY-MM-DD`, `to must not be before from`. No file is sent.
- A success is status 200 with `content-type: text/csv; charset=utf-8` and `content-disposition: attachment; filename="leave.csv"`. The name is always `leave.csv`.

### File

- UTF-8 with a byte order mark, so that Excel reads non-English names correctly. Lines end with CRLF, including the last one.
- Header row: `Name,First day,Last day,Days,Status`.
- One row per request, in the order of the list page (first day, then id). Dates are `YYYY-MM-DD`. Days is the existing Monday-to-Friday count of the whole request. All statuses are included.
- With no matching request the file holds the header row only.

### Names

In this order:

1. A name that starts with `=`, `+`, `-`, `@`, a tab, a carriage return or a line feed gets a single quote (`'`) in front.
2. The name is always put in double quotes, and each double quote inside it is doubled. Commas and line breaks stay inside the field.

The other columns are dates, a number and a status that only the app sets; they are quoted only if they hold a comma, a quote or a line break.

### Code

- `src/leave/rules.ts`: a function that checks the period and throws `ValidationError`.
- `src/db/store.ts`: `listRequests` also takes `from` and `to`, applied in SQL with bound parameters. Existing callers behave as before.
- `src/web/csv.ts` (new): a plain function that turns requests into the file text.
- `src/web/app.ts`: the route. It catches `ValidationError` and answers 400, since an uncaught one becomes a 500.
- `src/web/views.ts`: a "Download CSV" link to `/export.csv` on the list page, also when there are no requests.
- `README.md`: the route, its parameters and the two behaviours a reader may not expect (the added `'` and the whole-request day count).

## Alternatives

- Filter the period in JavaScript after reading all rows: less code in the store, but the README keeps the SQL and data selection in `src/db/`.
- A CSV library: the app has no runtime dependency, and writing five columns needs a few lines.
- Count only the days inside the period: the ticket asks for requests that overlap a period and one row per request with its days, so the dates and count stay those of the request. See Open questions.
- Put a tab in front of a risky name instead of `'`: spreadsheets treat it less consistently, and it is harder to see.
- Refuse such names when they are stored: it would not cover names already stored, and the app has no way to add people.

## Acceptance criteria

1. `GET /export.csv` answers 200 with content type `text/csv; charset=utf-8` and a content disposition of attachment with file name `leave.csv`.
2. The file starts with a byte order mark and the header row `Name,First day,Last day,Days,Status`, followed by one row per request with its name, first day, last day, days and status, ordered by first day then id, each line ending in CRLF.
3. With no matching request the file holds only the header row.
4. With `from` and `to` the file holds exactly the requests that have at least one calendar day in that period, including those that only touch `from` or `to`, and those that start before it or end after it.
5. With only `from` the file holds the requests whose last day is on or after it; with only `to`, those whose first day is on or before it.
6. A `from` or `to` that is empty, not in `YYYY-MM-DD` form or not a real date (for example `2027-02-30`) is answered with status 400 and a message that names the parameter.
7. A `to` before `from` is answered with status 400 and the message `to must not be before from`; a `to` equal to `from` is accepted.
8. A name with a comma, a double quote or a line break reads back as one field holding that name when the file is parsed as CSV.
9. A name that starts with `=`, `+`, `-`, `@`, a tab, a carriage return or a line feed is written with a `'` in front.
10. The list page holds a link to `/export.csv`, both with and without requests.

## Risks and rollback

- Formula injection: a spreadsheet may run a cell as a formula. The `'` prefix and the quoting guard against it. The `'` can show in the cell, and another program reading the file gets it as part of the name. The guard is tested on the file text; nobody opens the file in a spreadsheet as part of the run.
- Spreadsheets set to a semicolon list separator (common where the decimal mark is a comma) may not split a double-clicked comma file into columns. Importing the file with comma as the separator avoids this. A `;` inside a name is expected to stay in its field, because the name is the first column and quoted.
- A spreadsheet that saves the file again may drop the protection, so the saved copy could run such a name as a formula when reopened.
- Testing note: decoding a response as text strips the byte order mark, so its test must read the raw bytes.
- Double counting in payroll: a request that crosses the edge of the period shows all its days, and appears in the export of both neighbouring periods.
- Access: anyone who can reach the server can download all names and dates. The list page and `GET /api/requests` already show the same data.
- The repository is a web app with SQLite; this change only reads data and has no migration.
- Rollback: revert the pull request. No data has to be undone.

## Assumptions

- The column titles are those in the header row above, in English.
- All requests are exported whatever their status; payroll reads the status column.
- Days means the count for the whole request, also when a period cuts it.
- The person doing payroll opens the file in a spreadsheet that reads comma-separated UTF-8.
- The export is for everyone who can use the app, not only the manager.

## Open questions

- Should Days count only the days inside `from` to `to`? As specified it counts the whole request, so monthly totals can count a request twice.
- Does the payroll spreadsheet expect semicolons instead of commas?
