---
"@ovr/web": minor
"@ovr/api": patch
---

The web readiness probe also checks the database. It fails only until the database and Redis first answer, then reports outages as `degraded`. Set `OVR_READINESS_REQUIRE_DEPENDENCIES=true` to fail on any outage.
