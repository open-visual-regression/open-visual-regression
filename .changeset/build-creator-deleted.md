---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
"@ovr/builds": patch
"@ovr/reviews": patch
---

Deleting a user no longer deletes the builds uploaded with their API keys or the baselines they approved, and those API keys keep uploading instead of failing.
