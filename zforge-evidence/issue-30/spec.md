# Say so when there are no requests yet (issue-30, #30)

## Problem
The ticket says a new user sees an empty table and thinks the page is broken. In the current code the list page (`requestListPage` in `src/web/views.ts`) already shows "No leave requests yet." instead of a table when there are no requests. What is missing is the link to the new request form in that place: the only link to the form is in the header navigation. No test covers the empty state.

## Goals
- With no requests, the list page says so and, right there, links to the new request form.
- The empty state is covered by tests.

## Non-goals
- Other pages (the ticket puts them out of scope).
- The header navigation, the JSON API, the database and the styles.
- Any change to the list page when there are requests.

## Design
In `requestListPage`, replace the empty-state body with:

`<p>No leave requests yet. <a href="/requests/new">Add a new request</a>.</p>`

The existing sentence stays. The markup is static, so nothing new needs escaping, and the existing link style applies. The condition stays `requests.length === 0`; the list page passes all requests, so "empty" means nobody has any.

Tests in `test/app.test.ts`: with an empty store, `GET /` answers 200, holds the sentence and the link inside the page's main content (the header also links to the form, so a test for the address alone would prove nothing) and holds no table. With one request, the table is shown and the sentence is not.

## Alternatives
- Keep the sentence only and rely on the header link: does not meet the acceptance criterion.
- Keep the table with one "no requests" row: the ticket asks for the sentence and link in place of the table.

## Acceptance criteria
1. With no requests, `GET /` shows the sentence "No leave requests yet." and no table.
2. With no requests, the main content of `GET /` has a link to `/requests/new`.
3. With at least one request, `GET /` shows the table and neither the sentence nor the link in the main content.

## Risks and rollback
Very small risk: one string in one page. No data, API or schema change. Rollback is reverting the commit.

## Assumptions
- "The list page" is `GET /`.
- The existing sentence is kept; the link text "Add a new request" is our choice.
- The header navigation link stays as it is.

## Open questions
None
