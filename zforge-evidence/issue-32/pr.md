# Mark my own requests on the list page

## Why
It is hard to find your own requests in a long list.

## What changed
Planned: on the list page, the rows of the person chosen with the header picker get the word "you" after the name and a different background. Without a chosen person, nothing is marked.

## How verified
Not built yet. Plan: tests for a chosen person, no cookie, an unknown cookie, same-named people and unchanged row order, then the existing tests and the build.

## Risk and rollback
Display only, with no data or schema changes. Revert the pull request to roll back.

## Out of scope
Sorting your own requests first, filtering, and real sign-in.
