---
"@ovr/db": patch
"@ovr/web": patch
"@ovr/worker": patch
---

Upgrading runs a migration that adds `image_width` and `image_height` columns to snapshots. Existing rows start empty.
