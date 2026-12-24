# Add a page for each person

## Why

No page showed one person's leave; the list mixes everyone's requests.

## What changed

- A new page at `GET /people/<id>` shows the person's name, role and leave requests, newest start date first. For equal start dates the one added last comes first. With no requests it says so.
- Names in the list page's table link to that page.
- An unknown id, or a segment that is not an id, gets an HTML 404 page with a link back to the list. Other unmatched paths keep the plain-text 404.
- Long names wrap in page headings, and the README route table lists the new page.
- The order of the list and of the JSON API is unchanged.

## How verified

`npm test` passed (123 of 123) and `npm run build` passed, both after main was merged into the branch. The diff was reviewed by reading it and with `/code-review low`, which returned no findings. A manual security review found no issue.

- AC1: test/app.test.ts "shows the name, the role and only that person's requests, newest start date first" - passed
- AC2: test/app.test.ts "shows the name, the role and only that person's requests, newest start date first" - passed
- AC3: test/app.test.ts "shows the name, the role and only that person's requests, newest start date first" - passed
- AC4: test/app.test.ts "shows a manager's role and says when there are no requests" - passed
- AC5: test/app.test.ts "is linked from each name on the list" - passed
- AC6: test/app.test.ts "answers a 404 page to /people/%s" - passed
- AC7: test/app.test.ts "shows a name holding HTML as text in the title and heading" and "shows a name holding HTML as text inside the link on the list" - passed
- AC8: test/app.test.ts "leaves the order of the list and the API as it was" - passed
- AC9: test/app.test.ts "answers the plain 404 to %s %s" - passed

Not verified: this review did not check the layout on a 375 pixel screen in a browser (the test only checks the style rule). The `/security-review` and `/simplify` skills and a dependency audit were not run.

## Risk and rollback

No data or schema change and no new dependency. Anyone who can reach the server can read a person's leave on the new page, as they already can from the list and the API. Revert the pull request to roll back.

## Out of scope

Editing people, adding or approving requests from the person page, and changes to the JSON API, the database schema or the demo sign-in.
