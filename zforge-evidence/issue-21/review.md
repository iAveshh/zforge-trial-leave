# Review of issue-21

Diff reviewed: `git diff origin/main...HEAD` for `README.md`, `src` and `test`, at commit d419f7d. The last change to these files is b29694e (README only).

## Method

- `/code-review low`: it returned no findings.
- Manual read of the diff. `/simplify` was not run.
- Tests on this tree, run in this stage: `npm test` passed (852 of 852, 17 files) and `npm run build` passed.

## Spec compliance

- AC1: met. The "are sent with" tests cover `GET /`, `GET /requests/new`, `GET /calendar`, `GET /people/1` and the rejected `POST /requests`.
- AC2 to AC4: met, covered by the "allow only its own styles and no script on" tests on the same responses.
- AC3: the hash is computed from the same `STYLES` string that `page()` puts in the style element, and the test recomputes it from the returned page.
- AC5: `views.ts` is not changed, `html.ts` adds only an import and `STYLES_SOURCE`, and the test changes are additions only.
- AC6: **not verified**. The AI review's round 3 screenshots show the list, new-request, calendar and person pages styled, but nobody has submitted a form from a browser, read its console or seen the tab icon.

## Findings

No new correctness or quality findings. Nothing was changed in this stage.

Earlier AI review findings:

- README cleanup outside the ticket: resolved by b29694e, which leaves only the security headers note in the README diff.
- `img-src 'self'`, which the approved spec does not have: the recorded answer to the decision is option a, accept it and keep the tab icon.
- Acceptance criterion 6 without a verdict: **open**. It needs a person's check.

## For the approver

- `README.md` still has duplicated, out-of-date lines in the route table and the request rules (for example a 366-day limit beside the 90-day one). The diff against `main` does not add them. They are a candidate for a separate change.
- The spec's note that the app serves no favicon is out of date.
