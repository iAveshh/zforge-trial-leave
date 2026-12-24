# Add a link to skip to the content (issue-51, #51)

## Problem

A keyboard user has to tab through the whole header (three navigation links, the "Acting as" select and the Switch button) on every page before reaching the page content.

## Goals

- Every HTML page starts with a "Skip to content" link that leads to the main part of the page.
- The link is visible only while it has the keyboard focus.

## Non-goals

- Other keyboard shortcuts, access keys or further skip links.
- Changes to the header, its links or its form.
- Changes to the plain-text, JSON and CSV responses.

## Design

All HTML pages are built by `page()` in `src/web/html.ts`, so the change is made there and no view or route changes.

- Add `<a class="skip" href="#content">Skip to content</a>` as the first element inside `<body>`, before `<header>`. It is then the first link and the first focusable element of the page.
- Change `<main>` to `<main id="content" tabindex="-1">`. The `tabindex` lets the focus move to the main part when the link is followed, so the next Tab continues inside it, and it keeps `main` out of the normal tab order.
- Hide the link while it is not focused with a `.skip:not(:focus)` rule in `STYLES` that clips it out of view (absolute position, 1px width and height, `clip-path: inset(50%)`, no wrapping). No `overflow` declaration is used: `clip-path` already clips the text, and an existing test in `test/app.test.ts` rejects `overflow: hidden` anywhere in the list page to guard against cut table text. That assertion stays as it is. `display: none` and `visibility: hidden` are not used, because they would take the link out of the tab order. When focused, the rule no longer applies and the link shows as an ordinary link above the header.
- No script is added.
- The test helper `mainOf` in `test/app.test.ts` matches the exact text `<main>`; update it to accept attributes on `main`.

Repository type: a server-rendered web app. No database, API, configuration or dependency change.

## Alternatives

- Put the target on the `h1`: rejected, the ticket asks for the main part, and `main` also holds everything that belongs to the page.
- Move the link off screen with a large negative offset: works too, but clipping does not depend on the writing direction or page width.
- Leave `tabindex` out: simpler, but some browser and screen reader combinations then scroll without moving the focus.
- Rely on the `main` and `nav` landmarks only: rejected, keyboard users without a screen reader cannot jump between landmarks.

## Acceptance criteria

1. On every HTML page (list, filter error, page past the last, new request, new request with an error, calendar, calendar error, person, person not found) the first link in the document is "Skip to content", placed before the header.
2. The link points to `#content`, and each of those pages has exactly one element with the id `content`, which is its `main` element.
3. The `main` element has `tabindex="-1"`, so following the link moves the focus to the main part.
4. The link is not visible while it does not have the focus.
5. The link is visible while it has the focus.
6. The link stays in the tab order: it is not hidden with `display: none`, `visibility: hidden` or the `hidden` attribute.

## Risks and rollback

- Automated tests check the HTML and the style rule, not what a browser shows: the hiding declarations sit only under `.skip:not(:focus)`, no other rule targets `.skip`, and the link has no `hidden` attribute. Criteria 4 and 5, and the focus move, need a manual check with the keyboard in a browser.
- A browser may draw a focus outline around the main part after the link is followed. This is accepted, as it shows where the focus went.
- Rollback: revert the pull request; there is no data or schema change.

## Assumptions

- "Every page" means every HTML page. Plain-text error answers have no header, so they get no link.
- The link text is exactly "Skip to content".
- "The main part" is the existing `main` element, including the page heading.

## Open questions

None
