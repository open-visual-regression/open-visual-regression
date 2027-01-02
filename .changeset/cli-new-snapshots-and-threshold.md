---
"@open-visual-regression/cli": patch
---

`ovr diffs get --analyze --download` saves a new snapshot's image instead of failing, and the CLI rejects a `diff.threshold` below `0.01` before it uploads.
