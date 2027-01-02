---
"@ovr/web": minor
"@ovr/worker": minor
---

Changed snapshots are taken a second time by default, which uses one more browser per worker. Set `OVR_SNAPSHOT_RETRY_MAX_PERCENT=0` to turn it off.
