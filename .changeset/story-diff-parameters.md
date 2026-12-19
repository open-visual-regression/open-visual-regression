---
"@open-visual-regression/cli": minor
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/api": patch
"@ovr/capture": patch
"@ovr/capture-browser": patch
"@ovr/db": patch
"@ovr/storybook-compat": patch
---

Stories can set `parameters.ovr.diff.highlight` to `"exact"` or `"smart"` to replace their project's diff highlight. `parameters.ovr.diff.threshold` replaces the deprecated `diffThreshold`, which still works.
