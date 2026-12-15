---
"@open-visual-regression/cli": patch
"@ovr/worker": patch
"@ovr/capture-browser": patch
---

In Chromium, a snapshot no longer waits 5 seconds or warns that an image request never finished when the browser replaced that request with another for the same image.
