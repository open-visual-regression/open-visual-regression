---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
---

Upgrading adds a table and an index on each build's commit, in preparation for one combined status check per commit. The index builds without blocking uploads.
