---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
---

Workers no longer crash when a database connection drops while a job is using it. The job fails and retries instead.
