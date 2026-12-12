---
"@open-visual-regression/cli": minor
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/api": patch
"@ovr/builds": patch
"@ovr/capture": patch
"@ovr/db": patch
"@ovr/queue": patch
"@ovr/storybook-compat": patch
---

Set `deviceScaleFactor` in `ovr.config.ts` (1 to 3) for sharper snapshots, shown at the same size in the snapshot viewer. Changing it changes every snapshot once.
