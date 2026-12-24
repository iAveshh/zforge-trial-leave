# Show the list in pages of 50 (issue-33, #33)

## Problem

The list page (`GET /`) renders every leave request in one table. With many requests the page gets very long.

## Goals

- The list page shows at most 50 requests at a time.
- A reader can move to the next and the previous page through links that use `?page=`.
- Bad page numbers are answered clearly.

## Non-goals

- Choosing the page size.
- Paging the JSON API: `GET /api/requests` keeps returning all requests.
- Changing the sort order, adding filters or search, or jumping to a numbered page.

## Design

Repository type: a Node web app serving HTML and a JSON API over SQLite. No schema change, migration, new setting or new dependency.

**Route (`src/web/app.ts`).** `GET /` reads `page` from the query string.

- No `page` parameter means page 1.
- The value must be a positive whole number written in digits, the same rule the app already uses for ids. Anything else (`0`, `-1`, `abc`, `1.5`, an empty value) gets status 400 with a short plain-text message.
- A valid number of any size is accepted. A page after the last one answers 200. A very large number must not reach SQLite as an offset or cause a 500.

**Store (`src/db/store.ts`).** Add a way to count the requests and to read one slice of them with `LIMIT` and `OFFSET` as bound parameters, in the existing order (start date, then id). `listRequests` stays as it is for the API.

**View (`src/web/views.ts`).** The page size is a fixed constant of 50. The last page is the count divided by 50, rounded up, and at least 1. Below the table:

| Case | Content |
|---|---|
| Page 1 of several | link "Next page" to `/?page=2` |
| A middle page | links "Previous page" and "Next page" |
| The last page of several | link "Previous page" |
| Only one page | no paging links |
| No requests, page 1 | the current "No leave requests yet." text, no links |
| A page after the last one | no table, a text saying the page has no requests, and a link back to the last page |

The links sit in their own labelled `nav` element, apart from the header navigation. The header, the person picker and the page title stay as they are.

**Documentation.** The routes table in `README.md` mentions `?page=` on `GET /`.

**Tests.** Cover 0, 50, 51 and more than 100 requests, the order across a page boundary, each bad value, pages after the last one (including page 2 with no requests, and a very large number), and that the API returns more than 50 requests.

## Alternatives

- **Slice the full list in memory.** Smaller change, but still reads and converts every request on each page view. Rejected.
- **Cursor paging** (after a given start date and id). Stable while requests are being added, but the ticket asks for `?page=`. Rejected.
- **Redirect a page after the last one to the last page.** The ticket asks for an empty page with a link back. Rejected.

## Acceptance criteria

1. `GET /` with no `page` parameter shows the first 50 requests, or all of them when there are 50 or fewer, ordered by start date and then id.
2. `GET /?page=N`, for N from 1 to the last page, shows at most 50 requests, continuing the same order, so that every request appears on exactly one page while the data does not change.
3. A page that has a following page links to it with `/?page=N+1`, and the last page has no next link.
4. A page from 2 to the last page links to the previous one with `/?page=N-1`, and page 1 has no previous link.
5. `GET /` answers 400 when `page` is below 1 or not a whole number in digits, for example `0`, `-1`, `abc`, `1.5` or empty.
6. A page after the last one, however large the number, answers 200 with no requests and a link back to the last page (page 1 when there are no requests).
7. `GET /api/requests`, with or without `personId`, still returns all matching requests when there are more than 50.

## Risks and rollback

- **Where a new request shows up.** The list is ordered by start date, oldest first, and saving a request redirects to `/`. With more than 50 requests, a new one may not be on page 1, so the person may think it was not saved. The order is unchanged by this ticket.
- **Old requests fill page 1.** For the same reason, upcoming leave can move to later pages as history grows, and there is no link to jump to the end.
- **Changes while paging.** A request added between two page views can shift rows, so one row may be seen twice.
- **Input handling.** `page` is user input. It is validated, passed to SQL only as a bound parameter, and not echoed into the error message.
- **Tier.** Medium, as given. No migration or protected path is touched.
- **Rollback.** Revert the pull request. No data changes.

## Assumptions

- "The list page" is `GET /`.
- The sort order stays as it is.
- "A link back" means a link to the last page that exists.
- "Not a number" includes decimals, signs, spaces, exponent forms and leading zeros such as `01`.
- The 400 answer is plain text, like the app's other refused input on form routes.
- If `page` is given more than once, the first value counts.
- Other query parameters on `GET /` are ignored.

## Open questions

- After saving a request, should the app go to the page that holds it, or should the list show the newest or upcoming leave first? This spec keeps the current redirect and order.
