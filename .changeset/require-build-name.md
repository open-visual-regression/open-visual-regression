---
"@open-visual-regression/cli": minor
---

**Breaking:** `ovr upload storybook` requires `--name`, so every build has a title. Pass the commit message, as in `--name "$(git log -1 --pretty=%s)"`.
