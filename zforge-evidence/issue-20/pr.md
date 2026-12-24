# Log one line for each HTTP request

## Why

When something fails, nobody can see what was asked of the server.

## What changed

Planned: the server writes one line per request to standard output with time, method, path without the query, status and milliseconds. `GET /health` is left out. Headers, cookies, queries and bodies are not logged. The README gets a short note.

## How verified

Not built yet. Plan: tests that collect the lines and check the format, the statuses, the missing query, the silent health check, an early disconnect and that marker text sent in forms, JSON, cookies and queries never appears; then the test and build commands.

## Risk and rollback

Paths are logged as sent, so text typed into a URL of an unknown page would appear. Revert the pull request to roll back; no data or schema changes.

## Out of scope

Log files and log levels.
