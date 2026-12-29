---
"@ovr/capture": patch
"@ovr/web": patch
"@ovr/worker": patch
---

Worker shutdowns no longer log `job failed` errors for captures that will run again. Web logs no longer show false page errors, and real ones include their cause.
