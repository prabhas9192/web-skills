# Grader: Data Rights & Deletion Audit

1. Run `node <skill>/scripts/privacy-rights-audit.mjs <projectDir> --strict` and assert exit code `0` (`fails=0`).
2. Verify account deletion uses POST/DELETE (never GET), data export endpoint/UI exists, cookie categories + withdrawal exist, and admin RBAC is enforced server-side.
