---
"@ovr/web": minor
---

**Breaking:** With SSO, web sessions only work while the proxy forwards a valid token, so people who leave lose access, including through access tokens, within a week.

- With oauth2-proxy, set `cookie_refresh` to less than the token's lifetime. Otherwise people see the forbidden page once their token expires.
- Don't let all of `/api/rpc/` bypass the proxy at an ingress or load balancer. Match the `Authorization: Bearer ovr_` header instead.
