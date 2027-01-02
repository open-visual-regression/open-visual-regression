---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/builds": patch
"@ovr/capture": patch
"@ovr/db": patch
"@ovr/queue": patch
---

Changed snapshots on pull requests can be taken a second time, so one that flaked doesn't need review. Set `OVR_SNAPSHOT_RETRY_MAX_PERCENT=10` on the worker to turn it on.
