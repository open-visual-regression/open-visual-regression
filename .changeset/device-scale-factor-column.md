---
"@ovr/db": patch
"@ovr/web": patch
"@ovr/worker": patch
---

Upgrading runs a migration that adds a `device_scale_factor` column to snapshots and build settings. Existing rows get `1`.
