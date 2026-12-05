# Benchmarks — measured top-tier sites (5 Dec 2026, 1440×900, light)

Measured in Headless Chromium across flagship cohorts. Re-measure periodically
(`flagship-check.mjs <url> --raw`); sites change.

| Site | Category | Typeface | H1 / display | Weight | Tracking | Type sizes | Hero media | Page length | Motion |
|---|---|---|---|---|---|---|---|---|---|
| linear.app | SaaS | Inter Variable + Berkeley Mono | 64px / lh 1.0 | 510 | −2.2% | 13 | live product UI (dark) | 11 screens | 218 CSS keyframes, 1 scroll-driven rule |
| stripe.com | SaaS / fintech | Söhne (licensed) + Source Code Pro | 48px / lh 1.15 | 300 | −2.0% | 14 | WebGL gradient (4 canvases) + product UI | 16.5 screens | WebGL, small radii 4–6px |
| apple.com/iphone | product launch | SF Pro Display / Text | 80px / lh 1.05 | 600 | −1.5% | 10 | product renders, large rounded tiles (28px) | 24 screens | 77 keyframes, 4 scroll-driven rules |
| rapha.cc | cycling commerce | Trade Gothic (licensed) + Rapha Serif | 44px caps | 700 | **+5%** (tracked caps) | 8 | full-bleed product photograph | 4.5 screens | minimal (15 keyframes) |
| canyon.com | cycling commerce | CanyonWeb (custom) | 120px display line | 400 | normal | 6 | full-bleed riding **video** (63 videos on page) | 5.5 screens | video-led, 20px radii |

## What each teaches
- **Linear** — a dark canvas and real product UI as imagery; a single variable font at an
  in-between weight (510) reads more refined than 500/600; huge keyframe count but every one is
  small and purposeful.
- **Stripe** — light weight (300) at display size feels premium and calm; motion budget spent on
  one signature visual (the WebGL gradient), everything else still.
- **Apple** — scale and patience: 80px headlines, enormous product imagery, one idea per screen,
  scroll-driven reveals; long pages are fine when every screen earns its place.
- **Rapha** — category voice: condensed tracked caps, photography of the product in use, almost
  no rounded corners; the photo *is* the brand.
- **Canyon** — the hero is motion footage of people riding; the display line is enormous (120px)
  and short ("Pure Cycling"); only 6 type sizes on the whole page.

## Bands used by flagship-check.mjs
| Metric | product | commerce | local premium | saas | portfolio |
|---|---|---|---|---|---|
| largest display size (px, desktop) | ≥ 72 | ≥ 44 | ≥ 56 | ≥ 48 | ≥ 64 |
| display tracking | ≤ −1% (or ≥ +3% caps) | any deliberate | ≤ −1% or caps | ≤ −1% | deliberate |
| custom/variable typeface (not system) | required | required | strongly preferred | required | required |
| distinct type sizes | 6–14 | 5–12 | 5–12 | 8–16 | 5–12 |
| hero covered by real media (photo/video/canvas/product UI) | ≥ 50% of first screen | ≥ 60% | ≥ 50% | ≥ 30% | ≥ 50% |
| page length (screens, desktop) | 8–25 | 3–8 | 4–10 | 8–20 | 4–15 |
| modern image formats (AVIF/WebP) share | ≥ 50% | ≥ 50% | ≥ 50% | ≥ 50% | ≥ 50% |
| motion techniques present (keyframes, scroll-driven, video, canvas) | ≥ 2 | ≥ 1 | ≥ 1 | ≥ 2 | ≥ 2 |
