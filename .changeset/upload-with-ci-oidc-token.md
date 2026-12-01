---
"@open-visual-regression/cli": minor
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/api": patch
---

CI jobs can upload without an API key: set `OVR_TRUSTED_ISSUERS` (Helm: `auth.trustedIssuers`), give GitHub Actions jobs `id-token: write`, and set `project` in `ovr.config`. See [Trusted issuers](https://docs.openvisualregression.com/self-hosting/trusted-issuers).
