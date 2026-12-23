---
"@ovr/web": patch
"@ovr/db": patch
---

Signing in through SSO cancels pending invitations, so people who join through SSO no longer appear twice in the users list. Admins can also remove leftover invitations while SSO is on.
