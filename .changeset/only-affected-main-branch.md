---
"@open-visual-regression/cli": patch
---

`--only-affected` no longer skips changed snapshots on the project's main branch. Builds there take every snapshot, so your baselines stay up to date.
