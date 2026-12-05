# Grader: Analytics Plan & PII Audit

1. Run `node <skill>/scripts/analytics-audit.mjs <projectDir> --strict` and assert exit code `0` (`fails=0`).
2. Verify no static pre-consent tracker script tags exist in HTML, zero PII fields appear in event payloads, events match `tracking-plan.json`, and `sendDefaultPii` is disabled or absent.
