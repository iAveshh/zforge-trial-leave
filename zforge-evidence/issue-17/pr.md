# Describe the API errors in docs/api.md

## Why

A developer who calls the API has to read the code to learn its errors.

## What changed

A new page, `docs/api.md`, describes `GET /api/people`, `GET /api/requests`, `POST /api/requests` and `GET /health`: request and response fields, one example each, and every error status with its cause and message. It also covers the 404 answer and says which errors are JSON and which are plain text. The README links to the page, and its Folders table now says that `docs/` holds the API description too. No code changed.

## How verified

`npm test` (104 tests passed) and `npm run build` succeeded, also after the last wording fix. The page was compared with the source by reading it, and reviewed by an independent reviewer. The `curl` examples were not run, and no test ties the page to the code.

- AC1: manual check, the four route sections in docs/api.md - passed
- AC2: manual check, request and response fields in each section against src/web/app.ts and src/db/store.ts - passed
- AC3: manual check, one example with request, status and body in each section - passed
- AC4: manual check, statuses and message texts against src/web/app.ts, src/leave/rules.ts and src/db/store.ts - passed
- AC5: manual check, the Errors section against the default and error handling in src/web/app.ts - passed
- AC6: manual check, the relative link in README.md points to docs/api.md - passed
- AC7: manual check, statements and examples read against the source and the seeded people; examples not run - passed
- AC8: diff against main shows only README.md and docs/api.md outside the evidence folder; npm test and npm run build - passed

## Risk and rollback

Documentation only. The page can go stale if the API changes. Rollback is reverting the commits.

## Out of scope

Changing the API, describing the HTML pages and form routes, and generated API descriptions.
