# Website & product archetypes (instant visual direction catalog)

Use this catalog to lock in a cohesive, non-generic visual direction in seconds without asking the user ten boilerplate questions or sliding into AI defaults (purple gradients, cream+terracotta clones, or 3 identical SaaS cards).

Pick **one** archetype that matches the subject matter and audience, adapt its accent hue to the brand (or run `ui-color/scripts/palette.mjs`), and commit to it completely.

## Contents
1. Product & Web App Archetypes (1–8)
2. Website, Marketing & Content Archetypes (9–16)
3. Fast Archetype Selection Rules
4. Anti-Cliché Calibration Check

---

## 1. Product & Web App Archetypes

| # | Archetype | Best for | Typography pairing | Color & neutral stance | Visual / chart tier | Signature layout & craft | Ban |
|---|---|---|---|---|---|---|---|
| **1** | **Precision Utility** *(Linear / Raycast)* | Issue trackers, dev workflows, power-user SaaS | `Geist` or `Instrument Sans` + `Geist Mono` | Cool neutral (`tint 0.006`), monochrome or sharp cobalt/violet accent; elevated dark mode | **Modern UI-native** (segmented strips, sparklines, status dots, timeline) | Crisp 1px borders, zero heavy shadows, dense 40px rows, `Mod+K` command palette, instant optimistic updates | Giant marketing banners, decorative KPI cards, rainbow pills |
| **2** | **Classic Enterprise & Finance** *(Bloomberg-lite / Mercury / Stripe Billing)* | Banking, CFO tools, accounting, compliance, B2B ops | `IBM Plex Sans` or `Public Sans` + `IBM Plex Mono` | Cool slate neutrals (`tint 0.008`), cobalt `#2450c9` or forest accent; light-first | **Classic analytical** (waterfalls, grouped bars, multi-series time series, sticky tables) | High legibility, right-aligned `tabular-nums`, explicit comparison baselines, dense scannable tables | Playful rounded blobs, low-contrast grey text, emoji |
| **3** | **Developer Infrastructure** *(Vercel / Supabase / Cloudflare)* | Cloud consoles, APIs, observability, DB dashboards | `Geist` or `IBM Plex Sans` + `JetBrains Mono` | Monochrome ink (`#111111`) or cobalt (`#0b6bcb`) / signal orange (`#d9480f` — shift to cobalt if heavy status red/green UI causes CVD clashes) | **Hybrid telemetry** (uptime pill rails, latency histograms, log volume bars, traces) | Hairline grids, real terminal/code blocks with one-click copy, live status dots, keyboard-first | Generic pastel feature cards, cartoon illustrations |
| **4** | **Analytics & BI Workbench** *(PostHog / Hex / Amplitude)* | Product analytics, SQL/BI dashboards, attribution | `IBM Plex Sans` or `Source Sans 3` + `JetBrains Mono` | Neutral white/slate canvas (`tint 0.006`), ocean `#0b6bcb` accent + Okabe-Ito categoricals | **Classic analytical** (cross-filtered line/bar/funnel/cohort matrices, CSV export) | Single global date-range bar, synchronized hover crosshairs, drill-down side drawers, direct labels | Unsorted vertical bars, pie charts >4 slices, decorative gauges |
| **5** | **AI & Agentic Workspace** *(Cursor / Claude / Perplexity)* | Chat-plus-canvas apps, copilots, agent runners, eval tools | `Instrument Sans` or `Plus Jakarta Sans` + `Geist Mono` | Calm neutral surface (`tint 0.008`), restrained single accent (never neon purple glow) | **Modern UI-native** (live milestone traces, buffered structured cards, eval matrices) | Anchored stable chrome + scoped generative canvas, streaming prose (buffered JSON/UI), visible Stop/Redirect | Spinning brain graphics, fake typing delays, emoji headers |
| **6** | **Knowledge & Document Canvas** *(Notion / Craft / Obsidian)* | Notes, wikis, docs, CRM records, writing tools | `Source Sans 3` (UI) + optional `Newsreader` (doc titles) + `JetBrains Mono` | Warm paper neutral (`tint 0.008 warm`), quiet slate-blue or ink accent | **Modern UI-native** (inline callouts, progress strips, clean tables) | Quiet collapsible chrome that disappears while writing, `65ch` reading measure, slash commands, inline saves | Heavy card borders around every paragraph, loud nav bars |
| **7** | **Clinical / Health & Civic** | Patient portals, telehealth, EHR, gov services, accessibility-first | `Atkinson Hyperlegible Next` or `Source Sans 3` + `IBM Plex Mono` | Warm calm neutral (`tint 0.01 warm`), teal `#0f766e` or deep navy; WCAG AA/AAA focus | **Modern UI-native** (lab range tracks, clear status banners, simple single trend) | Generous 16px body, 44px touch targets, calm plain-English errors, icon+text status encoding | Trendy low-contrast grey, playful slang, cluttered dashboards |
| **8** | **Industrial / Ops & Control Room** | Logistics, fleet tracking, manufacturing, warehouse, IoT | `Barlow` / `Archivo` + `Barlow Semi Condensed` (KPIs) + `JetBrains Mono` | High-contrast cool neutral (`tint 0.006`), safety amber `#f59e0b` (dark text!) or cobalt | **Hybrid** (bullet capacity gauges, timeline swimlanes, live status rails, maps) | Compact widths for dense boards, high visibility at arm's length, explicit offline/stale warnings | Soft luxury whitespace, dainty 11px labels |

---

## 2. Website, Marketing & Content Archetypes

| # | Archetype | Best for | Typography pairing | Color & neutral stance | Visual / chart tier | Signature layout & craft | Ban |
|---|---|---|---|---|---|---|---|
| **9** | **Product-Led Interactive SaaS** | Modern software homepages, dev/B2B launches | `Geist` or `Plus Jakarta Sans` + `Geist Mono` | High-craft neutral (`tint 0.008`), single distinctive brand accent | **Modern UI-native** (interactive product preview in hero, bento live tiles, calculators) | Show the real interface working in the hero; asymmetric 2-col features; zero stock-photo fluff | 3 identical icon-in-circle feature cards, purple-blue gradient wash |
| **10** | **Modern Editorial / Publication** | News, essays, research hubs, think tanks, newsletters | `Newsreader` or `Instrument Serif` (display) + `Source Sans 3` (UI/body) | Crisp off-white `#faf9f7` or pure white, deep ink `#141413`, one restrained editorial accent | **Classic editorial** (annotated line charts, slopegraphs, pull-quotes, clean tables) | Strong typographic scale contrast, generous `65ch` prose column, intentional photography, hairline rules | SaaS rounded shadow cards, ALL-CAPS eyebrow spam above every section |
| **11** | **Swiss / Architectural Grid** | Design systems, technical brands, architecture, hardware | `Archivo` or `IBM Plex Sans` + `IBM Plex Mono` | Crisp light/dark monochrome + one sharp signal color (vermilion, cobalt, or amber) | **Minimal geometric** (hairline proportional strips, crisp tabular data, clean diagrams) | Visible 1px structural grid lines, tight `0–4px` radii, bold left-aligned display hierarchy, zero drop shadows | Soft blurred drop shadows, floating glassmorphism, bubbly pills |
| **12** | **Tactile Consumer & Commerce** | E-commerce storefronts, D2C brands, food/hospitality, travel | `Plus Jakarta Sans` or `DM Sans` + optional `Fraunces` (warm display) | Neutral gallery canvas (`tint 0.008–0.012 warm`) so product photography carries color; warm accent (tomato/forest/cobalt) | **Pure media + UI-native** (rating hairline bars, stock/ETA pills, price range slider) | Photo-first grids, sticky mobile purchase bar, clean variant swatches, instant cart drawer | Dashboard graphs on shopping pages, cluttered promo pop-ups on load |
| **13** | **Luxury, Heritage & Hospitality** | Hotels, fine dining, fashion, watches, real estate, architecture | `Fraunces` or `Cormorant Garamond` / `Instrument Serif` + refined sans (`DM Sans` / `Plus Jakarta Sans`) | Warm stone neutrals (`tint 0.012 warm`), brass `#8a6a12` / deep forest / espresso ink | **Pure photography & space** (no graphs; minimal typographic specs) | Unhurried whitespace, full-bleed high-craft imagery, quiet booking/inquiry bar, restrained 1px dividers | Neon accents, SaaS pricing cards, discount countdown banners |
| **14** | **Creative Studio & Portfolio** | Agencies, designers, photographers, film/game studios | Bold expressive display (`Bricolage Grotesque` / `Space Grotesk` ≥24px / serif) + crisp neutral sans | Subject-driven palette (often monochrome canvas letting work dominate) | **Work-first showcase** (real case studies, interactive prototypes, concise outcome metrics) | One bold typographic or visual opening moment, asymmetric case-study grid, quiet utility nav *(see `references/craft.md`)* | Generic "Trusted by 500+ companies" templates, 3-card service grids |
| **15** | **Playful Consumer & Learning** | Language apps, fitness/habit trackers, education, community | `Plus Jakarta Sans` or `DM Sans` + `Bricolage Grotesque` (headings) | Bright clean canvas (`tint 0.01 warm`), vivid accessible accent (lime/amber with dark text, or plum/teal) | **Modern UI-native** (heatmaps, progress rings, streak calendars, tactile sliders) | Rounded intentional radii (`10–16px`), tactile press feedback (`scale(0.98)`), clear progress milestones | Cheap OS emoji clip-art, low-contrast pastel text, chaotic rainbows |
| **16** | **Marketplace & Directory** | Job boards, rentals, SaaS directories, classifieds, booking | `Plus Jakarta Sans` or `IBM Plex Sans` + `JetBrains Mono` (prices/IDs) | Clean high-contrast neutral canvas, trustworthy single primary CTA color | **Modern UI-native** (price distribution histogram filter, availability heatmaps, map pins) | Fast filter bar synced to URL, scannable cards with 3–4 essential fields, split list+map or drawer preview | Overcrowded cards with 10 badges, modal walls blocking browsing |

---

## 3. Fast Archetype Selection Rules

1. **Match the subject, not current hype.** A veterinary clinic wants *Clinical/Warm (#7)*, not *Precision Utility dark mode (#1)*. An accounting platform wants *Classic Enterprise (#2)* with real waterfall/bar charts, not *Product-Led Bento (#9)*.
2. **Spend boldness in one place.** Let one element carry personality (the hero display face, the interactive product preview, or the single sharp brand color) and keep the surrounding chrome quiet and disciplined.
3. **Never blend incompatible archetypes.** Don't mix Swiss 0px exposed grids with bubbly 24px consumer drop-shadow cards.
4. **Inverse size-to-weight ladder:** Large architectural headlines & hero numerals (`≥ 48px` / `4vw+`) read sharpest at lighter weights (`200–300`), while body copy stays `400–500` and small labels/captions (`13–15px`) use `500–600`. Never pair `font-weight: 300` with small `<= 16px` text.
5. **Single horizontal canvas axis:** Share one outer page-padding rail across header, sections, and footer — never stack double horizontal padding (`5vw + 5vw`) inside section wrappers under full-bleed chrome.

---

## 4. Anti-Cliché Calibration Check (Before Coding)

Before writing markup, check whether your chosen plan accidentally drifted into any overused AI template:
- [ ] **No unasked "AI purple" (`#6366f1` → `#3b82f6` gradient)** or glowing blurred background orbs.
- [ ] **No unasked "AI editorial clone"** (warm cream `#F4F1EA` + terracotta `#D97757` + high-contrast serif) unless the brief genuinely calls for it.
- [ ] **No template chrome reflexes:** ALL-CAPS tracked eyebrows above every heading, `01 / 02 / 03` numbering on non-sequential content, `A · B · C` middot spam, `→` appended to every button, or 3 identical rounded cards with icons in tinted circles.
- [ ] **Visuals match the tier:** Modern screens use sleek UI-native visuals (Catalog A); analytical screens use rigorous zero-chartjunk charts (Catalog B).

---

## 5. Break Structural Monoculture — Choose a Distinct Layout Topology

Never default every website to the exact same `sticky bar -> 5/7 split hero -> 4 hairline stat columns -> 2-up cards -> filter list` skeleton. Pick the structural topology that fits the institution or product and vary spatial rhythm across sections:

| Topology | Spatial Anatomy | Exemplars | Ideal For |
|---|---|---|---|
| **A. Left Explorer Rail + Scrolling Showcase Stage** | Sticky left navigation/search rail (`240–280px`) beside an edge-to-edge visual hero stage, staggered asymmetric spotlights, and high-contrast inverted research/news bands | `mit.edu`, Stripe Docs | Research universities, large catalogs, multi-department portals |
| **B. Full-Bleed Architectural Canvas + Embedded Finder** | Dual utility strip + primary nav, full-bleed 16:9 campus/product canvas with crisp solid editorial placard (`≥ 7:1` contrast) and inline live course/task finder directly in fold | `bits-pilani.ac.in`, Airbnb | Admissions portals, campuses, hospitality, multi-track SaaS |
| **C. Alternating Contrast Bands + Monumental Type** | Rhythmic shift across white paper, subtle neutral stone, and full-width brand-ink bands (`#062344` / `#141517`) with oversized numeral spotlights & 2:1 asymmetric stories | `nytimes.com`, Stanford | Annual reports, institutions, editorial publications |
| **D. Interactive Bento Showroom** | Asymmetric mosaic where 2–3 key tiles house live switchers, calculators, or playable slices (≤ 1 border level; zero nested cards) | Linear, Raycast | Product launches, developer tools |
| **E. Monograph Filmstrip** | Full-bleed horizontal chapter strip on desktop (`collapse to stacked vertical < 768px`) with persistent `Mod+K` directory jump | Portfolio / Culture | Museums, archives, architecture monographs |
