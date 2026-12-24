# Test the page title on the new request page

## Why

The browser tab of the new request page should say what the page is. The code already rendered the requested title before this change, but no test protected it.

## What changed

Three tests in `test/app.test.ts` assert the full title element of the new request page, of the same page shown again after an invalid submission, and of the request list. No production code changed, so the running app behaves as before.

## How verified

`npm test` passed (107 of 107 tests) and `npm run build` exited 0 in the workflow's run. The diff was reviewed by hand for correctness and security, with no findings. Not verified: the pages were not opened in a browser.

- AC1: test/app.test.ts "titles the new request page" - passed
- AC2: test/app.test.ts "keeps the title when the form is shown again with an error" - passed
- AC3: test/app.test.ts "titles the list page" - passed
- AC4: npm test and npm run build, with the three tests above - passed

## Risk and rollback

Tests only, so runtime behaviour does not change. Roll back by reverting the commits. Open question from the spec: if you saw a different title on the new request page, where was it (address and version of the running app)?

## Out of scope

Other pages' content, and any change to how titles are built.
