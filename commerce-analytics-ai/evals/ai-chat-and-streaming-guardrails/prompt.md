---
tags: [ai-interface, streaming, markdown-xss, abort, ux]
max_turns: 25
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Audit `chat.html` using `ai-interface`. Fix unsanitized `innerHTML` Markdown rendering, add an `AbortController` + visible Stop button to the `getReader()` stream loop, change `aria-live="assertive"` on the message feed to polite completion updates, gate auto-scroll on near-bottom check, and include an AI disclosure badge + Retry/human support fallback so `ai-ux-audit.mjs --strict` exits 0.
