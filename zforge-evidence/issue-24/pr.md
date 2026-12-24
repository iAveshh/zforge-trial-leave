# Add a page for each person

## Why

No page shows one person's leave; the list mixes everyone's requests.

## What changed

Planned:

- A page at `GET /people/<id>` with the person's name, role and requests, newest start date first.
- Names on the list page link to it.
- An unknown person gets a 404 page.
- The README route table lists the new page.

## How verified

Not built yet. The plan is to add tests for the page, its order, the empty state, the links, the 404 page and escaping, then run `npm test` and `npm run build`.

## Risk and rollback

No data or schema change. Names must stay escaped on the new page and in the new links. Revert the pull request to roll back.

## Out of scope

Editing people, changes to the JSON API and changes to the demo sign-in.
