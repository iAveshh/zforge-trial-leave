# Refuse overlapping requests of one person

## Why

A person can ask for leave twice for the same day.

## What changed

Planned: adding a request is refused when it shares a calendar day, weekends included, with a stored request of the same person. The message names the dates of the other request. The form and the API both follow the rule, and the README states it.

## How verified

Not built yet. The plan is to write tests first for the store, the form and the API, then run the tests and the build.

## Risk and rollback

Requests that were accepted before are now refused when they overlap. There is no schema or data change; reverting the pull request rolls it back.

## Out of scope

Overlaps already in stored data.
