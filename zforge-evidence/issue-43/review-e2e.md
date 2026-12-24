# End to end checks, issue-43

Test data: requests for 25 to 27 January 2027 (pending, approved, declined) and one for 31 December 2026 to 4 January 2027 (pending), made through the API.

1. Holiday names: pass. GET /calendar for 2027-01, 2027-03 and 2027-12 shows all four listed holidays on their days.
2. No people on a holiday: pass. 1 and 26 January list nobody, although requests cover them.
3. Days around a holiday: pass. 25 and 27 January and 4 January still list their people.
4. Double border: pass. review-e2e-1.png shows it on 1 and 26 January only, in the 7-column layout. The stacked layout could not be rendered and was judged from the CSS.
5. Weekend holiday: pass, from code and the test suite only. No listed holiday falls on a weekend, so it cannot be tried in the app.
6. No marking on other days: pass. February 2027 has none (review-e2e-2.png).
