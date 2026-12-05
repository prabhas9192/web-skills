# Operations (checklist section 22)

## 1. Monitoring — know before users tell you
| Signal | Minimum setup | Alert when |
|---|---|---|
| Uptime | external check every 1–5 min on home, login, checkout/API health | 2 consecutive failures |
| Client errors | error tracker (Sentry, Bugsnag, or self-hosted) with source maps, release tags | new error type, or spike vs. baseline |
| Server errors | 5xx rate from hosting/logs | above ~1% of requests for 5 min |
| Real-user performance | Core Web Vitals from real visitors (web-vitals library → analytics/RUM) | p75 LCP > 2.5s, INP > 200ms, CLS > 0.1 |
| Certificates & domain | expiry checks (ops-check.mjs, or the uptime tool) | < 30 days |
| Scheduled jobs | heartbeat ping from each cron/queue worker | missed ping |

Rules:
- Every alert has an owner and a written first response. An alert nobody acts on is noise — delete it.
- Error tracking must respect consent and never capture form values, tokens or full URLs with secrets.
- Keep a public or internal **status page** for apps with paying users.

## 2. Updates and patching
- Dependency bot (Dependabot/Renovate) grouped weekly for minor/patch, separate PRs for majors.
- Security advisories: patch critical/high within 72 hours of disclosure for anything internet-facing.
- CMS, plugins, themes (WordPress etc.) are the most-exploited surface — auto-update or patch weekly.
- Lockfile committed; CI runs `npm audit`/`pnpm audit` (or equivalent) and fails on critical.
- Plan framework major upgrades quarterly; don't let them stack up.

## 3. Backups and recovery
- What: database, uploaded files, CMS content, environment config (not secrets in plain text).
- How often: matches how much data you can afford to lose (RPO); daily is the floor for most sites.
- Where: a different account/region than production.
- **Restore test** at least quarterly — a backup that was never restored is a hope, not a backup.
- Write the recovery steps (RTO target, who does it) in the runbook.

## 4. Ownership and renewals
Keep `ops-register.md` in the repo (template in `assets/`):
- owner and backup owner per area (domain, hosting, email, payments, analytics, CMS)
- renewal dates: domain, TLS (if not automatic), paid fonts/images/icons licenses, SaaS plans, API keys with expiry
- where credentials live (password manager vault name — never the credentials)
- rollback procedure and last time it was tested
- `CODEOWNERS` so reviews route to the right people

## 5. Content hygiene
- Monthly link check (site-audit crawl or a link checker) and fix/redirect broken links.
- Quarterly content review: outdated prices, dates, team pages, screenshots, legal pages.
- Remove or `noindex` thin/obsolete pages; 301 redirect anything removed that had traffic.

## 6. Incident basics
- One channel for incidents, one person in charge per incident.
- Communicate early on the status page; fix second, explain third.
- Short blameless write-up: what happened, impact, fix, prevention.
