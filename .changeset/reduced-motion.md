---
"@open-visual-regression/cli": minor
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/capture": patch
"@ovr/capture-browser": patch
"@ovr/storybook-compat": patch
"@ovr/db": patch
"@ovr/api": patch
"@ovr/builds": patch
"@ovr/queue": patch
---

Set `reducedMotion: "reduce"` in `ovr.config` or a story's `parameters.ovr` to capture with `prefers-reduced-motion: reduce`, so components with endless or load-time animations capture the same every time.
