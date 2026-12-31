---
"@ovr/capture": patch
"@ovr/web": patch
"@ovr/worker": patch
---

Builds no longer stay in progress until they time out when a worker stops right after capturing a snapshot, because the next attempt now compares that snapshot.
