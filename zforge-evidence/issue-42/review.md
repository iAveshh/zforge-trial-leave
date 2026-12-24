# Review: issue-42 (diff main...HEAD, src and test)

## Spec compliance
All six acceptance criteria are met in the code.
- AC1, AC3: "marks only today on /calendar" and "on /calendar?month=2027-03".
- AC2: "gives today a border that the wide grid does not override". It checks the style rule text; the rendering was not looked at in a browser.
- AC4: "marks nothing in 2027-02, 2027-04, 2026-03, 2028-03".
- AC5: "takes today in UTC, whatever the time zone of the server".
- AC6: "marks a weekend day that is today and keeps it a weekend". The new rule sets only a border, so the weekend background stays.

## Tests
The recorded run of `npm test && npm run build` exited 0: 543 tests in 12 files passed.

## /code-review (medium)
No bugs introduced by this change.
- Pre-existing, open, not changed: `src/web/app.ts` lines 195 and 211 (new request form) call `todayUtc()` with the real clock, not the injected `now`. Production uses the real clock, so users see no difference. The spec leaves the new request form as it is.

## /simplify (reuse, simplification, efficiency, altitude)
No code changes made. Reuse and efficiency: nothing found.
- Skipped: `getWithClock` in the test repeats a few lines of server start and stop from the setup hooks. Small, test only.
- Skipped: two `>Today<` assertions overlap with the `marked` helper. They also catch the word outside a day item.
- Skipped: making the `at` argument of `todayUtc` required would change the new request form, which is outside this spec (the pre-existing item above).
