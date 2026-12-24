# Refuse overlapping requests of one person

## Why

A person can ask for leave twice for the same day.

## What changed

Planned: adding a request is refused when it shares a calendar day, weekends included, with a stored request of the same person. Declined requests do not block; every other status does. The message names the dates of the other request. The form and the API both follow the rule, and the README states it.

## How verified

Not built yet. The plan is to write tests first for the store, the form and the API, then run the tests and the build.

## Risk and rollback

Requests that were accepted before are now refused when they overlap. The declined status comes from a separate change, so the exact value has to match. There is no schema or data change; reverting the pull request rolls it back.

## Out of scope

Overlaps already in stored data. Adding or setting the declined status.
