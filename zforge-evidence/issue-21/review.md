# Review of issue-21

Diff reviewed: `git diff origin/main...HEAD` for `README.md`, `src/web/app.ts`, `src/web/html.ts` and `test/app.test.ts`.

## Method

- `/code-review low` on the diff: it reported no findings.
- Manual read of the diff, `app.ts`, `html.ts` and `views.ts` against the spec and plan. `/simplify` was not run; the manual read covered duplication and dead code.
- Test evidence: `npm test && npm run build` exit 0, 114 of 114 tests passed.

## Spec compliance

- AC1 and AC2 to AC4: met and covered by the `security headers` tests on `GET /`, `GET /requests/new` and the rejected `POST /requests`.
- AC3: the hash is computed from the same `STYLES` string that `page()` puts in the style element, and the test recomputes it from the returned page.
- AC5: `views.ts` is unchanged, the only additions to `html.ts` are the import and `STYLES_SOURCE`, and the test changes are additions only.
- AC6: **not verified**. No browser check was done.

## Findings

No correctness or quality findings. Nothing was changed in this stage.
