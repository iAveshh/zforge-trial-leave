# End to end checks (issue-46)

Print cannot be emulated here: criteria 1 to 3 were checked on the served markup and styles.

- AC1: pass. GET /calendar?month=2027-08 (200): header with nav and Acting-as form, hidden by the print rule.
- AC2: pass. Same response: month links in `.months`, hidden by the print rule.
- AC3: pass. Same response: the seven-column grid rules apply to print; Sun 1 is `starts-7`.
- AC4: not checked (no print preview). Not counted as passed or failed.
- AC5: pass. Screenshot review-e2e-1.png (desktop width): header, links and grid as before.
- AC6: pass. GET /, GET /requests/new (200) and GET /calendar?month=bad (400): header present, no `.calendar`.
