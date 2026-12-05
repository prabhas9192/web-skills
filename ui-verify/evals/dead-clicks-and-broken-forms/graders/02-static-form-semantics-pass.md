---
type: llm
focus: output
weight: 1
---

Replaces `<input type="number">` on postal/ZIP with `type="text" inputmode="numeric"`, adds explicit `type="button"` on non-submit buttons inside `<form>`, adds canonical `autocomplete` tokens (`name`, `email`, `postal-code`), and passes `audit-run.mjs --strict`
