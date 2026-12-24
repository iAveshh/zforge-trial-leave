# The start page explains what to do when the list is empty (issue-31, #31)

## Problem

A first-time user reported seeing "only a table head" on the start page and found the app looked broken. The ticket asks that the start page explain what to do when nobody has asked for leave.

The code on the default branch does not render a table head for an empty list: `requestListPage` in `src/web/views.ts` shows only the sentence "No leave requests yet." (read from the code, not reproduced in a running app). That sentence states that the list is empty but not what to do next, so the acceptance criterion is not met either way.

## Goals

- When there are no leave requests, the start page says so and tells the reader how to ask for leave.

## Non-goals

- Any change to the page when there is at least one request.
- Any change to the header, the "Acting as" picker, the new request form, styles, the API or the database.
- Anything else (the ticket puts it out of scope).

## Design

Change only the empty branch of `requestListPage` in `src/web/views.ts`. It renders, with no table:

- "No leave requests yet."
- "To ask for leave, check that your name is shown under "Acting as" at the top (if not, choose it and press Switch), then add a new request." The words "add a new request" are a link to `/requests/new`.

The text is fixed HTML with no user input, so nothing new needs escaping. "Empty" means the whole list is empty: the start page shows everyone's requests, so it does not depend on who is acting.

Tests in `test/app.test.ts`, written first:

- with an empty store, `GET /` contains the message, the instruction about "Acting as" and the link inside `<main>`, and no `<table>`;
- with one request, `GET /` contains the table and not the instruction.

The header already links to `/requests/new`, so a test must check the link within `<main>`.

## Alternatives

- Show the table head with one row holding the message: rejected, because a table with no data is what the report calls broken.
- Show the new request form on the start page when the list is empty: rejected, because it is a larger change than asked and duplicates `/requests/new`.
- Keep the sentence and add only a link: rejected, because a first-time user also needs to know that the request is made for the person under "Acting as", which defaults to the first person in the list.

## Acceptance criteria

1. With no leave requests, `GET /` answers 200 and its main content says "No leave requests yet."
2. With no leave requests, the main content of `GET /` contains a link to `/requests/new`.
3. With no leave requests, the main content of `GET /` tells the reader to check the name under "Acting as", and to choose it and press Switch if it is not theirs.
4. With no leave requests, `GET /` contains no table.
5. With at least one leave request, `GET /` shows the table as before and not the empty-list instruction.

## Risks and rollback

The risk is small: fixed text in one branch of one page. No data, schema, API or configuration changes. A test or client matching the old page exactly would still find the first sentence. Rollback is reverting the commit.

## Assumptions

- The criterion means the list has no requests from anyone.
- English wording as above is acceptable.
- The reported "only a table head" needs no separate fix, since the current code renders no table for an empty list.

## Open questions

- Which version did the reporter see? If it was a running copy that does show a table head, it differs from the default branch and should be checked.
