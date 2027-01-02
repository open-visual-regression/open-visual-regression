---
"@open-visual-regression/cli": patch
"@ovr/web": patch
"@ovr/db": patch
---

CLI commands take a build's or snapshot's URL as well as its ID. Once the server is upgraded too, `ovr builds list --commit` also finds builds by short commit SHA.
