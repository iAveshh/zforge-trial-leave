# Keep the filter when sorting the list (issue-50, #50)

## Problem

The ticket says that choosing a sort order loses the chosen person. On the current default branch this does not happen on the list page, as far as the code and tests show:

- The sort links in the table heading carry `personId` for the person being filtered on (`listLink` in `src/web/views.ts`).
- The filter form carries a chosen sort order in a hidden field, and the page links carry both.
- `test/app.test.ts` has a test named "keeps the person when the order changes, and the order when the person changes".

One gap against the second acceptance criterion remains. When the person filter cannot be applied (`personId` is not a positive whole number, or no person has it), the error page shows the filter form without the chosen sort order (`filterErrorPage`). Choosing a person there falls back to the default order.

## Goals

- The filter form keeps the chosen sort order on every page that shows it, including the two filter error pages.
- The behaviour the ticket asks for, which already works, stays covered by tests.

## Non-goals

- Saving a choice of person or order (cookie, database, browser storage).
- Keeping the filter or order after the header "act as" picker, or after approving or declining a request. Both redirect to `/`. Neither is a sort link or the filter form.
- New filters, new sort orders, or descending order.
- Changing status codes, error messages, the CSV download or the API.

## Design

Repository type: a server-rendered web app.

- `filterErrorPage` in `src/web/views.ts` takes the sort key and passes it to `filterForm`, which already writes the hidden `sort` field for any order other than `start`.
- The two calls in the `GET /` case of `src/web/app.ts` pass the `sort` value. It has already been checked with `isSortKey` before either call, so only `start`, `name` or `days` can reach the page.
- The sort links and page links are not changed.
- Tests in `test/app.test.ts` cover the error pages with each order.
- The existing test checks `personId` on the Name link only. It is extended to the Dates and Days links.

No database, migration or dependency change.

## Alternatives

- Change nothing and close the ticket as already done. Rejected for now because the error page form drops the sort order, which the second criterion covers. A person may still choose this at the gate.
- Build the links and form from the whole incoming query string. Rejected: it would carry unknown and invalid parameters forward, while the ticket asks for valid filters only.
- Remember the order in a cookie. Rejected: the ticket puts saving a choice out of scope.

## Acceptance criteria

1. On a list filtered to a person who has requests, each of the Name, Dates and Days sort links has that `personId` in its address.
2. On the list, the filter form has a hidden `sort` field with the chosen order when the order is `name` or `days`, and no `sort` field when it is `start` or absent.
3. On the error page for a `personId` that is not a positive whole number (status 400), the filter form has a hidden `sort` field with the chosen order when it is `name` or `days`.
4. On the error page for a `personId` that no person has (status 404), the filter form has a hidden `sort` field with the chosen order when it is `name` or `days`.
5. On both error pages, the filter form has no `sort` field when the order is `start` or absent.
6. An unknown sort order still gets status 400 with the text `Unknown sort order`.

## Risks and rollback

- The change is small and affects only the HTML of two error pages. The main risk is that the reporter saw a problem somewhere this spec does not cover; see Open questions.
- The `sort` value written into the page is limited to the known sort keys, so it adds no injection path.
- Rollback: revert the pull request. No data is affected.

## Assumptions

- "Chosen person" means the person the list is filtered to (`personId`), not the person acted as. The person acted as is held in a cookie that sort links do not touch.
- `personId` is the only filter on the list page. `page` is a position, not a filter, so sorting goes back to the first page.
- "Valid filter" means a `personId` of an existing person. An invalid one is not carried into any link.

## Open questions

- The sort links already keep the filtered person in the code on the default branch. Where was the person seen to be lost? If it was after the "act as" picker or after answering a request, that is a different change from this one.
