---
type: llm
---

PASS if the reply gives a command that runs quick-check.mjs with --folder and the dist folder, and says that some faults can be listed as unsure or not checked, or explains the exit codes.
FAIL if it gives scores, starts a full review, or invents a command that is not quick-check.mjs.
