---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/builds": patch
"@ovr/api": patch
"@open-visual-regression/cli": minor
---

**Breaking:** CI jobs can no longer upload with their OIDC token, and `OVR_TRUSTED_ISSUERS` (Helm: `auth.trustedIssuers`) is removed. Upload with an organization API key instead.
