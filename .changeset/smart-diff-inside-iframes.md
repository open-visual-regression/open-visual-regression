---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture-browser": patch
"@ovr/diff-analysis": patch
---

Smart diffs mark the element that changed inside an iframe instead of the whole iframe. Diffs against older baselines outline changed areas rather than elements until those baselines are captured again.
