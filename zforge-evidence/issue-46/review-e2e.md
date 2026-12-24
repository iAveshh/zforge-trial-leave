# End to end checks, issue-46

The app ran at http://127.0.0.1:3000. The review tools cannot emulate print, so the print rules were checked in the served styles, not on paper.

1. Header hidden in print: pass (served style rule). `GET /calendar?month=2027-08`, 200.
2. Month links hidden in print: pass (served style rule). Same request.
3. Seven Monday-first columns in print: pass (served style rule and column classes). Same request.
4. One sheet on A4 or Letter: not checked. It needs a print preview.
5. Screen layout unchanged: pass. `review-e2e-1.png` (desktop width); other widths judged from the CSS.
6. Other pages keep the header: pass. `GET /` (200), `GET /requests/new` (200), `GET /calendar?month=bad` (400).
