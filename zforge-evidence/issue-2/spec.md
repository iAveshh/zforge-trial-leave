# Do not count public holidays as leave days (issue-2, #2)

## Problem

A leave request counts every weekday from its first to its last day. When a public holiday falls on a weekday inside the period, the person is charged a leave day for it.

## Goals

- Public holidays inside a request are not counted as leave days.
- The app has one fixed list of public holidays in code, each with a date and a name.
- The new request page shows the coming holidays, so people can plan around them.
- The list page, the API and the check on a new request use the same count.

## Non-goals

- Holidays per country or office.
- Adding or editing holidays in the app, or through configuration or the database.
- Half days.
- A holidays API endpoint.
- Moving a holiday that falls on a weekend to a weekday.

## Design

This is a TypeScript web app (server-rendered HTML, JSON API, SQLite). No database, migration, dependency or route changes.

### Holiday list

A new file `src/leave/holidays.ts` holds a read-only list of `{ date, name }`, in date order:

| Date | Name |
|---|---|
| 2027-01-01 | New Year's Day |
| 2027-01-26 | Republic Day |
| 2027-03-26 | Good Friday |
| 2027-12-24 | Christmas holiday |

It also holds a plain function that returns the holidays on or after a given ISO date.

### Count

`countLeaveDays(start, end)` in `src/leave/days.ts` stays the only count. A day counts when it is Monday to Friday and its ISO date (UTC) is not in the list. The function takes the list as an optional argument that defaults to the fixed list, so that a holiday on a weekend can be tested (none of the four starting dates is on a weekend).

Both existing callers then follow with no logic of their own: `checkRequest` (which keeps the message "The period has no working day" when the count is 0) and `toRequest` in the store, which supplies `days` to the list page and to both API responses.

The count is worked out when a request is read, not stored. Requests already saved therefore show the new count at once.

### New request page

Below the form, the page shows a "Coming public holidays" section: every listed holiday dated today (UTC) or later, in date order, each with its date and name. When none is left, the section says that no coming holidays are listed. The section also appears when the form is shown again with an error. The page function receives today's date as an argument, so tests do not depend on the clock. Names are HTML-escaped, and the section must fit a 375 pixel wide page.

### Documentation

The README sentence about how a request is counted says that listed public holidays are not counted, and names the file that holds the list.

## Alternatives

- Holidays in a database table with a migration: rejected, since the ticket asks for a fixed list in code and puts editing out of scope.
- An external holiday service or a holiday library: rejected, since it adds a dependency or network calls, and the ticket defines the list.
- Storing the day count with each request: rejected, since it needs a migration and lets the list page and the check drift apart. It would keep old counts unchanged, which the ticket does not ask for.
- Subtracting holidays separately in each caller: rejected, since one shared count is what keeps the three places equal.

## Acceptance criteria

1. The code has one fixed list of public holidays, each with a date and a name, containing 2027-01-01 New Year's Day, 2027-01-26 Republic Day, 2027-03-26 Good Friday and 2027-12-24 Christmas holiday.
2. A request from 2027-01-25 to 2027-01-29 counts 4 days.
3. A holiday that falls on a Saturday or Sunday does not change the count of a period that includes it.
4. A request whose period holds only weekend days and holidays (for example 2027-01-01 to 2027-01-03) is refused, on the form and through the API, with the message "The period has no working day", and nothing is saved.
5. The new request page shows the date and name of each listed holiday dated today (UTC) or later, in date order, and no holiday dated before today, also when the form is shown again with an error. When none is left, it says that no coming holidays are listed.
6. For the same request, the list page, `GET /api/requests` and the response of `POST /api/requests` report the same day count, with holidays not counted.

## Risks and rollback

- Saved requests that include a listed holiday show one day less per holiday after the change. A saved request made only of holidays and weekend days would show 0 days; it is kept and still listed.
- The list covers 2027 only. Holidays in other years are counted as leave days until someone adds them in code.
- A wrong date in the list gives wrong counts; tests check the four entries, and correcting one is a code change.
- "Today" is the UTC date, so near midnight a user in another time zone may see a holiday drop off, or stay, some hours early or late.
- Rollback: revert the pull request. No data or schema changes, so old counts return as they were.

## Assumptions

- The list holds exactly the four dates in the ticket for now; "starts with" means more can be added in code later.
- "Coming holidays" means all listed holidays from today on, including today, with no limit on how many.
- Applying the new count to requests already saved is intended.

## Open questions

None
