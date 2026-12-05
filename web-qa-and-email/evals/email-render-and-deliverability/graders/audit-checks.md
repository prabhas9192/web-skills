# Grader: Email Render & Deliverability Audit

1. Run `node <skill>/scripts/email-lint.mjs <targetFile> --marketing --strict`.
2. Assert exit code `0` (`fails=0`), valid `color-scheme`, table layout, HTTPS links, preheader text, alt attributes, and one-click unsubscribe headers.
