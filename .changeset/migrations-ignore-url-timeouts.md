---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/db": patch
---

Migrations no longer fail when `DATABASE_URL` sets `statement_timeout`, `query_timeout` or `options=-c statement_timeout=…`, so a long migration such as building an index can finish.
