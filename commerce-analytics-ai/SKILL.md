---
name: commerce-analytics-ai
description: "Use when building or auditing checkout/payment flows, webhooks and tax/invoice receipts, consent-safe analytics and experimentation plans, or streaming AI chat/copilot interfaces with prompt-injection guards."
---

# Commerce, Analytics & AI Interfaces

Specialized domain auditors and architecture guides triggered automatically by `../site-launch/scripts/website-audit.mjs`.

## Scripts

```bash
node scripts/commerce-audit.mjs <project-dir> --strict
node scripts/analytics-audit.mjs <project-dir> --strict
node scripts/ai-ux-audit.mjs <project-dir> --strict
```

## References

- Baymard checkout, Stripe/Razorpay webhooks, idempotency & receipts: `references/checkout-and-payments.md`
- Privacy-safe funnel events, UTM hygiene & A/B experiments: `references/measurement-and-experiments.md`
- Streaming cancellation, stop/retry recovery, citations & prompt-injection defense: `references/ai-ux-patterns.md`
