# Security review of issue-86

Scan performed: a manual review of the code diff against `main`, including commit bfb01f1. The `/security-review` skill was not permitted in this run, and no automated scanner or dependency audit was run.

| Item | Examined | Result |
| --- | --- | --- |
| SQL injection | the changed overlap query in `src/db/store.ts` | `dayPart` is bound as a parameter; `checkRequest` allows only `morning`, `afternoon` or `null` |
| HTML injection | `decisionForm` in `src/web/views.ts` | the half is part of the label that goes through `escapeHtml` |
| Authorization and authentication | the add and answer paths | no change; who may add or answer a request is as before |
| Business rule bypass | the exception to the overlap rule | only two half days with different parts pass; same half and whole day are refused, with tests |
| Concurrency | check, then insert in `addRequest` | structure unchanged; the calls are synchronous within one process |
| Secrets in code or logs | the diff | none added, no new logging |
| Dependency changes | file list of the diff | no package or lock file changed |
| Deserialization and command execution | the diff | none added; the new test only reads `README.md` and `docs/api.md` |

No security finding.
