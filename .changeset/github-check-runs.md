---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/git-status": patch
---

**Breaking:** OVR posts GitHub checks in place of commit statuses, under the same names, so the GitHub App needs only the **Checks: Read and write** permission. If branch protection requires OVR's check from a specific source, change it to your GitHub App.
