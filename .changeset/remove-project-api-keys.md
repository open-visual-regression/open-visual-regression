---
"@ovr/web": minor
"@ovr/worker": minor
"@open-visual-regression/cli": minor
"@ovr/api": minor
"@ovr/db": patch
---

**Breaking:** API keys belong to the organization, and every upload names its project. Keys created on a project's settings page are deleted on upgrade and stop working.

- Create a key under **Settings → Organization** and use it in CI.
- Set `project` in `ovr.config` or pass `--project` to `ovr upload storybook`.
