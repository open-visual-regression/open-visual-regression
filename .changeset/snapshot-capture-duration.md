---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture": patch
"@ovr/db": patch
---

Each snapshot now records how long the browser took to capture it. Upgrading runs a quick migration that adds a column to the snapshots table.
