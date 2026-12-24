# Review of issue-21

Diff reviewed: `git diff origin/main...HEAD` for `README.md`, `src/web/app.ts`, `src/web/html.ts` and `test/app.test.ts`, after `main` was merged into the branch (commit 9cfa9a4).

## Method

- `/code-review low` on the diff: it returned no findings.
- Manual read of the diff against the spec and plan, and a search of `src` for HTML senders, scripts, style attributes, images and links. `/simplify` was not run; the manual read covered duplication and dead code.
- Test evidence on the merged tree: `npm test` passed (114 of 114) and `npm run build` passed.

## Spec compliance

- AC1: met, covered by the "are sent with" tests on `GET /`, `GET /requests/new` and the rejected `POST /requests`.
- AC2 to AC4: met, covered by the "allow only its own styles and no script on" tests on the same three responses.
- AC3: the hash is computed from the same `STYLES` string that `page()` puts in the style element, and the test recomputes it from the returned page.
- AC5: `views.ts` is not changed, `html.ts` adds only an import and `STYLES_SOURCE`, and the test changes are additions only.
- AC6: **not verified**. The AI review saw `/` and `/requests/new` styled in screenshots and got 303 to `/` from form posts sent over HTTP. It did not submit a form from a browser or read the browser console.

## Findings

No correctness or quality findings in the code. Nothing was changed in this stage.

Open for a person: the AI review's `criteria-unverified` entry (AC6). A person checks it in a browser before merge.
