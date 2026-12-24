# Add an optional note to a leave request

## Why

People cannot say why they ask for leave.

## What changed

Planned, not built yet:

- A migration adds a nullable note column to leave requests.
- The form and the API accept an optional note of at most 200 characters and refuse a longer one with a clear message.
- The API returns the note or null, and the list page shows it as escaped text.

## How verified

Not built yet. The plan is to run the tests and the build, with tests for the length limit, empty values, the API answers, HTML escaping and the migration of existing data.

## Risk and rollback

A new database migration. To roll back, revert the code but keep the migration file, because the server does not start when an applied migration is missing. Another change adding a migration with the same number must be renumbered before merge. Notes are visible to everyone who can reach the server.

## Out of scope

Editing a note later, rich text, and searching or filtering by note.
