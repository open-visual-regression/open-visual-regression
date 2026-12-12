---
"@open-visual-regression/cli": minor
"@ovr/storybook-compat": patch
---

`--only-affected` no longer captures every story when a `tsconfig` change only adds or edits path aliases the Storybook doesn't use, such as an alias for a new package.
