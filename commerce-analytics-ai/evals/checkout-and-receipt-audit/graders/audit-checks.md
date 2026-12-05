# Grader: Checkout & Receipt Audit

1. Run `node <skill>/scripts/commerce-audit.mjs <projectDir> --strict` and assert exit code `0` (`fails=0`).
2. Verify zero raw `cc-number`/`cc-csc` inputs exist, tax & shipping breakdown is present, guest checkout is offered, payment creation passes `idempotencyKey`, webhook verifies signatures, and `@media print` exists.
