# Show the list in pages of 50

## Why

With many leave requests the list page gets very long.

## What changed

Planned, not built yet:

- The list page shows at most 50 requests, with links to the previous and next page using the page query parameter.
- A page below 1 or not a number is answered with 400. A page after the last one is empty and links back to the last page.
- The API keeps returning all requests.

## How verified

Not built yet. The plan is to add tests for the page boundaries, the order across pages, bad and very large page numbers and the unchanged API, then run the tests and the build.

## Risk and rollback

The list stays ordered by start date, so a newly saved request may not appear on the first page. No data or schema change; reverting the pull request rolls it back.

## Out of scope

Choosing the page size, paging the API, changing the sort order and filtering.
