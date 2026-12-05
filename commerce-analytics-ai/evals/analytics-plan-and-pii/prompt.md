---
tags: [analytics, privacy, pii, sentry, tracking-plan]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Audit `index.html`, `app.js`, and `tracking-plan.json` using `web-analytics`. Gate analytics behind consent, remove email/phone PII from event properties, align emitted event names to `tracking-plan.json`, and disable `sendDefaultPii` on Sentry so `analytics-audit.mjs --strict` exits 0.
