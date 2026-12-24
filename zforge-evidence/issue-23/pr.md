# Show the status as a coloured label

## Why

All statuses look the same on the list page, so they cannot be told apart at a glance.

## What changed

The list page shows each status as a label with its word: amber for pending, green for approved, red for declined and grey for any other stored value. The label's class comes from a fixed list and the word is escaped. The Approve and Decline buttons stay after the label in the same cell.

## How verified

The test command and the build passed: 544 tests in 12 files, exit 0. The diff was reviewed against the spec and plan, and a manual security review found nothing. The security review skill was not permitted in this run and no scanner was run.

- AC1: test/app.test.ts "labels a %s request with its own class" - passed
- AC2: test/app.test.ts "gives each label its own text and background colour" - passed
- AC3: test/app.test.ts "keeps every label at a contrast of at least 4.5 to 1" - passed
- AC4: test/app.test.ts "shows the unknown status %j, escaped, in the neutral label" - passed
- AC5: test/app.test.ts "keeps the buttons after the label in the same cell" - passed

Not verified: the page was not rendered in a browser. The 375 pixel width was judged from the CSS. One open point from the review: a short unknown status might split across lines on a narrow screen.

## Risk and rollback

Low risk: markup and CSS of the list page only, with no stored data changed. Revert the pull request to roll back.

## Out of scope

Icons, other pages, the JSON API, the CSV export and a dark theme.
