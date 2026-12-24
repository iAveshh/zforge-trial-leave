# Add the type of leave

## Why

Holiday and sick leave look the same: a request does not say what kind of leave it is.

## What changed

Planned, not built yet:

- A migration adds a type to each request: holiday, sick or other. Existing requests become holiday.
- The form gets a type field with holiday chosen at the start, and the list shows the type.
- The API takes an optional type, returns it and refuses other values with 400.
- The API description and the README are updated.

## How verified

Not built yet. The plan is to write tests first for the migration of existing rows, the rules, the API, the form and the list page, then run the tests and the build.

## Risk and rollback

The change adds a database column. To roll back, revert the code but keep the migration file, because the server does not start when an applied migration is missing. Sick leave becomes visible to everyone who can see the list; the sign-in is only a demo.

## Out of scope

Rules that depend on the type, editing the type of an existing request, and filtering by type.
