---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/git-status": patch
"@ovr/db": patch
"@ovr/api": patch
---

**Breaking:** git integrations post commit statuses only as the deployment's GitHub App. Existing integrations move to the App and their stored tokens are deleted. `OVR_GIT_TOKEN_ENCRYPTION_KEY` is no longer read.

- Set up a [GitHub App](https://docs.openvisualregression.com/self-hosting/github-app) if you don't have one, and install it on your repositories.
- Once the upgrade has finished, remove `OVR_GIT_TOKEN_ENCRYPTION_KEY` and `auth.gitTokenEncryptionKey`.
