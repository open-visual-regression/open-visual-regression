---
"@ovr/web": patch
"@ovr/db": patch
---

Each web app process opens one database connection pool instead of two, so it uses at most 10 connections instead of 20.
