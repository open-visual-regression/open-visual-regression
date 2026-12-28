---
"@ovr/capture": patch
"@ovr/capture-browser": patch
"@ovr/web": patch
"@ovr/worker": patch
---

Snapshots no longer fail when a page logs thousands of messages. The logs keep the first 1,000 console messages and 1,000 page errors, and say how many were dropped.
