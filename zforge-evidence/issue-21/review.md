# Review of issue-21

Diff reviewed: `git diff origin/main...HEAD` for `README.md`, `package.json`, `src` and `test`, at commit 0da598c (a later merge of `main` into the branch).

## Method

- `/code-review low`: it returned no findings.
- Manual read of the diff, `src/web/app.ts`, `src/web/html.ts` and `src/web/favicon.ts`, and a search of `src` for HTML senders, scripts, style elements and attributes, images, links and form targets. `/simplify` was not run; the manual read covered duplication and dead code.
- Tests on this tree, run in this stage: `npm test` passed (852 of 852, 17 files) and `npm run build` passed.

## Spec compliance

- AC1: met. The "are sent with" tests cover `GET /`, `GET /requests/new`, the rejected `POST /requests`, and also `GET /calendar` and `GET /people/1`, which arrived with `main`.
- AC2 to AC4: met, covered by the "allow only its own styles and no script on" tests on the same responses.
- AC3: the hash is computed from the same `STYLES` string that `page()` puts in the style element, and the test recomputes it from the returned page.
- AC5: `views.ts` is not changed, `html.ts` adds only an import and `STYLES_SOURCE`, and the test changes are additions only.
- AC6: **not verified**. Nobody has submitted a form from a browser or read the browser console. The AI review's screenshots were taken before this merge.

## Findings

No correctness or quality findings in the code. Nothing was changed in this stage.

## For the approver

- The policy differs from the one in the approved spec: it now has `img-src 'self'`. `main` added a tab icon (`/favicon.svg`), which `default-src 'none'` alone would block. No acceptance criterion forbids it. The spec's note that the app serves no favicon is out of date.
- The branch also removes duplicated, out-of-date lines in `README.md` left by earlier merges, which is outside the ticket.
- AC6: a person checks it in a browser before merge.
