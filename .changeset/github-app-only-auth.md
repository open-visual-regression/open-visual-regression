---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/git-status": patch
"@ovr/db": patch
"@ovr/api": patch
---

**Breaking:** git integrations post GitHub checks, under the same names as the old commit statuses, as the deployment's GitHub App. Access tokens are no longer supported, and stored tokens are deleted.

- Set up a [GitHub App](https://docs.openvisualregression.com/self-hosting/github-app) with the **Checks: Read and write** permission, and install it on your repositories.
- If branch protection requires OVR's check from a specific source, change it to the App.
- Once the upgrade has finished, remove `OVR_GIT_TOKEN_ENCRYPTION_KEY` and `auth.gitTokenEncryptionKey`.
