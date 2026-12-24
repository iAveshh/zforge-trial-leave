# Add a favicon

## Why
The browser tab has no icon, and browsers ask for a favicon file that does not exist.

## What changed
Planned, not built yet:

- Serve a simple SVG icon at `/favicon.svg`.
- Redirect `/favicon.ico` to it.
- Link the icon from the head of every HTML page.

## How verified
Not built yet. The plan is to add tests for both routes and for the link on normal and error pages, then run the tests and the build.

## Risk and rollback
Low risk: two read-only routes and one line in the page head, with no data changes. Roll back by reverting the pull request.

## Out of scope
Icons for phones, and a binary ICO or PNG version of the icon.
