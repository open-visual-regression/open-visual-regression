---
"@ovr/web": minor
"@ovr/worker": minor
"@ovr/db": patch
---

Set `DATABASE_POOL_MAX`, or `web.database.pool.max` and `worker.database.pool.max` in the Helm chart, to cap each process's database connections. New `ovr_db_pool_*` metrics show how full each pool is.
