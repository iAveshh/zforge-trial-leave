# Add a link to skip to the content

## Why

Keyboard users have to pass the whole header on each page before they reach the content.

## What changed

Planned: every HTML page gets a "Skip to content" link as its first link, visible only while focused, which moves the focus to the main part of the page.

## How verified

Not built yet. Plan: tests on the HTML of the pages and on the style rule, the existing test suite and build, and a manual keyboard check in a browser for visibility and focus.

## Risk and rollback

Low: markup and style only in the shared page layout. Roll back by reverting the pull request.

## Out of scope

Other keyboard shortcuts.
