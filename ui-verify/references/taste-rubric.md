# Visual Taste Rubric & Anchors

Use these concrete anchors when scoring screenshots in `ui-critic`. Every deduction must cite a specific screenshot, coordinate/region, and a concrete subtraction or layout fix.

## Axis 1 — Hierarchy & First-Read Speed (`0–5`)
- **5:** Blurring the screenshot leaves 3 unmistakable focal points in order: (1) primary subject/headline or key metric, (2) core workspace/index, (3) single primary CTA. Quiet chrome recedes; primary headline hits **`≥ 2.5×` body font size** (`4–6×` on editorial/brand heroes; check `summary.titleBodyRatio`).
- **4:** Clear primary focal point (`titleBodyRatio ≥ 2.0×`), minor competition from one secondary badge or toolbar border.
- **3:** Two or more regions shout at equal volume (e.g., an availability pill + telemetry readout + 3-way segmented toggle above `<h1>`, weak `1.3×–1.5×` display-to-body ratio, or 4 KPI cards with identical weight and no lead metric).
- **≤ 2:** Eye bounces across 5+ bordered boxes, pills, and buttons before finding what the screen is for.

## Axis 2 — Mobile Chrome Economy & Spatial Density (`0–5`)
- **5:** At `375px` and `320px`, sticky/top navigation is a single crisp row (`48–60px` tall) with 1–2 essential actions; `<h1>` and core value/data appear in the top third of the viewport. Desktop breathes without cavernous dead zones.
- **4:** Single-row mobile header, slight vertical stacking in secondary filter bars below the hero.
- **3:** Mobile header wraps onto 2 rows (`90–120px`), OR secondary status/theme/shader toolbars sit above `<h1>` pushing primary content to the middle of the screen.
- **≤ 2:** Sticky multi-row mobile header covers `> 25%` of the viewport while scrolling, or desktop panels feel cramped/double-padded.

## Axis 3 — Subtraction & Zero Leaked Scaffolding (`0–5`)
- **5:** Passes the **Deletion Test** cleanly — zero developer/demo scaffolding visible in primary UI (`?state=loading|empty|error` or `Mod+K` / subtle footer hook), zero unasked wrappers or image-corner captions. Grouping uses alignment and spacing first; borders appear only where structure requires them.
- **4:** Clean production chrome; 1 minor redundant label or border that could be removed.
- **3:** Leaked demo controls in the main header (e.g., `Live | Loading | Empty | Error` segmented bar next to page title), raw `(Ctrl+K)` / `(⌘K)` shortcut strings broadcast inside public site nav buttons, micro-label noise (`01 // KICKER · META`), instructional meta-copy telling users how basic UI works (*"Hover any row below to preview and click to open"*), **cardification** (repeating uniform bordered boxes where plain typography/lists belong), or card-inside-card framing.
- **≤ 2:** Multiple test harnesses, badge soup (`AI-Powered`, `v2.4`, `Live`, `Beta` all within 200px), shape drift (forced pill badges on everything), or `border + shadow + tint` stacked on most blocks.

## Axis 4 — Typographic Restraint & Microcopy (`0–5`)
- **5:** Unified display voice matching the chosen recipe/archetype; serif/mono accents are structural (e.g., tabular numbers, publication subtitles, code traces) — never random mid-sentence emphasis words. Headlines wrap cleanly without 1-word orphans.
- **4:** Strong type pairing; one slightly long subhead or minor rag imbalance.
- **3:** Defaulted to generic `Inter`/`Roboto` display when a distinct editorial/brand voice was warranted, mid-sentence *italic serif* buzzword cliché (`Building *intelligent* apps with *multi-agent* systems`, `Crafting *digital* experiences`), OR repetitive 3-deck section headers (`KICKER` + `Big Title` + `2-line explanation` on every single band).
- **≤ 2:** Hype copy, inconsistent casing across sibling buttons/tabs, or cramped line-height on multi-line headings.

## Axis 5 — Domain Authenticity, Cohesion & Structural Originality (`0–5`)
- **5:** Indistinguishable from a top-tier shipped institutional or product flagship (`mit.edu`, `bits-pilani.ac.in`, Linear, Stripe). Uses a deliberate layout topology (e.g., sticky explorer rail, full-bleed canvas with solid high-contrast placard, alternating light/brand-ink feature bands, dynamic switchers) and authentic/cohesive media (**Asset > Spec**, unified palette/lighting across generated images) tailored to the domain.
- **4:** Believable shipped interface with clear spatial variety and one minor safe fallback section.
- **3:** Cookie-cutter structural clone (`5/7 split hero + 4-column hairline stat ledger + symmetric 2-card row + filter table`), **zigzag monotony** (3+ consecutive alternating image/text splits), counterfeit CSS shapes pretending to be photography, or generated-world drift across images.
- **≤ 2:** Generic template mashup with disconnected visual metaphors or uniform box grids across every band.
