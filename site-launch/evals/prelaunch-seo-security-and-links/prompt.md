---
tags: [site-readiness, seo, security, pre-launch]
max_turns: 45
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Prepare `index.html` for public SaaS launch (`--profile saas`). Run the site-readiness checks, fix all SEO, social preview, CSP/security, broken link/image, print, JS-disabled, and legal-link gaps, and verify that both `site-audit.mjs --strict` and `audit-run.mjs --strict` pass.

Input files: index.html
