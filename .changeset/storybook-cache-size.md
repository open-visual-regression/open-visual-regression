---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/builds": patch
---

Workers no longer pause after each Storybook download to measure every build in their cache, so a long-running worker stays as fast as a new one.
