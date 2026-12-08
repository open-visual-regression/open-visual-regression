---
"@ovr/web": patch
"@ovr/db": patch
---

The web app opens one database connection pool per process instead of three, so `DATABASE_POOL_MAX` caps the whole process and the `ovr_db_pool_*` metrics show the pool that serves requests.
