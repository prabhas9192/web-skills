---
tags: [ui-skills, track-b, forms, interaction]
max_turns: 45
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Users are complaining that `checkout.html` has buttons that do nothing, accidentally submits when clicking the promo tag chip, wipes their name/address if they mistype their email, and breaks the Back button across tabs. Fix every functional and UX bug so both `audit-run.mjs --strict` and `interaction-audit.mjs --strict` pass.

Input files: checkout.html
