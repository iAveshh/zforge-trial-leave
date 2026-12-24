# Add the type to the CSV export (issue-36, #36)

## Problem

Payroll needs to know which leave is sick leave. Every request has a type (`holiday`, `sick` or `other`), but the downloaded `leave.csv` leaves it out.

## Goals

- `leave.csv` says the type of each request, in a column `Type` after `Days`.
- The other columns keep their order.

## Non-goals

- Filters of any kind, including exporting only sick leave.
- Other new columns, such as part of the day or the note.
- Changes to the pages, the JSON API, the database or who can download the file.

## Design

Change `requestsCsv` in `src/web/csv.ts`:

- The header row becomes `Name,First day,Last day,Days,Type,Status`.
- Each row gets the request's `type` between the number of days and the status. The value is written as stored (`holiday`, `sick` or `other`), the same words the API uses. It goes through the same quoting as the other plain columns.

The route `GET /export.csv`, its `from` and `to` parameters, the file name, the byte order mark, the line endings, the row order and the protection of names against spreadsheet formulas stay as they are.

The README paragraph about the export names the new column and its three values. The expected header and rows in `test/csv.test.ts` and `test/app.test.ts` are updated, with tests written first. The tests cover all three types, not only the `holiday` of the current fixture.

## Alternatives

- Capitalised or translated labels (`Sick`): not chosen, because the pages and the API already use the stored words.
- A yes/no column for sick leave only: not chosen, because the ticket asks for a column `Type`.
- `Type` as the last column: not chosen, because the ticket places it after `Days`.

## Acceptance criteria

1. The header row of `leave.csv` is `Name,First day,Last day,Days,Type,Status`.
2. The row of a request of type `holiday`, `sick` or `other` holds exactly that word in the `Type` column.
3. `Name`, `First day`, `Last day`, `Days` and `Status` keep their relative order and hold the same values as before.
4. An export with no matching requests holds only the new header row.
5. The README description of the export names the `Type` column and its values.

## Risks and rollback

- `Status` moves from the fifth to the sixth column. Anything that reads the file by column position, such as a payroll import or a spreadsheet formula, has to be adjusted. Reading by header name is not affected.
- The file will show who was on sick leave, which is health information. The type is already shown on the requests page and in the API, and the demo sign-in does not restrict the export, but a downloaded file is easy to pass on. Share it only with those who need it.
- Rollback: revert the change. There is no database migration or stored data to undo.

## Assumptions

- The values are `holiday`, `sick` and `other`, in lower case as stored.
- Payroll's use of the file does not depend on `Status` being the fifth column.

## Open questions

None
