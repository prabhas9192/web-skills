---
tags: [ecommerce, payments, stripe, checkout, invoices]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Audit `checkout.html`, `receipt.html`, and `payments.js` using `commerce-and-payments`. Remove raw card fields in favor of hosted fields, display tax/shipping/currency upfront with a guest checkout option, add `@media print` receipt styling, and add webhook signature checks + idempotency keys so `commerce-audit.mjs --strict` exits 0.
