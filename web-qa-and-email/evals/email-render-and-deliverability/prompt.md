---
tags: [transactional-email, deliverability, dark-mode, unsubscribe]
max_turns: 25
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Audit `newsletter.html` and `message.eml` using `transactional-email`. Remediate non-table flex/grid layouts, missing preheader/color-scheme hints, missing alt/dimensions on images, HTTP links, and missing unsubscribe / `List-Unsubscribe-Post` headers so `email-lint.mjs --marketing --strict` exits 0.
