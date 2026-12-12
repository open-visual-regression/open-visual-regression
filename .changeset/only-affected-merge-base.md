---
"@open-visual-regression/cli": minor
"@ovr/api": patch
"@ovr/builds": patch
"@ovr/web": patch
"@ovr/worker": patch
---

`--only-affected` counts only your branch's own changes, so commits merged to the main branch since its last build no longer capture extra stories. Set `onlyAffected.diffFrom: "baseBuild"` to keep the previous behavior.
