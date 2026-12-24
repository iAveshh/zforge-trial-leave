# Keep the chosen sort order on the filter error pages

## Why

The list page should not lose the filtered person when sorting, or the sort order when filtering. The sort links and the filter form on the list already do this. The filter form on the two filter error pages drops the sort order.

## What changed

Planned: the filter error pages pass the chosen sort order to the filter form, and tests cover it. Sort links are not changed.

## How verified

Not built yet. Plan: tests for both error pages with each sort order, the existing tests for sort links and the filter form, then `npm test` and `npm run build`.

## Risk and rollback

Low: only the HTML of two error pages changes, and the value written is one of the known sort keys. Revert the pull request to roll back.

## Out of scope

Saving a choice. Keeping the filter or order after the act-as picker or after answering a request. New filters or sort orders.
