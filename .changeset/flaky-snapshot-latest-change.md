---
"@ovr/web": patch
"@ovr/db": patch
---

Flaky detection remembers each flaky screenshot's most recent change. This adds a migration, and screenshots that are already flagged pick it up on the next detection run.
