---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/bull-board": patch
"@ovr/queue": patch
"@ovr/api": patch
---

Background jobs run on BullMQ 6, and queued jobs carry over. The `ovr_queue_jobs` metric no longer reports `state="paused"`, which was always zero, so drop it from any alerts.
