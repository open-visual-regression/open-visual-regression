---
"@open-visual-regression/cli": minor
"@ovr/storybook-compat": patch
---

`--only-affected` no longer captures every story when a file no story imports changes, like a `package.json` script. Set `onlyAffected.staticDirs` if OVR can't read your Storybook's static folders.
