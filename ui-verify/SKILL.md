---
name: ui-verify
description: "Use when verifying any built website or web app via headless Chromium multi-viewport DOM audits, exhaustive interaction/form/nav crawling, React/Tailwind token checks, or independent screenshot taste reviews."
---

# UI Verify — Visual, DOM, Interaction & Taste Gate

Automated compliance + exhaustive interaction crawling + independent visual taste judgement in one toolkit.

## 1. Multi-Viewport Visual, A11y & Overlap Audit

Captures above-the-fold AND full-page screenshots (`-full.png`) across `1440px`, `375px`, and `320px` in light + dark themes:

```bash
node scripts/audit-run.mjs <path-or-url> --widths 1440,375,320 --themes light,dark --screenshots shots --smoke --strict
```

Checks built into `scripts/ui-audit.js`: WCAG 2.2 AA contrast, `320px` & `200%` zoom reflow, mobile `>= 44×44px` touch targets, `overlappingElements`, `misplacedSkipLink`, `titleBodyRatio`, LCP/oversized image perf, pre-consent leaks, and zero Unicode emoji chrome.

## 2. Exhaustive Interaction & Active-Nav Audit

Clicks every enabled button, link, tab, disclosure, and dialog, tests blur-first form validation + input preservation, checks `stuckNavLinks` across single-page `<nav>` links, and verifies History Back safety:

```bash
node scripts/interaction-audit.mjs <path-or-url> --strict
```

## 3. Codebase & Eval Suite Checks

```bash
node scripts/codebase-audit.mjs <project-dir> --strict
node scripts/eval-runner.mjs --inventory
```

## 4. Independent Taste Critic & Polish

Spawn a read-only reviewer subagent on `shots/*-full.png` and viewport PNGs using `references/taste-rubric.md` (ship bar `>= 21/25`, no axis `< 4`), and apply final subtractions from `references/polish-details.md`.
