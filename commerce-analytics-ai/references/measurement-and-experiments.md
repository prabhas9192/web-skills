# Measurement, Privacy-Safe Telemetry & Experiments (Checklist §16)

## 1. Key Events First — SDKs Second (§16)
Define a compact `tracking-plan.json` (`assets/tracking-plan.json`) tied directly to the primary goal in `site-strategy`:
- Name events with consistent `object_action` snake_case (`signup_completed`, `checkout_started`, `purchase_completed`, `contact_submitted`).
- Never instrument "track everything" autocapture on authenticated dashboards containing sensitive fields unless sensitive inputs/DOM regions are explicitly masked.

## 2. Consent-Aware & Cookieless Telemetry (§13 & §16)
- **Before consent (and whenever `navigator.globalPrivacyControl === true`)**: never fire cookie-setting analytics/marketing pixels or load third-party tracker scripts. Queue or initialize cookie-based SDKs only inside the explicit opt-in callback (`production-ui/references/cookies-consent-and-privacy.md`).
- **Cookieless option**: privacy-first tools (Plausible, Umami, Fathom, self-hosted server logs) without cross-site identifiers or persistent device storage avoid banner clutter on content sites where jurisdiction allows; still scrub URLs and respect GPC/opt-out.
- **Zero PII in events**: never send email addresses, full names, phone numbers, IP addresses, session tokens, or `?email=` query strings to analytics or crash reporters. Configure Sentry with `sendDefaultPii: false` and `beforeSend` scrubbing.

## 3. Funnels, Error Tracking & Session Insights (§16)
- Connect core steps (`landing -> signup_started -> signup_completed -> first_value_action` or `cart -> checkout_started -> purchase_completed`) to find step drop-offs before changing copy or layout.
- Pair funnel analytics with error monitoring (release-tagged source maps uploaded privately in CI) and rage-click / dead-click signals (backed locally in CI by `ui-refine/scripts/interaction-audit.mjs`).

## 4. A/B Testing Only When Traffic Supports It (§16)
Most pre-growth websites lack the sample size to detect realistic 10–20% relative lifts within a sensible test window:
- Standard two-proportion sample size (`alpha = 0.05` two-sided, `power = 0.80`) for `baseline = 3%` and `+20%` relative lift (`3.0% -> 3.6%`) requires **~13,700 visitors per variant (~27,400 total)**.
- At 300 daily visitors, that single test needs **91 days** — by which time seasonality and repeat-visitor cookies pollute results.
- Rule of thumb: if `--ab-calc` estimates **> 42 days (6 weeks)** per experiment, skip A/B split tests and fix qualitative clarity, speed, broken forms, and pricing friction directly.
- Never stop a test early when a mid-test p-value briefly dips below `0.05` (sequential peeking inflates false positives to 25%+).
