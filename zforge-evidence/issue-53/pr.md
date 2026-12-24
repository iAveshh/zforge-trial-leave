# Lower the longest period of one request (issue-53)

## Why

A request of a full year is always a mistake, and one request may currently cover up to 366 calendar days.

## What changed

Planned: one request covers at most 90 calendar days, counting both ends, and the refusal message names that limit. Stored requests that are longer are left as they are and still show. The README and the API description are updated.

## How verified

Not built yet. Plan: tests that accept 90 days and refuse 91 through the rules, the form and the API, a test that a longer stored request still shows, then the full test run and the build.

## Risk and rollback

A real absence longer than 90 days has to be split into several requests, and API clients sending longer periods get an error. No data or schema change; reverting the pull request restores the old limit.

## Out of scope

A limit per person.
