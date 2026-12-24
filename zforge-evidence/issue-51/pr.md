# Add a link to skip to the content

## Why

Keyboard users have to pass the whole header on each page before they reach the content.

## What changed

Every HTML page now starts with a "Skip to content" link, placed before the header. It is clipped out of view while it does not have the focus and stays in the tab order. It leads to the main element, which now has the id "content" and tabindex -1 so that following the link can move the focus there. No script, route, data or dependency change. Tests were added for the pages and the style rule.

## How verified

npm test (543 tests passed) and npm run build passed. The tests check the HTML and the style rule, not what a browser shows. No manual browser check was done: visibility on and off focus, and the focus move, still need a keyboard check.

- AC1: test/app.test.ts "is the first link of %s and leads to main" (nine pages) - passed
- AC2: test/app.test.ts "is the first link of %s and leads to main" - passed
- AC3: test/app.test.ts "is the first link of %s and leads to main" - passed
- AC4: manual keyboard check in a browser (only the style rule is tested) - not verified
- AC5: manual keyboard check in a browser (only the style rule is tested) - not verified
- AC6: test/app.test.ts "is clipped out of view only while it does not have the focus" - passed

## Risk and rollback

Low: markup and one style rule in the shared page layout. A browser may draw a focus outline around the main part after the link is followed. Roll back by reverting the pull request.

## Out of scope

Other keyboard shortcuts, further skip links and changes to the header.
