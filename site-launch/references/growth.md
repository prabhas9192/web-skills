# Growth & beyond (checklist section 23)

Each item has an **only if** — doing these without the condition wastes effort or makes the site worse.

## Conversion optimization
Only if: you have analytics with consent and enough traffic to see differences.
- Start from the funnel: where do people drop (landing → signup → activation → purchase)?
- Fix obvious friction first (slow pages, broken forms, unclear pricing) — this beats any A/B test.
- A/B test only with sample sizes that can detect the change you expect; pre-register the metric;
  don't stop tests early when they look good.
- Never "optimize" with dark patterns (fake scarcity, confirmshaming, hidden costs) — they're
  illegal in many markets and erode trust.

## Regression budgets in CI
Only if: a team ships changes regularly. (For a solo static site, a monthly manual run is enough.)
Budgets worth enforcing on every PR:
| Budget | Starting value |
|---|---|
| ui-audit score per page/width | no drop vs. main; ≥ 90 for new pages |
| contrast failures, overflow, a11y errors | 0 |
| dead clicks (interaction-audit) | 0 |
| page weight (HTML+CSS+JS+img+fonts) | marketing ≤ 1.5 MB, app shell ≤ 1 MB, transfer size |
| JS per route | ≤ 300 KB compressed for marketing, set per app |
| Lighthouse/CWV lab metrics | LCP ≤ 2.5s, CLS ≤ 0.1, TBT ≤ 200ms on mid-tier mobile profile |
Template: `assets/ui-quality.yml`.

## PWA
Only if: users return frequently, use it on phones, or need offline (field work, travel, notes).
- Manifest: `name`, `short_name`, `start_url`, `display: standalone`, `theme_color`, icons 192 & 512
  (plus a maskable icon).
- Service worker: cache the app shell and an offline page; network-first for data; versioned caches
  cleaned on activate. Never cache authenticated API responses without care.
- Push notifications: only after a user action shows clear value; easy to turn off.
- An installable site that breaks offline is worse than a plain site — test airplane mode.

## Internationalization expansion
Only if: entering a new language/market.
- Locale-aware formats via `Intl`; `lang` and `hreflang`; RTL support where needed.
- Translations by people for product copy; machine translation flagged for review.
- Regional compliance per market: privacy (GDPR/UK GDPR, CCPA/CPRA, DPDP India, LGPD Brazil),
  consumer law, accessibility (European Accessibility Act for EU commerce), tax display.

## Sustainability
Always cheap to do; mostly the same work as performance.
- Page weight is the main lever: compress and resize images (AVIF/WebP), subset fonts, cut unused JS.
- Avoid autoplay video and heavy ambient animation; respect reduced motion and save-data.
- Cache aggressively; serve from a CDN near users.
- Prefer hosting that publishes renewable-energy use.
- Dark mode saves energy only on OLED screens — offer it for users, not as a green claim.
- Don't publish precise "grams of CO₂ per page" claims unless you name the model used; estimates vary widely.

## Design-system documentation
Only if: more than one team or product builds UI.
- Storybook (or similar) with every component and its states; tokens documented from the source
  of truth (ui-color output, `tokens.css`).
- Usage rules next to each component ("use for…, don't use for…").
- Visual regression tests on stories in CI.

## AI features
Only if: the AI genuinely does the job better than a form or a rule.
- Label AI-generated content and actions clearly.
- Show progress for long waits; always allow Stop/Cancel; keep the user's input
  (see `../../web-builder/references/feedback-and-overlays.md` §3).
- Let users edit or reject AI output before it's applied; never let it take irreversible actions alone.
- Provide a human or non-AI fallback path, and a way to report bad output.
- Disclose data use: what's sent to which provider, retention, whether it trains models.
