---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture": patch
"@ovr/db": patch
---

Builds no longer capture and list every snapshot twice when the worker restarts or loses its database connection while preparing them.
