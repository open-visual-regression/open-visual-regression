---
"@ovr/web": patch
"@ovr/worker": patch
"@ovr/capture": patch
"@ovr/builds": patch
---

**Reload page between screenshots** no longer reloads when only the viewport changes, and clears cookies and storage instead, so captures take about as long as they did before reloading was added.
