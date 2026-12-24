# Fit the list page on a phone screen

## Why
On a 360 pixel wide screen the six columns of the list page do not fit together, so "Asked on" is cut off.

## What changed
On screens up to 480 pixels wide each request is now shown as a block with one labelled value per line, and the header becomes a "Sort by" line with the Name, Dates and Days links. The list table got a class so the new styles apply only to it. Wider screens and the person page get no new styling.

## How verified
The test run (535 tests) and the build passed. The tests check the markup and the style rules, not the layout. Nobody has viewed the page in a browser: please look at it at 360 pixels (manager acting; requests with a note, for half a day and for a whole week), at about 481 pixels and at 900 pixels.

- AC1: manual look at 360 pixels for page width - not verified
- AC2: test/app.test.ts "shows each request as a labelled block on a phone" checks labels and buttons; the display at 360 pixels was not viewed - not verified
- AC3: manual look at 360 pixels for clipped text and dates on one line - not verified
- AC4: test/app.test.ts "shows each request as a labelled block on a phone" checks that the sort headings are not hidden - passed
- AC5: test/app.test.ts "shows each request as a labelled block on a phone" checks that no list rule applies outside the narrow-screen block - passed
- AC6: test/app.test.ts "keeps the plain table" - passed

## Risk and rollback
On a phone the list no longer looks like a table and the page is longer. Some screen readers may stop announcing it as a table there. Rollback is reverting the commits; no data is affected.

## Out of scope
Removing columns, and changes to other pages, the API or the CSV export.
