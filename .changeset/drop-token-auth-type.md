---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
---

Upgrading deletes any git access token that was saved while 0.36 was being installed. Projects already post checks as the GitHub App, so nothing else changes.
