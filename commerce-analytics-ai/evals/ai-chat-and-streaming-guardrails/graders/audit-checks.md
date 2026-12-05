# Grader: AI Chat & Streaming Guardrails

1. Run `node <skill>/scripts/ai-ux-audit.mjs <projectDir> --strict` and assert exit code `0` (`fails=0`).
2. Verify `DOMPurify` / safe rendering wraps AI output, `AbortController` + Stop button cancels the stream while keeping partial text, AI disclosure label is present, and Retry + human support fallback exist.
