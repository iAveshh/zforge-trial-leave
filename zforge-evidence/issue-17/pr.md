# Describe the API errors in docs/api.md

## Why

A developer who calls the API has to read the code to learn its errors.

## What changed

Planned: a new page `docs/api.md` describing each API route with its fields, one example and every error status with its cause, and a link to it from the README.

## How verified

Not built yet. Plan: check every statement and example on the page against the source, check the README link, and run `npm test` and `npm run build`.

## Risk and rollback

Documentation only. The page can go stale if the API changes. Rollback is reverting the commit.

## Out of scope

Changing the API, describing the HTML pages, and generated API descriptions.
