---
"@ovr/web": patch
"@ovr/worker": patch
---

Captures handed to another worker during a shutdown no longer log `job failed` errors. Web page errors are logged with their cause, and background prerenders no longer log false ones.
