# Filter the list page by person (issue-15, #15)

## Problem
The list page (`GET /`) always shows the leave requests of everybody. A reader cannot narrow it to one person, although the JSON API (`GET /api/requests?personId=`) and the store (`listRequests({ personId })`) already can.

## Goals
- `GET /?personId=<id>` shows only that person's requests.
- The list page has a form to choose one person or everybody.
- An unknown person or a value that is not a number gets an error page with the right status.

## Non-goals
- Filters by date.
- Any change to the JSON API, the database schema or the store.
- Remembering the filter (cookie, or after switching "Acting as" or adding a request).

## Design
All changes are in `src/web/` plus tests and the README route table.

**Route (`src/web/app.ts`, `GET /`).** Read `personId` from the query string, as `GET /api/requests` does:

| `personId` | Status | Page |
|---|---|---|
| absent, or empty | 200 | everybody's requests |
| positive whole number of a known person | 200 | that person's requests |
| positive whole number of nobody | 404 | says that no person has that id |
| anything else (`abc`, `-1`, `0`, `1.5`, spaces) | 400 | says that `personId` must be a positive whole number |

The existing `toId` helper checks the value and `store.getPerson` checks that the person exists. A repeated parameter uses the first value, as the API does. Other query parameters are ignored.

**View (`src/web/views.ts`).** Above the list, a `<form method="get" action="/">` with a labelled `<select name="personId">`: "Everybody" (empty value) first, then each person, and a "Show" button. The chosen person is selected. The select has its own `id`, distinct from the header's "Acting as" select (`id="person"`). It reuses the `picker` style, which wraps on narrow screens. It needs no JavaScript.

When a chosen person has no requests, the page says so with their name (escaped) instead of "No leave requests yet."

**Error pages.** They use the normal page layout with the title "Leave requests", the message in the existing `error` style with `role="alert"`, and the filter form with "Everybody" selected, so the reader can recover. They show no list. The rejected non-numeric value is not echoed back.

Filtering is independent of "Acting as": it does not read or set the person acted as, which stays as the header shows it.

## Alternatives
- **Filter in the browser with JavaScript:** rejected; the app has no client script, and the ticket asks for a URL that filters.
- **A separate route such as `/people/2/requests`:** rejected; the ticket names `/?personId=2`.
- **A list of links instead of a form:** rejected; the ticket asks for a form.
- **A non-empty value such as `all` for "Everybody":** rejected; it is not a number, which the ticket says gets 400.

## Acceptance criteria
1. `GET /?personId=2` answers 200 and lists the requests of person 2 only.
2. `GET /` and `GET /?personId=` answer 200 and list the requests of everybody.
3. The list page has a GET form to `/` with a labelled select named `personId` that offers "Everybody" and every person, and a submit button.
4. In that form the person being filtered on is selected; without a filter no person is selected in it.
5. `GET /?personId=99` answers 404 with an HTML page that says no person has that id and lists no requests.
6. `GET /?personId=abc` (and `-1`, `0`, `1.5`) answers 400 with an HTML page that says `personId` must be a positive whole number and lists no requests.
7. The filtered page of a person with no requests says that this person has no leave requests, with the name HTML-escaped.
8. The filter does not change who the reader acts as: the response sets no cookie and the header keeps the person from the cookie selected, also when that person differs from the filtered one.
9. With a repeated `personId` the first value decides, and other query parameters are ignored.
10. The 400 and 404 pages show the message with `role="alert"` and keep the filter form; the 400 page does not contain the rejected value.

## Risks and rollback
- The page now has two selects named `personId` in two forms. They submit separately; distinct ids and labels ("Acting as" and the filter label) keep them apart.
- `GET /` now answers 400 or 404 for a bad `personId`, where it ignored the parameter before. This is what the ticket asks.
- No data or schema change. Rollback is reverting the pull request.

## Assumptions
- An empty `personId` means everybody, because the form's "Everybody" choice submits it. This differs from the API, which answers 400 to an empty value and stays unchanged.
- "Not a number" means not a positive whole number written in digits, the rule the API already uses; so `0`, `-1` and `1.5` get 400.
- The interface text stays in English.

## Open questions
None
