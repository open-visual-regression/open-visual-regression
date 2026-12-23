---
"@ovr/web": patch
"@ovr/db": patch
---

Signing in through SSO cancels pending invitations, so people who join that way no longer appear twice in the users list. Admins can also remove invitations while SSO is on.
