---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
---

Upgrading drops the `job_settings` and `sso_provider` tables, which OVR no longer uses. No settings are lost.
