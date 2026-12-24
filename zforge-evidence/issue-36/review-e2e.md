# End to end, issue-36

zforge's `changed-files.txt` and `diff.patch` are empty (the pull request description says it is already merged), so the current code was reviewed directly.

1. Header row: pass. `GET /export.csv` answered 200 with `Name,First day,Last day,Days,Type,Status`.
2. Type values: pass. Posted one `holiday`, `sick` and `other` request (201 each); each export row held that word.
3. Other columns: pass. Name, dates, days (5, 2, 0.5) and status match the POST responses, in the same order.
4. No matching requests: pass. Empty database, and `?from=2028-01-01` with three requests, gave only the header.
5. README: pass. `README.md:77` names `Type` and its three values, matching the export. Checked by reading the file.

Page check: `review-e2e-1.png` shows the requests list with the three types and the "Download CSV" link.
