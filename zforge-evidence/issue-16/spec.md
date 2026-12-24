# Sort the list page by name, start date or days (issue-16, #16)

## Problem

The list of leave requests at `GET /` has one fixed order (start date, then request id). A reader cannot order it by person or by length of leave.

## Goals

- Let a reader order the list page by name, start date or number of days.
- Keep start date as the default order.
- Tell screen reader users which order is in use.

## Non-goals

- Descending order.
- Sorting by status.
- Sorting in the JSON API (`GET /api/requests` keeps its order and ignores `sort`).
- Remembering the chosen order across requests (switching the person acted as returns to the default order).

## Design

- `GET /` reads the `sort` query parameter. Allowed values are `name`, `start` and `days`; without the parameter the order is `start`.
- Any other value, including an empty one, a different letter case or a repeated `sort` parameter, gets status 400 with a short plain-text message, as other refused input on the pages does. The submitted value is not repeated in the answer. This applies also when the list is empty.
- Orders, all ascending:
  - `start`: start date, then request id (the order the store returns today).
  - `name`: person name in English alphabetical order (not by character code, so letter case does not split the list, and names that differ only in letter case count as equal), then start date, then request id.
  - `days`: the counted leave days as a number (2 before 10), then start date, then request id.
- The days count is computed in code, not stored, so the page sorts the list it gets from the store. The sort is stable, which keeps the store's start-date order within ties. The store's SQL, the schema and the API do not change.
- In the table header, `Name`, `Dates` and `Days` become links to `/?sort=name`, `/?sort=start` and `/?sort=days`. `Dates` is the start date column. `Status` stays plain text.
- The header cell of the column in use carries `aria-sort="ascending"`; no other cell carries `aria-sort`. On the default page that is `Dates`.
- The README route table gets the `sort` parameter.

## Alternatives

- Order in SQL: works for name and start date, but not for days, which is not a column; two sorting places would be harder to follow.
- Sort in the browser with a script: the pages have no client script, and the ticket asks for URLs that order the list.
- Ignore an unknown value and show the default: rejected by the ticket, which asks for status 400.

## Acceptance criteria

1. `GET /?sort=name` lists the requests in alphabetical order of person name, ignoring letter case, with equal names ordered by start date.
2. `GET /?sort=start` lists the requests by start date.
3. `GET /?sort=days` lists the requests by number of leave days, fewest first, compared as numbers, with equal counts ordered by start date.
4. `GET /` without `sort` lists the requests by start date.
5. The column titles `Name`, `Dates` and `Days` are links to `/?sort=name`, `/?sort=start` and `/?sort=days`.
6. The header cell of the column in use, and no other, has `aria-sort="ascending"`, including `Dates` on the default page.
7. `GET /` with an unknown, empty, differently cased (`Name`) or repeated `sort` value answers status 400 in plain text, without repeating the value, also when there are no requests.

## Risks and rollback

- Low risk: a read-only change to one page, with no schema, data or API change.
- The query value is user input: it is matched against the fixed list of allowed values and never put into SQL or HTML.
- Existing links to `/` behave as before. A link to `/` with an unrelated query parameter still works.
- Rollback: revert the pull request; there is nothing to migrate back.

## Assumptions

- "Days" means the counted working days shown in the Days column.
- "Start date" is the column titled `Dates`; its title does not change.
- Marking "the present one" with `aria-sort` on the header cell meets the screen reader requirement. No visible mark of the column in use is added, since the ticket does not ask for one.
- An empty or repeated `sort` value counts as unknown.
- An empty list shows no table, so no sort links.

## Open questions

None
