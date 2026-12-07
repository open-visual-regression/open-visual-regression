---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/db": patch
---

Database queries time out after 60 seconds and connections use TCP keepalive, so web and worker recover from a database outage without a restart. `DATABASE_*` settings change each timeout.
