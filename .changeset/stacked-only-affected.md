---
"@open-visual-regression/cli": minor
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/api": patch
"@ovr/builds": patch
"@ovr/capture": patch
"@ovr/db": patch
---

`--only-affected` with `--base-branch` only takes the snapshots a stacked pull request's own changes can affect, and reuses the rest from its parent build.
