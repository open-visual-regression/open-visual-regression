---
"@ovr/web": patch
"@ovr/worker": patch
---

Installing the Helm chart for the first time no longer fails on the migration Job, and an upgrade that changes `database.url` migrates the new database.
