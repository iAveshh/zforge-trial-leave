# Security review of issue-36

Scan performed: manual review of `git diff origin/main...HEAD` (README.md, src/web/csv.ts, two test files), with the export route in src/web/app.ts and migration 006 read for context.

| Item | Result |
|---|---|
| Injection (CSV or formula) | No new risk. The new value is limited by a database CHECK to `holiday`, `sick` or `other`, and passes through the CSV quoting. Name protection against formulas is unchanged. |
| Injection (SQL, HTML) | No query or page changed. |
| Authentication and authorization | The route and who can reach it are unchanged by this diff. |
| Data exposure | The downloaded file now shows who is on sick leave, which is health information. The spec records this; the ticket asks for it. Share the file only with those who need it. |
| Secrets in code or logs | None in the diff; no logging added. |
| Dependencies | No change to package.json or the lockfile (neither is in the diff). |
| Deserialization and command execution | None added. |

Open security defects: none. For the approver: the data exposure above.
