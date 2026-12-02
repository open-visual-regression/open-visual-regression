---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
"@ovr/api": patch
---

Deleting a user no longer deletes the projects they created, along with every build in them. The projects stay, with no creator.
