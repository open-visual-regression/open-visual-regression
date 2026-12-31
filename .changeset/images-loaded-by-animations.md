---
"@open-visual-regression/cli": patch
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture": patch
"@ovr/capture-browser": patch
---

Screenshots wait for images that only start loading once an animation ends, so those images are no longer missing from some builds.
