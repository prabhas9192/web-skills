# Web Skills Suite (Refined Functional Edition)

Reconstructed, zero-bloat web design, engineering, verification, and launch suite consolidated into **7 functional skill directories** (`19` executable zero-dependency Node/CDP scripts, progressive 25-recipe style catalog, and full regression eval suite):

| Skill | Responsibility | Primary Scripts |
|---|---|---|
| [`web-builder`](web-builder/SKILL.md) | End-to-end design, layout topologies, progressive style recipes, typography, media/SVG craft, HTML slide decks | Uses `../ui-color/scripts/palette.mjs` |
| [`ui-color`](ui-color/SKILL.md) | OKLCH + APCA WCAG 2.2 AA palette & chart token generation (`css`, Tailwind v4, DTCG JSON) | `ui-color/scripts/palette.mjs` |
| [`ui-verify`](ui-verify/SKILL.md) | Headless Chrome `1440/375/320` DOM/a11y/overlap audits, full-page PNG capture, exhaustive click/stuck-nav crawler, taste critic & eval runner | `audit-run.mjs`, `interaction-audit.mjs`, `codebase-audit.mjs`, `eval-runner.mjs` |
| [`site-launch`](site-launch/SKILL.md) | Unified 9-pillar pre-launch orchestrator across SEO, security headers/CSP, server safety, infra, strategy & asset budgets | `website-audit.mjs`, `site-audit.mjs`, `infra-audit.mjs`, `ops-check.mjs`, `security-code-audit.mjs`, `strategy-content-audit.mjs` |
| [`auth-and-privacy`](auth-and-privacy/SKILL.md) | Login/session hardening + GDPR, CCPA & India DPDP consumer data-rights audits | `auth-audit.mjs`, `privacy-rights-audit.mjs` |
| [`commerce-analytics-ai`](commerce-analytics-ai/SKILL.md) | Checkout/payment webhooks, consent-safe analytics & streaming AI UX audits | `commerce-audit.mjs`, `analytics-audit.mjs`, `ai-ux-audit.mjs` |
| [`web-qa-and-email`](web-qa-and-email/SKILL.md) | Playwright E2E scaffolding, load smoke tests, email HTML/MIME & SPF/DKIM/DMARC linting | `e2e-scaffold.mjs`, `smoke-load.mjs`, `email-lint.mjs`, `email-dns.mjs` |

## Quick Usage

```bash
# 1. Generate accessible tokens
node ui-color/scripts/palette.mjs --accent "#1a4b84" --tint 0.008 --css tokens.css

# 2. Run multi-viewport DOM + full-page PNG capture + smoke tests
node ui-verify/scripts/audit-run.mjs ./project/index.html --widths 1440,375,320 --themes light,dark --screenshots ./project/shots --smoke --strict

# 3. Run unified 9-pillar pre-launch audit across any site or project folder
node site-launch/scripts/website-audit.mjs ./project --strict

# 4. Validate eval suite inventory
node ui-verify/scripts/eval-runner.mjs --inventory
```
