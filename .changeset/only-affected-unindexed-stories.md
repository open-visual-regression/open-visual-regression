---
"@open-visual-regression/cli": minor
"@ovr/storybook-compat": patch
---

`--only-affected` no longer captures every story when a change reaches a story file that has no stories in the build, for example one using `excludeStories`.
