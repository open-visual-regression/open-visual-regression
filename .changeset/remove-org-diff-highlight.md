---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/api": patch
"@ovr/builds": patch
"@ovr/capture": patch
"@ovr/db": patch
---

The organization's diff highlight setting under **Settings → Builds** is removed. Diff images use exact unless `ovr.config` or a story sets `diff.highlight`. If you had switched your organization to smart, set `diff: { highlight: "smart" }` in `ovr.config` to keep it.
