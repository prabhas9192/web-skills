---
name: web-builder
description: "Use when building or redesigning a production-grade website, web app, dashboard, or interactive HTML deck end-to-end with verified OKLCH palettes, responsive topology diversity, inverse typographic hierarchy, safe browser state, and zero pre-consent leaks."
---

# Web Builder — Unified Production Architecture

Ship distinctive, accessible, legally compliant web interfaces and applications without generic AI clones or heavy context bloat.

## Stage 1 — Positioning, Topology & Progressive Disclosure

1. **Answer 4 positioning questions first:** Narrative role · Viewing distance · Visual temperature · Capacity check.
2. **Existing site / app?** Read `references/redesign-protocol.md` and lock **Protected Contracts** (route slugs, form names, legal links, ARIA anchors) before editing.
3. **Pick archetype + distinct layout topology:** Read `references/website-archetypes.md` (§5) so you never reuse a uniform `5/7 split hero + 4 stat columns` clone. Pair with `references/design-calibration.md` (tune **Five Dials** away from uniform `mid`).
4. **Anchor style lookup (1 file max):** Check `references/style-recipes/INDEX.md` and open **at most ONE** matching recipe file.
5. **Load only triggered domain guides:**

| Reference | When needed |
|---|---|
| `references/functional-integrity.md` | Forms, filters, URL/Back-button state, single-page nav active tracking |
| `references/cookies-consent-and-privacy.md` | Public sites, tracking banners, self-hosted fonts, GPC/DPDP/GDPR compliance |
| `references/production-readiness.md` | Media framing, quiet zones, Core Web Vitals/LCP, SEO/print, headless primitives |
| `references/visuals-and-charts.md` | KPIs, sparklines, analytical charts, SVG-geometry vs HTML-label diagrams |
| `references/keyboard-and-shortcuts.md` | Power tools with `Mod+K` palettes (keep shortcuts quiet in public site headers) |
| `references/navigation-menus.md` | Complex header navbars, context menus, split buttons |
| `references/html-deck-mode.md` | Browser-based Editorial or Swiss slide decks with presenter mode |
| `references/real-codebases.md` | React / Next.js / Vite / Tailwind / shadcn/ui codebases |
| `references/failure-patterns.md` | Pre-flight guard against zigzag monotony, cardification, and CSS shape fakes |

## Stage 2 — Verified OKLCH Tokens

Generate tokens via script — never guess hex pairs by eye:

```bash
node ../ui-color/scripts/palette.mjs --accent "<hex>" --tint 0.01 --neutral-hue <auto|warm|cool> --css tokens.css
```

## Stage 3 — Production Floor (Always Enforced)

1. **Typography & inverse weight ladder:** Keep display/hero numerals (`>= 48px`) crisp at `400` (`200–300` in thin Swiss scales) and small body/caption text at `400–600` (**never `300` weight on `<= 16px` copy**). Cap font sizes `<= 6`, use `rem` units, `tabular-nums`, single horizontal canvas padding axis, and `text-wrap: balance` on headings/captions.
2. **Screen-reader labels vs `.skip-link`:** Reserve `.skip-link` strictly for top `<a href="#main">`; always use clipped `.sr-only` on search/form labels so `position: relative` wrappers never float badges over preceding subtitles.
3. **Active nav state sync:** Move `aria-current="page"` synchronously on click, `hashchange`, and scroll (`800ms` click lock during smooth scroll).
4. **Quiet public chrome:** Never broadcast `(Ctrl+K)` strings inside public website header buttons (`Search` / `Quick finder`); reserve `<kbd>` badges for power tools, menus, and palettes.
5. **Media & SVG discipline:** Standardize container ratios (`16:9`, `16:10`, `4:3`, `1:1`) with `object-fit: cover; object-position: center 14%–35%` on photography and `contain` on UI captures/diagrams; keep `<svg>` strictly geometric with readable labels in HTML.

## Stage 4 & 5 — Mandatory Verification

Run `../ui-verify/SKILL.md` (`audit-run.mjs --screenshots shots --smoke --strict`, `interaction-audit.mjs --strict`, independent `ui-critic` review via `../ui-verify/references/taste-rubric.md`) and `../site-launch/SKILL.md` (`website-audit.mjs --strict`).
