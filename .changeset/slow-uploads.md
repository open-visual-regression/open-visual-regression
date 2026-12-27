---
"@open-visual-regression/cli": patch
---

`ovr upload storybook` no longer fails when sending the Storybook takes more than 10 seconds, as it could for a large Storybook or on a slow connection.
