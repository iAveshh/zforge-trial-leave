# Filter requests by team (issue-28, #28)

## Problem

A team lead wants to see their own team only. Each person belongs to one team, but `GET /api/requests` can only be narrowed by `personId`, so the lead has to fetch every request and work out the team of each person from `GET /api/people`.

## Goals

- `GET /api/requests?team=<name>` returns the requests of the people in that team.
- `team` works together with `personId`.
- An unknown team gives an empty list.

## Non-goals

- The list page (`GET /`), as the ticket says. The person page, the calendar and the CSV export do not change either.
- Access control. The API asks for no credentials; `team` narrows the answer and hides nothing from anyone.
- New fields on the request object, a list of teams, or a way to edit teams.

## Design

Repository type: a TypeScript web service with a JSON API and SQLite.

- `LeaveStore.listRequests` (`src/db/store.ts`) takes an optional `team` next to `personId`, `from` and `to`. It adds the condition `p.team = ?` to the query, which already joins `people`. The value is bound as a parameter, never put into the SQL text. Conditions are combined with `AND`.
- The `GET /api/requests` route (`src/web/app.ts`) reads `team` from the query string and passes it to the store. An absent `team` means no team filter.
- The team name must match exactly, including upper and lower case. It is not trimmed. It is percent-decoded as usual for a query string.
- An empty value (`team=`) names no team, so the answer is `[]`. When `team` is given more than once, the first value counts, as for `personId`.
- `personId` is checked as before: a malformed one gets 400 whatever `team` says. A `personId` outside the named team gives `[]`.
- Order (`startDate`, then `id`) and the response shape do not change. No migration.
- `docs/api.md` and the route table in `README.md` describe the new query field.

## Alternatives

- Filter in the route after reading all requests and people: needs no store change, but reads rows only to drop them and puts a second filtering rule outside the query.
- Match the team name without regard to case: friendlier to type, but the ticket does not ask for it, and SQLite's built-in case folding covers ASCII letters only.
- Answer 404 or 400 for an unknown team: the ticket asks for an empty list.

## Acceptance criteria

1. `GET /api/requests?team=Maple` answers 200 with exactly the requests of the people in Maple, ordered by `startDate`, then `id`.
2. `GET /api/requests?team=<name>&personId=<id>` answers 200 with that person's requests when the person is in that team.
3. `GET /api/requests?team=<name>&personId=<id>` answers 200 with `[]` when the person is not in that team.
4. `GET /api/requests?team=<name>` with a team that no person is in answers 200 with `[]`; this includes an empty value, a known name written in another case and a known name with a space before or after it.
5. A malformed `personId` answers 400 with `personId must be a positive whole number`, also when `team` is given.
6. `GET /api/requests` without `team` answers as it did before, with and without `personId`.
7. `docs/api.md` and `README.md` describe the `team` query field.
8. When `team` is given more than once, the answer is the one for the first value.

## Risks and rollback

- Low risk: a read-only filter, with no schema or data change. The one input is bound as an SQL parameter.
- A lead who mistypes a team name gets an empty list, not an error. This follows the ticket.
- The filter could be mistaken for a permission check; it is not one.
- Rollback: revert the pull request. Nothing stored has to be undone.

## Assumptions

- "Their own team" means the caller names the team; the server does not derive it from the person acted as.
- "The requests of that team" means the requests of the people who are in the team now, of every status.
- The team name matches exactly, and `team=` gives an empty list.

## Open questions

None
