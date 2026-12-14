---
"@ovr/worker": patch
"@ovr/web": patch
"@ovr/capture": patch
"@ovr/db": patch
---

Changing `deviceScaleFactor` no longer marks every snapshot as changed. Snapshots are compared against baselines taken at another scale at the lower of the two scales, so only real changes are highlighted.
