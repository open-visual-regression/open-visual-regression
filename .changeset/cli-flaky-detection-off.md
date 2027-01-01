---
"@open-visual-regression/cli": patch
---

`ovr snapshots list --flag flaky` says that flaky detection may be off when it finds nothing, so an empty list isn't mistaken for good news.
