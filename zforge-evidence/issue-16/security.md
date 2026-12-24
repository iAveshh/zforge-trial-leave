# Security review: issue-16

Scan performed: manual review of the diff origin/main...HEAD and the code it calls, repeated after main was merged into the branch. /security-review was not used (not permitted in the earlier verify run), and no automated scanner was run.

| Item | Examined | Result |
|---|---|---|
| Injection (SQL) | The use of the sort value | It is only checked against the own keys of a fixed object (Object.hasOwn) and used to pick a comparator. It never reaches SQL; the store's queries are unchanged. |
| Injection (HTML, cross-site scripting) | The new table header and the 400 answer | Header links and titles are constants. The submitted value is not written to HTML or repeated in the plain-text 400 answer. Row values are still escaped. |
| Object key abuse | Values such as __proto__ or toString | Object.hasOwn accepts own keys only (name, start, days), so these get 400. No unit test names them; the recorded AI review reports 400 for toString. |
| Authorization and authentication | GET / | Unchanged. The page showed all requests before and shows the same ones now. The act_as cookie is a demo sign-in, as before. |
| Secrets in code or logs | The diff | None found. No logging added. |
| Dependencies | package manifests | No change. |
| Deserialization, command execution | The diff | None added. |
| Resource use | Sorting per request | In memory over the list the page already loads; the collator is built once. |

No security findings.
