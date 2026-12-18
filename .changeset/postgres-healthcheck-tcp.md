---
"@ovr/web": patch
"@ovr/worker": patch
---

The first `docker compose up` on a new database no longer sometimes fails with migrations getting "connection refused", because Postgres now counts as ready only once it accepts network connections.
