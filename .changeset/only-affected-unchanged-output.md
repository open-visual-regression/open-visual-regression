---
"@open-visual-regression/cli": minor
"@ovr/storybook-compat": patch
---

`--only-affected` ignores edits that only change types, comments or formatting, so a type change in a shared module no longer captures every story that uses it.
