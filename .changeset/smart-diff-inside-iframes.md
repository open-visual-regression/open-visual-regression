---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture-browser": patch
"@ovr/diff-analysis": patch
---

Smart diffs mark the element that changed inside an iframe instead of the whole iframe. Existing snapshots get exact-pixel marks until their baselines are captured again.
