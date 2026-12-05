---
name: site-launch
description: "Use when preparing any website or web app for production launch across SEO, security headers/CSP, server/upload safety, DNS/hosting, strategy/jurisdiction docs, page-weight budgets, and unified 9-pillar automated verification."
---

# Site Launch — Pre-Launch, Security, Infra & Ops Gate

## Unified One-Command Audit

Auto-detects HTML/repo/URL targets and runs every applicable pillar across UI, interactions, SEO/security/legal (`site-audit.mjs`), strategy/content, infrastructure, operations budgets, codebase tokens, security hygiene, commerce, analytics, consumer rights, AI UX, and `.eml` emails:

```bash
node scripts/website-audit.mjs <project-dir | index.html | https://...> --strict
```

## Individual Launch Scripts

| Pillar | Script | Reference |
|---|---|---|
| SEO, OG, JSON-LD, CSP, CLS/LCP, legal links | `scripts/site-audit.mjs` | `references/launch-engineering.md` |
| Auth, SSRF, SQLi/XSS, upload safety | `scripts/security-code-audit.mjs` | `references/server-security-and-uploads.md` |
| Strategy brief, jurisdiction, L10n, legal/404 | `scripts/strategy-content-audit.mjs` | `references/strategy-and-jurisdictions.md` |
| HTTPS, headers, CI workflows, Dependabot, backups | `scripts/infra-audit.mjs` | `references/dns-hosting-envs.md`, `references/repo-build-rum.md` |
| Asset weight (`<= 1.5MB` / `<= 40` requests), ops ledger | `scripts/ops-check.mjs` | `references/operations.md`, `references/growth.md` |

Starter templates in `assets/` (`dependabot.yml`, `ui-quality.yml`, `ops-register.md`, `site-brief.md`, `legal-and-error-templates.md`).
