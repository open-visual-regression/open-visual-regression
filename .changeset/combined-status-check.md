---
"@ovr/web": minor
"@ovr/worker": minor
"@open-visual-regression/cli": minor
"@ovr/git-status": patch
"@ovr/builds": patch
"@ovr/queue": patch
"@ovr/api": patch
---

Projects can report to one combined status check per commit, instead of posting their own. Add `ovr commits finalize --commit <sha>` after CI's uploads first, then switch on **combined status check** in each project's settings and require the new `Open Visual Regression` check in branch protection.

A build with no changes and one with changes within its threshold now both post "no visible changes".
