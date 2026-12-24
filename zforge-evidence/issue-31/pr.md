# The start page explains what to do when the list is empty

## Why

A first-time user found the empty start page looked broken and did not say what to do.

## What changed

Planned: when there are no leave requests, the start page says so, explains how to check who you are acting as, and links to the new request form. The page with requests stays as it is.

## How verified

Not built yet. Plan: tests for the empty and the non-empty start page, then the test and build commands.

## Risk and rollback

Small: fixed text on one page, with no data or API change. Roll back by reverting the commit.

## Out of scope

The header, the form, styles, the API and the database.
