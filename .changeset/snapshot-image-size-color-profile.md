---
"@ovr/web": patch
"@ovr/worker": patch
---

Opening a snapshot captured before 0.35.1 no longer fails with "Input buffer has corrupt header" when its image has a color profile or other metadata.
