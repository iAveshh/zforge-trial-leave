# Review of issue-51

Diff reviewed against origin/main: src/web/html.ts and test/app.test.ts.

## Spec compliance

- AC1: page() is the only HTML document builder in src, so every HTML page has the link first, before the header. Tested for nine pages.
- AC2: the link points to #content and the only element with that id is main. Tested.
- AC3: main has tabindex="-1". Tested.
- AC4, AC5: the only .skip rule is .skip:not(:focus), which clips the link. The test checks the rule text; no browser check was done.
- AC6: no display: none, visibility: hidden or hidden attribute. Tested.

## Findings

- /code-review (low effort): no findings.
- /simplify, reuse, efficiency and altitude: no findings.
- /simplify, simplification: two assertions on main could be one. Fixed and committed in a4f7edc; npm test (543 passed) and npm run build passed before the commit.
- /simplify, simplification: the first-link assertion overlaps the body/header placement assertion. Not changed, on purpose: it checks the "first link" wording of criterion 1 directly. No action needed.

## Open

- Manual keyboard check in a browser (link visible on focus, hidden otherwise, focus moves to main) not done in this run.
