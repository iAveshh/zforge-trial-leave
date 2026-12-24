# Security review of issue-36

Scan performed: manual review of `git diff f0fe8a6...0652bed` without `zforge-evidence/` (README.md, src/web/csv.ts, two test files). PR #106 was already merged when this run started. `/security-review` was not used, because there are no pending changes on the branch against main.

| Item | Result |
|---|---|
| Injection (CSV or formula) | No new risk. The new value is the stored type (`holiday`, `sick` or `other`) and passes through the CSV quoting. Name protection against formulas is unchanged. |
| Injection (SQL, HTML) | No query or page changed. |
| Authentication and authorization | The route and who can reach it are unchanged. |
| Data exposure | The downloaded file shows who is on sick leave, which is health information. Accepted by iAveshh (decision d-1) for this demo app; limit the download when there is a real sign-in. |
| Secrets in code or logs | None in the diff; no logging added. |
| Dependencies | package.json and the lockfile are not in the diff. |
| Deserialization and command execution | None added. |

Open security defects: none.
