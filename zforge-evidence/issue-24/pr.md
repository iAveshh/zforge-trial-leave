# Add a page for each person

## Why

No page showed one person's leave; the list mixes everyone's requests.

## What changed

This diff only adds a test for two requests with the same start date on the person page. The test was added after main was merged into the branch. The items below describe the whole feature. They were delivered earlier and are not part of this diff.

- A new page at `GET /people/<id>` shows the person's name, role and leave requests, newest start date first. For equal start dates the one added last comes first. With no requests it says so.
- A half-day request shows its date and part of the day, as on the list.
- Names in the list page's table link to that page.
- An unknown id, or a segment that is not an id, gets an HTML 404 page with a link back to the list. Other unmatched paths keep their earlier answers.
- Long names wrap in page headings, and the README route table lists the new page.
- The order of the list and of the JSON API is unchanged.

## How verified

`npm test` passed (506 of 506) and `npm run build` passed, after main was merged into the branch. The diff was reviewed by reading it and with `/code-review low`, which returned no findings. A manual security review found no issue.

- AC1: test/app.test.ts "shows the name, the role and only that person's requests, newest start date first" - passed
- AC2: test/app.test.ts "shows the name, the role and only that person's requests, newest start date first" - passed
- AC3: test/app.test.ts "shows the name, the role and only that person's requests, newest start date first" and "shows the request added last first when two start on the same date" - passed
- AC4: test/app.test.ts "shows a manager's role and says when there are no requests" - passed
- AC5: test/app.test.ts "is linked from each name on the list" - passed
- AC6: test/app.test.ts "answers a 404 page to /people/%s" - passed
- AC7: test/app.test.ts "shows a name holding HTML as text in the title and heading" and "shows a name holding HTML as text inside the link on the list" - passed
- AC8: test/app.test.ts "leaves the order of the list and the API as it was" - passed
- AC9: test/app.test.ts "answers the plain 404 to %s %s" - passed

Not verified: the layout on a 375 pixel screen (the test only checks the style rule), and a half-day request on the person page. The browser checks made before the merge were not repeated. The `/security-review` and `/simplify` skills and a dependency audit were not run.

## Risk and rollback

No data or schema change and no new dependency. Anyone who can reach the server can read a person's leave on the new page, as they already can from the list and the API. Revert the merge to roll back.

This pull request appears to be merged already. The test added in this verification run was pushed to the branch after that merge, so it is not on the default branch.

## Out of scope

Editing people, adding or approving requests from the person page, showing notes or teams on it, and changes to the JSON API, the database schema or the demo sign-in.
