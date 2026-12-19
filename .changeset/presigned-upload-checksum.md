---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/storage": patch
---

Build uploads no longer fail with `400 Bad Request` on rustfs 1.1.0 and other S3-compatible stores that check upload checksums.
