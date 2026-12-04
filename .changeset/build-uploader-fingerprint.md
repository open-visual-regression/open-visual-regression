---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
"@ovr/builds": patch
---

Upgrading adds a column to the builds table, in preparation for uploading builds from CI without an API key. The migration doesn't rewrite existing rows.
