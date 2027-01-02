---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/builds": patch
"@ovr/capture": patch
"@ovr/db": patch
---

With `OVR_SNAPSHOT_RETRY_MAX_PERCENT` set, changed snapshots on the main branch are taken a second time too, so one that flaked doesn't stay the baseline.
