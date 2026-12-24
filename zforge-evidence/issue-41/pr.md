# Test the page title on the new request page (issue-41)

## Why

The browser tab of the new request page should say what the page is. The code already renders the requested title, but no test protects it.

## What changed

Planned: tests in `test/app.test.ts` for the titles of the new request page, its error state and the request list. No production code changes.

## How verified

Not built yet. Plan: run `npm test` and `npm run build`.

## Risk and rollback

Tests only, so runtime behaviour does not change. Roll back by reverting the commit.

## Out of scope

Other pages' content, and any change to how titles are built.
