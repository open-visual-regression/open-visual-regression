---
"@open-visual-regression/cli": patch
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture-browser": patch
---

Large background images are no longer blank in some WebKit screenshots. With `ovr capture storybook`, that needs Playwright 1.66.1 or later. Snapshots approved with a blank image change once.
