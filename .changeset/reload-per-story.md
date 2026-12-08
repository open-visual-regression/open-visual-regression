---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture": patch
"@ovr/builds": patch
---

Storybook reloads once per story instead of before every snapshot, with cookies and storage cleared between a story's viewports, so captures take about as long as before reloading was added.
