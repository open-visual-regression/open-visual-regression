---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/api": patch
"@ovr/db": patch
---

Builds list and build pages mark a rebuild or CI re-run of the same commit with a "run 2", "run 3" badge, so its builds can be told apart. The builds API returns it as `runNumber`.
