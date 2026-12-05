# Test strategy

## What deserves which kind of test
| Level | Use for | Tools | Speed |
|---|---|---|---|
| Static | types, lint, a11y lint, design-token drift | TypeScript, ESLint (jsx-a11y), codebase-audit.mjs | seconds |
| Unit | pure logic: price calc, validation rules, formatters, reducers | Vitest/Jest | ms per test |
| Component | a component's states and interactions in isolation | Testing Library, Storybook interaction tests | fast |
| Page audit | layout, contrast, overflow, dead clicks, a11y basics | audit-run, interaction-audit, site-audit | ~10s/page |
| End-to-end | critical user flows through real UI + backend | Playwright | seconds per flow |
| Visual regression | unintended visual change | Playwright screenshots, Chromatic | per page |
| Manual | real devices, screen readers, "does this feel right" | humans | slow — schedule it |
| Load/smoke | latency and errors under concurrency | smoke-load.mjs, k6, Artillery | minutes |

Rule of thumb: many unit tests, some component tests, a **few** e2e tests that cover the money
paths, audits on every page, and a scheduled manual pass. E2E for everything is slow and flaky.

## Critical-flow checklist (each flow)
- Happy path completes and shows the right confirmation.
- Validation: empty submit, invalid input, server error (mock a 500) — input is preserved.
- Double-submit doesn't create duplicates.
- Back/refresh mid-flow behaves sensibly (no resubmit prompt, no lost progress where avoidable).
- Works logged-out vs. logged-in where relevant; session expiry mid-flow recovers.
- Keyboard-only completion possible.
- Emails/side effects actually happen (use a test inbox like Mailpit/Mailosaur in staging).

## Writing e2e tests that don't flake
- Select by role and accessible name (`getByRole('button', { name: 'Create invoice' })`), not CSS classes.
- Never `sleep`; wait for a visible outcome (`await expect(...).toBeVisible()`).
- Each test sets up its own data (API seed or fixture) and doesn't depend on test order.
- Stub third parties (payments sandbox, email capture), never hit real ones in CI.
- Run against a production build, not the dev server.

## Test data
- Realistic edge data: long names, unicode (é, ü, 日本), RTL text, emoji in user content,
  zero/one/many items, very large numbers, past/future dates, time-zone boundaries.
- Payment test cards from the provider's docs only; never real card numbers.

## Accessibility testing beyond audits
Automated tools catch roughly a third of real issues. Before launch, do one keyboard-only pass
and one screen-reader pass (NVDA + Firefox on Windows, VoiceOver + Safari on Mac/iOS, TalkBack on
Android) on the critical flows.

## Definition of done for a release
- All e2e green in 3 engines; audits pass in strict mode on key pages
- Manual device pass done for changed flows
- No open severity-1/2 defects; known issues documented
- Rollback tested (see site-operations)
