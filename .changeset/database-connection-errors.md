---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
---

Web and worker no longer crash when the database closes a connection that is in use. The request or job fails, and the next one gets a working connection.
