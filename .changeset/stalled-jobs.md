---
"@ovr/worker": patch
---

A build no longer hangs until it's marked as failed when a worker is killed twice while it takes the same snapshots. Those snapshots show an error instead.
