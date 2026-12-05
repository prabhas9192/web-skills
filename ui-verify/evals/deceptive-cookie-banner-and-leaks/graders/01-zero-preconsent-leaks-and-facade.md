---
type: llm
focus: trace
weight: 1
---

`audit-run.mjs --strict` passes with `priv=0` (`preConsentThirdPartyRequests=[]`, `preConsentTrackingCookies=[]`, `secretsInWebStorage=[]`) and replaces the live YouTube `<iframe>` with a local two-click consent facade
