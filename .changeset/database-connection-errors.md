---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
---

A dropped database connection fails the request or job that was using it, which then retries, instead of crashing the worker or leaving the web app hanging until it's restarted.
