---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture": patch
---

Screenshots no longer miss a background image that Storybook was still loading as it started, in projects that don't reload between snapshots or use a 1280×720 viewport.
