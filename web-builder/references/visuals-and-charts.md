# Visuals, UI-native micro-graphics, and analytical charts

One of the fastest ways AI makes a modern website or app look dated is **defaulting to clunky bar charts and rainbow pie charts everywhere**. Different products need completely different visual languages:

- **Modern product UI, consumer apps, AI tools, marketing sites, and sleek SaaS** rarely need heavy axis-and-grid bar charts. They look sharper with **UI-native visual primitives** (proportional hairline strips, inline sparklines, uptime rails, range bars, activity heatmaps, ranked bars inside table rows, live interactive UI previews).
- **Classic analytical products** (BI workbenches, finance, trading, DevOps observability, enterprise ops, scientific tools) genuinely **need rigorous analytical charts** (grouped/stacked bars, multi-series time series, waterfalls, scatterplots, candlesticks, funnels, box plots) — engineered with zero chartjunk.

Pick the visual tier **first**, then pick the exact graphic from the catalog below.

## Contents
1. Modern UI-native vs. Classic analytical (the decision split)
2. Catalog A: Modern UI-native visual primitives (14 sleek patterns)
3. Catalog B: Classic analytical & enterprise charts (14 rigorous patterns)
4. Catalog C: 20-domain "what visuals belong here" matrix
5. Visual engineering & chart craft rules (color, typography, a11y, mobile)
6. Anti-patterns & review checklist

---

## 1. Modern UI-native vs. Classic analytical

| Signal | Use **Modern UI-Native Visuals** (Catalog A) | Use **Classic Analytical Charts** (Catalog B) |
|---|---|---|
| **User's question** | "Am I healthy? What changed? How full is this? What needs action?" | "Compare 6 quarters by region, correlate X vs Y, reconcile P&L, inspect P99 latency." |
| **Screen type** | Marketing sites, consumer apps, Linear/Notion-style workspaces, settings, status pages, AI tools, modern dashboards | Finance/accounting, BI analytics, trading terminals, observability (Grafana/Datadog), scientific/data tools |
| **Visual density** | Integrated directly into cards, table rows, headers, and prose — no separate "chart box" chrome | Dedicated analytical canvas with axes, scales, cross-filtering, tooltips, and export |
| **Default mistake to avoid** | Dropping a 300px Chart.js bar chart into a clean modern overview just to fill space | Replacing exact quantitative comparison with vague decorative meters or missing zero baselines |

---

## 2. Catalog A — Modern UI-native visual primitives (14 patterns)

Build these directly in **semantic HTML, CSS, and clean lightweight inline SVG** (no heavy charting library needed). They inherit `--accent`, `--border`, `--text-2`, and dark mode automatically.

| # | Visual primitive | Best for | Why it beats a bar/pie chart | Implementation notes |
|---|---|---|---|---|
| **1** | **Segmented proportional bar** (hairline stacked strip) | Storage breakdown, budget split, issue status mix, disk usage | Replaces 90% of pie/donut charts in 1/10th the vertical space; instantly scannable. | 6–10px tall flex bar (`gap: 2px`, rounded outer ends), interactive hover highlight + compact legend with tabular `%` values underneath. |
| **2** | **Inline row sparkline** | Table trends (7d traffic, MRR, error rate, stock price) | Shows trajectory right beside the number without adding a whole chart section. | 64–96px × 20–28px SVG `<path>`, 1.5px stroke, optional subtle end-dot, zero axes/gridlines, faint gradient area fill only if single series. |
| **3** | **Ranked bar-in-table** (inline fill behind row) | Top pages, spend by vendor, traffic sources, feature usage | Eliminates redundant standalone horizontal bar charts; keeps exact tabular values aligned. | Subtle `--accent-subtle` or low-alpha fill bar inside the value cell (`width: calc(val / max * 100%)`), numbers right-aligned in `tabular-nums`. |
| **4** | **Uptime / status pill rail** | Service health, CI build history, SLA strips (30–90 days) | Immediately legible pass/degraded/outage rhythm (Stripe/Linear Statuspage feel). | Row of 30–90 crisp vertical pills (`3–4px` wide, `24–32px` tall, `2px` gap), hover/focus tooltip shows exact date + incident summary. |
| **5** | **Activity heatmap grid** | Daily cadence, deployments, habit streaks, support load by hour/day | Reveals weekly/seasonal rhythm in compact space without noisy bars. | 5-step monochrome/accent ramp (neutral-100 → accent-700) on 10–12px rounded squares (`2–3px` gap); keyboard-focusable cells or summary row. |
| **6** | **Comparative range / dumbbell track** | Min–max–current (salary bands, temperature, SLA latency, price range) | Shows position *within* bounds far clearer than a single number or bar. | 4px neutral track + accented range span + crisp bordered marker dot for current value; labels at min/max ends. |
| **7** | **Bullet target meter** | Actual vs. quota/goal (sales target, budget cap, quarterly OKR) | Replaces bloated speedometer/radial gauges with linear precision. | Soft qualitative band background + crisp solid bar for actual + vertical 2px hairline marker for target. |
| **8** | **Delta strip & context KPI** | Executive summaries, modern SaaS overviews | Shows **value + explicit baseline + delta** without fake decorative sparklines. | Quiet label (`--text-2`), prominent tabular value, concise comparison (`+8.4% vs. prior 30d`), optional inline hairline bar only if meaningful. |
| **9** | **Thin progress ring / arc** | Single 0–100% completion (onboarding, quota used, battery, score) | Compact circular anchor for one ratio — never use for multi-category splits. | SVG `<circle>` with `stroke-width: 3–5px`, `stroke-linecap: round`, muted track, tabular `%` centered inside. |
| **10** | **Live pipeline / step trace** | AI agent steps, CI/CD stages, order fulfillment, deployment flow | Turns opaque waiting or workflows into legible visual progress. | Connected nodes with duration chips (`1.4s`), real status icons, expandable detail drawer on click. |
| **11** | **Matrix / cohort tint grid** | Retention by signup week, permission matrix, SLA matrix | Encodes magnitude directly behind exact tabular numbers. | Background tint scales across 4–5 subtle steps so text keeps `≥4.5:1` contrast (dark text on light tints, light text on deep tints). |
| **12** | **Interactive timeline / swimlane** | Roadmaps, booking calendars, sprint schedules, Gantt lite | Spatial duration + overlap clarity without heavy BI chrome. | Horizontal CSS Grid time axis + crisp pill bars with left-aligned labels and a vertical "Today" accent hairline. |
| **13** | **Bento live-UI preview tile** | Modern product landing pages & feature showcases | Shows an *actual interactive mini-slice of the product* instead of generic stock art or fake charts. | Real DOM controls/data inside a crisp framed viewport with subtle inner border; keep to 1–2 interactive moments, not noisy animations. |
| **14** | **Interactive proportional slider / simulator** | Pricing calculators, ROI estimators, portfolio/budget allocators | Engages users with live cause-and-effect rather than static charts. | Native `<input type="range">` + instant tabular readout + live segmented strip updating within `<16ms`. |

---

## 3. Catalog B — Classic analytical & enterprise charts (14 patterns)

Use these when the domain demands rigorous quantitative reading (finance, BI, observability, science, enterprise reporting). Strip all chartjunk and style every element from the product's token system.

| # | Analytical chart | Best for | Essential engineering rules |
|---|---|---|---|
| **1** | **Vertical bar / column chart** | Comparing 3–12 discrete categories or periodic totals (monthly revenue) | **Mandatory zero baseline** (truncating y-axis lies). Sort descending by value unless categories are ordered (months, ratings). |
| **2** | **Horizontal bar chart** | Ranked categories, long category labels (>12 chars), mobile bar view | Never rotate x-axis labels 45° — flip the chart horizontal instead so labels read left-to-right naturally. |
| **3** | **Grouped / stacked bar** (and 100% stacked) | Multi-series category comparison or part-to-whole across time | Cap at **4–5 segments** (group tail into `"Other"`). Put the most stable or primary series on the bottom baseline. |
| **4** | **Line & multi-series time series** | Continuous trends over time (hourly, daily, monthly) | Cap at **4–5 lines** (highlight 1–2 focus series in accent, demote peers to neutrals). Use **direct end-of-line labels** instead of distant legends whenever lines don't collide. |
| **5** | **Area / stacked area chart** | Cumulative volume over time (bandwidth, total assets, MRR volume) | Single-series area gets a faint vertical fade (`12% → 0%` opacity). Avoid stacked area for precise middle-series reading (use line chart instead). |
| **6** | **Waterfall chart** | Additive/subtractive bridges (P&L, MRR: New + Expansion − Churn = Net) | Color-code positive (`--success`), negative (`--danger`), and totals (`--neutral`) with thin dotted connector hairlines between bars. |
| **7** | **Candlestick / OHLC + volume** | Equities, FX, crypto, commodities | Pair semantic up/down colors with crisp wicks, synchronized crosshair readout bar at top, and dimmed volume bars pinned to the bottom 20%. |
| **8** | **Scatter & bubble plot** | Correlation, clusters, and outliers across 2–3 numeric axes | Translucent fills (`opacity: 0.65`) with crisp 1px stroke so overlapping points remain legible; label key outliers directly. |
| **9** | **Conversion funnel chart** | Signup, checkout, or sales pipeline drop-off | Show both absolute count and **step-to-step conversion %** directly between stages; align horizontally or vertically with clear widths. |
| **10** | **Histogram & box / whisker / violin** | Latency distributions (P50/P95/P99), experiment variance, pricing spread | Annotate median and P95/P99 with thin vertical reference hairlines rather than relying on averages alone. |
| **11** | **Diverging bar chart** | Sentiment (Likert), NPS, budget variance (over/under), profit/loss | Anchor symmetrically on a crisp `0` centerline; positive extends right, negative extends left. |
| **12** | **Slopegraph / lollipop / dumbbell** | Before-vs-after comparisons across 5–15 items | Drastically lower ink-to-data ratio than cluttered grouped bars; direct labels at both endpoints. |
| **13** | **Sankey / alluvial flow** | Multi-stage budget, energy, or traffic attribution | Keep to 3–4 columns max; highlight connected upstream/downstream paths on hover and dim unrelated flows. |
| **14** | **Treemap / flamegraph** | Hierarchical cost/storage breakdown (>10 leaves) or CPU/network traces | Require direct labels on large tiles, crisp 1–2px gaps, click-to-zoom breadcrumb trail, and tabular table fallback. |

---

## 4. Catalog C — 20-domain "what visuals belong here" matrix

Use this table to pick the right visual style immediately without guessing:

| Domain / website type | Default visual tier | Best-fit visuals | Ban by default |
|---|---|---|---|
| **Modern SaaS / AI landing page** | Modern UI-native | Bento live-UI previews, interactive calculators, clean pipeline diagrams, crisp metric + baseline | Generic Chart.js bar/line mockups, fake "+142% growth" cards |
| **Linear / issue & project tracker** | Modern UI-native | Progress rings, segmented status bars, timeline swimlanes, cycle velocity sparkline | Clunky multi-axis BI bar charts on list views |
| **Consumer finance / neobank** | Hybrid (UI-native first) | Segmented spend strip, ranked merchant bars-in-table, budget bullet meters, single hairline balance chart | Dense multi-line overlays, 9-slice pie charts |
| **Enterprise accounting / CFO / FP&A** | Classic analytical | Waterfall P&L bridges, grouped/stacked period bars, multi-series cashflow, variance diverging bars | Decorative gauges, unlabelled sparklines |
| **Trading / crypto / brokerage** | Classic analytical | Candlestick/OHLC + volume, depth chart, inline table sparklines, live crosshair HUD | Pastel rounded marketing bars, pie charts |
| **BI / product analytics workbench** | Classic analytical | Time-series line charts, funnels, cohort tint matrices, horizontal bars, breakdown tables | Unsorted vertical bars with rotated labels |
| **DevOps / observability / APM** | Classic + telemetry | P50/P95/P99 time-series, latency histograms, flamegraphs, uptime pill rails, log volume bars | Pie charts, animated bouncy bars |
| **E-commerce storefront (customer)** | Modern UI-native | Product photography, stock/delivery indicator, rating distribution horizontal hairline bars, size range track | Any dashboard chart on product pages |
| **E-commerce merchant admin** | Hybrid | Revenue time-series (with prior-period dashed line), conversion funnel, ranked top-SKU bar-in-table | 3D pies, speedometer gauges |
| **Healthcare / patient portal** | Modern UI-native | Lab result range tracks (low/normal/high band + current dot), adherence heatmap, clean trend line | Dense multi-series overlays, red-only alerts |
| **Clinical / hospital ops** | Classic analytical | Capacity bullet meters, wait-time histograms, bed-occupancy stacked bars, shift timelines | Decorative sparklines without normal bounds |
| **HR / recruiting / people ops** | Hybrid | Pipeline funnel, salary range dumbbell tracks, headcount waterfall, org/diversity segmented strips | Pie charts with >4 slices |
| **Logistics / fleet / supply chain** | Hybrid | Map + route status, ETA timeline swimlanes, capacity bullet gauges, on-time SLA pill rails | Generic SaaS KPI cards |
| **Education / LMS / habit app** | Modern UI-native | Activity heatmap, skill progress rings, streak calendar, mastery range bars | Heavy enterprise bar grids |
| **Editorial / news / data journalism** | Classic editorial | Clean annotated line charts, slopegraphs, diverging bars, direct callout annotations | Interactive widget chrome cluttering prose |
| **Creative agency / portfolio** | Pure media / UI-native | Real work photography/video, typographic scale, subtle case-study metric strips | Any dashboard-style graph |
| **Real estate / travel / booking** | Modern UI-native | Map pins + price chips, availability heatmap calendar, price range histogram slider | Standalone bar chart cards |
| **AI / agentic studio** | Modern UI-native | Live milestone trace, token/cost proportional strip, latency distribution, eval pass-rate matrix | Fake spinning "AI brains" or rainbow pie charts |
| **IoT / hardware / energy** | Hybrid | Real-time hairline telemetry, solar/grid Sankey flow, battery arc, hourly usage heatmap | Bloated 3D gauges |
| **Status page / trust center** | Modern UI-native | 90-day uptime pill rail, incident timeline, response-time hairline chart | Heavy BI legends and axis frames |

---

## 5. Visual engineering & chart craft rules

1. **Maximize data-ink ratio:** Remove outer bounding boxes around plot areas, remove vertical gridlines on time series, keep horizontal gridlines hairline and ultra-quiet (`--border` or `rgb(0 0 0 / 0.06)`), and show only 3–5 clean y-axis ticks.
2. **Focus + context color discipline:** Use `--accent` for the **one** series that matters and stepped neutrals (`--text-3`, `--border-strong`) for comparison or baseline series. When multiple categorical series are genuinely equal (up to 6–8), use a **colorblind-safe, equal-lightness palette** (e.g. Okabe-Ito inspired in OKLCH: cobalt `#2563eb`, vermilion `#d95f02`, teal `#0f766e`, amber `#d97706`, plum `#9333ea`, slate `#64748b`) — never default rainbow HSL loops.
3. **Direct labels beat distant legends:** Place series names directly at the right end of lines or inside/beside bars when space permits. Use a compact top-left inline legend only when direct labels would collide.
4. **Crisp typography & alignment:** All axis tick values, tooltips, and inline percentages use `font-variant-numeric: tabular-nums`. Format compactly (`$48.2k`, `1.4M`, `99.95%`), never raw `48210.000001`. Never tilt x-axis labels 45° — thin the ticks or switch to horizontal bars.
5. **Interactive crosshair & anchored tooltip:** On hover or keyboard focus, show a 1px vertical hairline crosshair, highlight active points, and flip the tooltip cleanly inside viewport bounds. Keep tooltips concise (date/category + aligned label/value rows).
6. **Accessibility is mandatory on visuals:**
   - Give every meaningful `<svg>` or `<canvas>` chart `role="img"` + a concise `aria-label` (or `<title>` / `<desc>`) summarizing the key takeaway (e.g. `"Monthly revenue rose from $34k in Jan to $48.2k in Jun"`).
   - Provide a toggleable or visually-hidden semantic `<table>` for complex analytical charts so screen-reader and keyboard users can inspect exact figures.
   - Never rely on color alone: distinguish comparison lines with dash patterns (`stroke-dasharray: 4 3`), distinct point shapes, or direct labels.
7. **Responsive mobile reflow (375px):** Don't shrink a 900px desktop chart into an unreadable microscopic SVG. At mobile widths, reduce tick count to 3–4, convert multi-column vertical bars into horizontal bars or ranked bar-in-table rows, and pin tooltip readouts into a clean header strip on touch tap.
8. **State completeness:** Every chart needs a matching skeleton placeholder (subtle bars/axes, no wild shimmer), an honest empty state (*"No revenue recorded for May 2026"*), and a clear partial/stale indicator when the latest period is still in progress (dashed line for incomplete current week/month).
9. **Keep diagram labels in HTML, geometry in SVG:** For architecture flows, closed loops, and system maps, use `<svg>` strictly for connectors, paths, arrows, and geometric rings; place headings, step descriptions, and callouts in semantic HTML Grid/Flex overlays so labels wrap cleanly, remain selectable, and scale at 200% browser zoom without clipping.

---

## 6. Anti-patterns & review checklist

**Never ship these:**
- A clunky bar chart on a sleek modern landing page or consumer screen where a proportional bar, sparkline, or live UI slice fits better.
- Pie or donut charts with >4 slices (or comparing close percentages — human eyes read lengths far better than angles).
- Truncated non-zero y-axes on bar charts (visually exaggerates tiny differences).
- 3D perspective charts, heavy drop shadows on bars, glossy gradients, or speedometer dial gauges.
- Dual y-axes with unrelated scales (nearly always misleading — use two stacked small-multiple charts instead).
- Decorative sparklines or `"+12.5%"` green pills with no defined time window or comparison baseline.

**Checklist:**
- [ ] Visual tier (Modern UI-native vs. Classic analytical) matches the product archetype and user question.
- [ ] Zero chartjunk: no outer plot border, no vertical gridlines, no 45°-rotated labels, no redundant legends.
- [ ] One focus series in `--accent` (or colorblind-safe categorical palette); never color-only encoding.
- [ ] Bar charts start at 0; incomplete current periods are visually distinguished (dashed / hatched).
- [ ] All values use `tabular-nums` and sensible unit abbreviations; tooltips stay inside the viewport.
- [ ] Every chart `<svg>`/`<canvas>` has an accessible name (`aria-label`/`<title>`) and mobile 375px legibility.
