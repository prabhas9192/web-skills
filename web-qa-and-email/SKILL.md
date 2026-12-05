---
name: web-qa-and-email
description: "Use when generating Playwright E2E/regression suites, running HTTP/concurrency smoke checks, validating SPF/DKIM/DMARC DNS records, or auditing transactional/marketing email HTML and MIME deliverability."
---

# Web QA & Transactional Email

End-to-end automated regression scaffolding, concurrency smoke testing, and email deliverability enforcement.

## Scripts

```bash
node scripts/e2e-scaffold.mjs <target> --out e2e/smoke.spec.ts
node scripts/smoke-load.mjs <https://url-or-file> --strict
node scripts/email-lint.mjs <email.eml|email.html> --strict
node scripts/email-dns.mjs <domain.com> --strict
```

## References & Assets

- E2E strategy, cross-browser matrix & screen-reader protocol: `references/test-strategy.md`, `references/browser-matrix.md`, `references/screen-reader-pass.md`, `assets/playwright.config.ts`
- Email deliverability, BIMI/DMARC & table-safe dark-mode HTML: `references/deliverability.md`, `references/email-design.md`, `assets/base-email.html`
