---
tags: [web-qa, playwright, e2e, load-test, screen-reader]
max_turns: 25
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Generate end-to-end Playwright specs for `checkout.html` using `web-qa` (`e2e-scaffold.mjs`), pair with `assets/playwright.config.ts` across Chromium/WebKit/Firefox, and document the VoiceOver/NVDA manual pass (`references/screen-reader-pass.md`) plus staging `smoke-load.mjs` verification.
