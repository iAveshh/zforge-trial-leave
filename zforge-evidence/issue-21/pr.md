# Send security headers with every page

## Why

The pages can be framed by another site, the browser may guess content types, and nothing limits what a page may load or run.

## What changed

Planned: every HTML response gets a Content-Security-Policy that allows only the app's own style sheet (by hash) and no scripts, plus nosniff, frame denial and a same-origin referrer policy. The page markup stays as it is. JSON, plain-text and redirect responses are unchanged.

## How verified

Not built yet. Plan: tests for the headers on the list page, the form page and the form error page; a test that the style hash matches the page; the existing tests; and a browser check that the pages look the same and the forms submit.

## Risk and rollback

A wrong style hash would show the pages unstyled; a test guards against it. Rollback is a revert of the commit, with no data involved.

## Out of scope

HTTPS, cookies, CSRF protection, and headers on responses that are not HTML.
