---
"@open-visual-regression/cli": patch
---

`ovr snapshots get` names flags it doesn't recognize instead of listing them as flaky, so flags a newer server adds no longer show up as `flaky:`.
