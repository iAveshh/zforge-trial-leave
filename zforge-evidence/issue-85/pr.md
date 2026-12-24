# Fit the list page on a phone screen

## Why
On a 360 pixel wide screen the six columns of the list page do not fit together, so "Asked on" is cut off.

## What changed
Planned: on screens up to 480 pixels wide each request is shown as a block with a label on every value, and the header keeps the sort links. Wider screens and the person page stay as they are.

## How verified
Not built yet. Plan: tests for the markup and the narrow-screen style rules, the existing test run and build, and a look by a person at 360 and 900 pixels, because the tests cannot measure layout.

## Risk and rollback
The list is no longer a table in looks on a phone, and some screen readers may stop announcing it as one there. Rollback is reverting the commit; no data is affected.

## Out of scope
Removing columns, and changes to other pages, the API or the CSV export.
