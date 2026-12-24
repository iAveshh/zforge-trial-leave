# Delete old requests when the server starts

## Why

The database keeps growing because no leave request is ever removed.

## What changed

Planned, not built yet: at each start, after migrations and before listening, the server permanently deletes the requests whose end date is earlier than one year before today in UTC, and logs how many. The README will say so.

## How verified

Not built yet. The plan is tests of the cutoff and the deletion with fixed days, server tests that restart the built app with old and recent requests, and the existing test and build commands.

## Risk and rollback

The deletion cannot be undone and there is no backup. Reverting stops further deletion but restores nothing, so copy the database file with the server stopped before the first start if the old data is wanted. A wrong system clock set ahead would delete requests that are not old.

## Out of scope

A backup or archive, deleting while the server runs, shrinking the database file and a setting for the period.
