---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/db": patch
---

Database queries time out after 60 seconds by default, so web and worker recover from a database outage. `DATABASE_*` variables change the timeouts and pool size; `0` turns a timeout off.
