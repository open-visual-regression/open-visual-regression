---
"@ovr/web": minor
"@ovr/ui": patch
"@ovr/api": patch
"@ovr/db": patch
---

The overview page lists the 25 slowest snapshots on main, with a small graph of their recent durations. Upgrading replaces an index on the snapshots table. Builds keep running while it does, but it can take a few minutes on large installs.
