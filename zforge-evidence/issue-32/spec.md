# Mark my own requests on the list page (issue-32, #32)

## Problem
The list page (`GET /`) shows everyone's leave requests in one table, ordered by start date. In a long list it is hard to find your own.

## Goals
- On the list page, the requests of the chosen person carry the word "you" after the name and a different row background.
- Without a chosen person, nothing is marked.

## Non-goals
- Sorting or grouping your own requests first (out of scope in the ticket).
- Filtering the list.
- Changing the JSON API, the database, the header picker or the new-request page.
- Real sign-in. Acting as a person stays a demo feature.

## Design
"Chosen person" means the `act_as` cookie names a person who exists. This differs from the existing "current person", which falls back to the first person when there is no such cookie.

- `src/web/app.ts`: determine the chosen person (a person id, or none) from the cookie. The current person stays the chosen person or else the first one, so the picker and the form submission behave as before.
- `src/web/views.ts`: the list page also receives the chosen person id. A row whose `personId` equals it gets a class on the `<tr>` and, after the escaped name, a space and the word `you` in its own `<span>`. Rows are matched by person id, never by name.
- `src/web/html.ts`: styles give that row a light background that keeps the dark text readable, and keep the word "you" from breaking across lines on a narrow screen. The word is there as text, so the mark does not rely on colour alone.

The row order and the columns do not change. No new dependency and no migration.

## Alternatives
- Mark the requests of the current person, including the fallback to the first person. Rejected: a visitor who chose nobody would see the first person's requests marked, against the second criterion of the ticket.
- Mark in the browser with a script. Rejected: the pages are rendered on the server and have no client script.

## Acceptance criteria
1. With an `act_as` cookie naming an existing person, every row of that person's requests on `GET /` shows the word "you" after the name.
2. Those rows have a background that differs from the other rows.
3. Rows of other people show neither the word "you" nor the different background, including rows of another person with the same name.
4. Without an `act_as` cookie, no row is marked.
5. With an `act_as` cookie that names no existing person (for example `99` or `abc`), no row is marked.
6. The order of the rows is the same with and without a chosen person.

## Risks and rollback
- The header picker shows the first person as selected even when nobody was chosen, while no row is marked. A request sent in that state is saved for the first person, as today, and is not marked until a person is chosen with "Switch".
- The mark is a convenience, not access control: anyone can act as anyone.
- Rollback: revert the pull request. No data or schema changes.

## Assumptions
- "A chosen person" means one picked with "Switch" (the `act_as` cookie), not the default first person.
- "The person you act as" is matched by person id.
- "you" is written in lower case, as in the ticket, with no brackets.
- The exact background colour is left to the build.

## Open questions
None
