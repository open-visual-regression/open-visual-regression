---
"@open-visual-regression/cli": patch
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/builds": patch
---

Storybook uploads are extracted with `tar` 8, which stops a crafted archive from writing links outside its folder or exhausting the worker's memory.
