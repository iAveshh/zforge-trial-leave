# Mark today in the calendar

## Why
It is hard to find today in the month shown on the calendar page.

## What changed
Planned: the calendar page shows the word Today and a border on the present day, taken in UTC. Other months mark nothing.

## How verified
Not built yet. Plan: page tests with a fixed clock for the marked day, the other days, other months, a weekend and the border rule, then the existing tests and the build.

## Risk and rollback
Presentation only, with no data or API change. Roll back by reverting the pull request.

## Out of scope
Week numbers, local time zones and marking today on other pages.
