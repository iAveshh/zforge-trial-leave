# Refuse leave that starts more than two years ahead

## Why

A typing error in the year of a leave request, such as 2207, is accepted and saved.

## What changed

Planned: a request that starts more than 730 days after today (UTC) is refused with a clear message, in the form and in the API. Exactly 730 days ahead is accepted. The clock is passed in so tests use a fixed date, and the README states the rule.

## How verified

Not built yet. Plan: tests for 730 and 731 days ahead with a fixed date, at both ends of a UTC day, and for the form and API responses; then the test and build commands.

## Risk and rollback

A genuine request further ahead than 730 days is now refused. No data or schema change; revert the pull request to roll back.

## Out of scope

A minimum notice, limits on past dates, a browser-side date maximum, and changes to stored requests.
