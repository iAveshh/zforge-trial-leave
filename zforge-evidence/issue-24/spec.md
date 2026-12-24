# Add a page for each person (issue-24, #24)

## Problem

No page shows one person's leave. The list at `GET /` mixes everyone's requests.

## Goals

- A page per person at `GET /people/<id>` with their name, role and leave requests, newest start date first.
- Names on the list page link to that page.
- An unknown person gets a 404 page.

## Non-goals

- Editing people.
- Adding, changing or approving requests from the person page.
- Changes to the JSON API, the database schema or the demo sign-in.

## Design

Repository type: a server-rendered web app on `node:http` with SQLite. No new dependency and no migration.

### Route (`src/web/app.ts`)

- `GET /people/<segment>`, where `<segment>` is one non-empty path segment. A query string is ignored, as on the other routes.
- The id is read with the existing `toId` (digits, no leading zero) and looked up with `store.getPerson`.
- Found: status 200 with the person page, built from `store.listRequests({ personId })`.
- Not found, including a segment that is not an id (`abc`, `0`, `01`, `1.5`): status 404 with an HTML page.
- Other paths and methods (`/people`, `/people/`, `/people/1/`, `/people/1/x`, `POST /people/1`) keep today's plain-text `Not found`.

### Pages (`src/web/views.ts`)

- Person page: the page title and heading are the person's name; the body shows the role (`employee` or `manager`) and a table with Dates, Days and Status. There is no Name column.
- Order: start date descending. Requests with the same start date show the one added last first. This is the reverse of the order the store already returns, so the SQL and the order of `GET /` and the API stay as they are.
- A person with no requests sees `No leave requests yet.`
- 404 page: the usual layout with its header, a heading such as `Person not found` and a link back to the list. It does not repeat the requested path.
- List page: each name in the table links to `/people/<personId>`.

### Layout, escaping and docs

- Both new pages use `page()`, so the header and the "Acting as" picker work as elsewhere. The picker keeps showing who is acted as, not whose page is open; switching still goes to `/`.
- Names and every other stored value are escaped with `escapeHtml`; `page()` already escapes the title.
- A very long name must wrap in the heading on a narrow (375 pixel) screen (`src/web/html.ts` styles).
- The route table in `README.md` gets `GET /people/<id>`.

## Alternatives

- A filter on the list page (`/?personId=`): rejected, the ticket asks for `GET /people/<id>`.
- A new store query ordered descending: not needed for the small lists here; reversing the existing result keeps all SQL unchanged.
- The plain-text 404 for unknown people: rejected, the ticket asks for a 404 page.

## Acceptance criteria

1. `GET /people/<id>` for an existing person answers 200 with an HTML page showing that person's name and role.
2. That page lists all of that person's requests, each with its dates, days and status, and no other person's requests.
3. The requests are ordered by start date, newest first; for equal start dates the one added last comes first.
4. The page of a person with no requests answers 200 and says `No leave requests yet.`
5. On `GET /`, each name in the request table is a link to `/people/<id>` of that person.
6. `GET /people/<segment>` for an unknown id or a segment that is not an id answers 404 with an HTML page that says the person was not found and links to `/`.
7. A name holding HTML is shown as text on the person page (title and heading) and inside the link on the list page.
8. The order of requests on `GET /` and in `GET /api/requests` is unchanged.
9. `GET /people`, `GET /people/`, `GET /people/1/`, `GET /people/1/x` and `POST /people/1` answer the plain-text 404.

## Risks and rollback

- Unescaped names would allow script injection; criterion 7 and its tests cover this.
- The page shows a person's leave to anyone who can reach the server. `GET /` and the API already do, and the sign-in is a documented demo.
- No data or schema change. Rollback is reverting the pull request.

## Assumptions

- "The list page" means the request table at `GET /`, not the options in the "Acting as" picker.
- "Requests" means all of the person's requests, past and future, whatever their status.
- Requests with the same start date show the one added last first; the ticket does not say.
- A `/people/` segment that is not a valid id counts as an unknown person.

## Open questions

None
