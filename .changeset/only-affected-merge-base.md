---
"@open-visual-regression/cli": minor
"@ovr/api": patch
"@ovr/builds": patch
"@ovr/web": patch
"@ovr/worker": patch
---

`--only-affected` counts only your branch's own changes, so commits merged to the main branch since its last build no longer capture extra stories. Those commits can still show up as diffs until the main branch builds again.
