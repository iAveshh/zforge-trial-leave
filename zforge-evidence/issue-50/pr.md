# Keep the chosen sort order on the filter error pages

## Why

The list page should not lose the filtered person when sorting, or the sort order when filtering. The sort links and the filter form on the list already did this. The filter form on the two filter error pages dropped the sort order, so choosing a person there fell back to the default order.

## What changed

- The two filter error pages (a person id that is not a positive whole number, and one that no person has) now keep the chosen sort order in the filter form.
- The unused default sort of the filter form was removed.
- Tests cover the error pages with each order, and the sort links and filter form of the list, which already worked. Sort links, page links, status codes and messages are not changed.

## How verified

npm test (547 tests passed) and npm run build passed, after the last commit. A code review and a manual security review found nothing open. Not done: no manual check in a browser, the security review skill was not permitted in this run, and no dependency audit or scanner was run.

- AC1: test/app.test.ts "keeps the person when the order changes, and the order when the person changes" - passed
- AC2: test/app.test.ts "keeps the order %s in the filter form of the list" and "has no sort field in the filter form on %s" - passed
- AC3: test/app.test.ts "the error page for personId abc > keeps the order %s in the filter form" - passed
- AC4: test/app.test.ts "the error page for personId 99 > keeps the order %s in the filter form" - passed
- AC5: test/app.test.ts "the error page for personId %s > has no sort field with the query %j" - passed
- AC6: test/app.test.ts "the error page for personId %s > still refuses an unknown sort order" - passed

## Risk and rollback

Low: in the app, only the HTML of the two error pages changes, and the value written is one of the known sort keys. Revert the pull request to roll back. No data is affected.

One question for the approver: the sort links already kept the person before this change. If the filter was seen to be lost somewhere else, such as after the act-as picker or after answering a request, this change does not fix that.

## Out of scope

Saving a choice. Keeping the filter or order after the act-as picker or after answering a request. New filters or sort orders.
