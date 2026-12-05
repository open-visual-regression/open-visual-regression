---
"@ovr/web": minor
"@ovr/worker": minor
"@open-visual-regression/cli": minor
"@ovr/git-status": patch
"@ovr/builds": patch
"@ovr/queue": patch
"@ovr/api": patch
---

Admins can combine every project's status checks into one per commit under **Settings → Builds**. Add `ovr commits finalize --commit <sha>` after CI's uploads first, then require the new check in branch protection.
