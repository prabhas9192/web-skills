# Typography and font selection

Font choice is the fastest way to give a product a deliberate voice instead of the default "Inter + grey card" template — or to ruin legibility if picked for looks alone. Product UI typography is an **engineering choice first** (x-height, open apertures, disambiguated digits, reliable metrics across weights) and a voice choice second.

## Contents
1. Choosing fonts by product type
2. Pairing rules
3. Optical legibility & OpenType features
4. Type scale, tracking, and rhythm
5. Loading, fallbacks, and zero-CLS metrics
6. Multilingual (CJK, Cyrillic, Arabic/RTL)
7. Anti-patterns & review checklist

---

## 1. Choosing fonts by product type

If the product has a brand typeface, check whether it actually holds up at 12–14px in tables and inputs; if not, keep the brand font for display headings and pair a workhorse UI sans for controls.

When there is no brand font, pick from the product's job — not from habit:

| Product feel | UI sans (controls, tables, body) | Optional display / editorial pairing | Paired monospace (IDs, code, keys) | Why it works / watch out |
|---|---|---|---|---|
| **Finance, enterprise, data-dense B2B** | `IBM Plex Sans` or `Public Sans` | Same family (weight/scale contrast) | `IBM Plex Mono` | High x-height, clear `1`/`l`/`I` distinction, serious and precise. |
| **Developer tools, infra, AI platforms** | `Geist` or `Instrument Sans` | Same family, or `Space Grotesk` (headings ≥24px only) | `Geist Mono` or `JetBrains Mono` | Crisp geometry, strong tabular numerals; avoid `Space Grotesk` below 18px. |
| **Editorial, knowledge, notes, publishing** | `Source Sans 3` or `Plus Jakarta Sans` | `Newsreader` or `Instrument Serif` (headings/titles) | `JetBrains Mono` | Humanist warmth + editorial authority; never use serif for dense table cells. |
| **Health, care, civic, education** | `Atkinson Hyperlegible Next` or `Source Sans 3` | `Fraunces` (soft) or same family | `IBM Plex Mono` | Maximum character disambiguation for low-vision and stressed readers. |
| **Consumer apps, commerce, hospitality** | `Plus Jakarta Sans` or `DM Sans` | `Bricolage Grotesque` or `Fraunces` | `DM Mono` | Friendly, modern apertures without looking generic; check `DM Sans` weight contrast at small sizes. |
| **Industrial, logistics, ops, hardware** | `Barlow` or `Archivo` | `Barlow Semi Condensed` (metrics/KPIs) | `JetBrains Mono` | Compact width fits dense status boards and SKU tables without wrapping. |
| **Zero-latency / OS-native tools** | System UI stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`) | None needed | `ui-monospace, "SF Mono", Consolas, monospace` | Zero font download, zero FOUT/CLS, native platform familiarity. |

> **About Inter and Roboto:** Both are technically well-drawn fonts, but they are the #1 statistical default of AI-generated UI. Use them only when the existing codebase or brand already uses them — not as an unexamined reflex.

---

## 2. Pairing rules

- **Maximum 2 families in a product UI** (e.g. 1 UI sans + 1 mono, or 1 display + 1 UI sans). Only add a 3rd if a content tool genuinely has distinct editorial display, UI chrome, and code blocks.
- **Pair by contrast, never by near-match.** Combining two neo-grotesques (e.g. `Inter` + `Roboto`, or `DM Sans` + `Plus Jakarta Sans`) looks like a broken CSS import, not a pairing. Contrast **role and structure**: humanist sans + editorial serif, or crisp UI sans + technical mono.
- **Match x-height and weight feel** when mixing two families inline (e.g. UI text + inline `<code />` or `<kbd>`): scale the monospace down ~5–7% (`font-size: 0.92em`) so its cap-height visually matches the sans.
- **One family is often stronger than two** inside dense tools: rely on weight (400 / 500 / 600), size, and ink hierarchy (`--text` / `--text-2` / `--text-3`) instead of adding a decorative display face.

---

## 3. Optical legibility & OpenType features

For interfaces that display IDs, prices, timestamps, hashes, or dense tables, verify these traits before committing to a font:

- **Open apertures:** Check lowercase `c`, `e`, `a`, `s` at 13–14px. Tight, closed neo-grotesque apertures blur together on non-Retina screens.
- **Disambiguated glyphs:** Check `1 / l / I` and `0 / O`. Many UI fonts expose stylistic sets to turn on tails and slashed zeros — enable them deliberately for technical/financial UIs:
  ```css
  /* Tabular numerals for aligned columns, counters, timers, and prices */
  .num, td[data-numeric], time, kbd {
    font-variant-numeric: tabular-nums;
  }
  /* Disambiguate 0/O and 1/l/I in IDs, API keys, and codes (check font support) */
  .code-id {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums slashed-zero;
  }
  /* Inter / Geist stylistic disambiguation if those fonts are used */
  .disambiguated {
    font-feature-settings: "cv05" 1, "cv11" 1;
  }
  ```
- **Use variable fonts where available** (`wght` axis, and `opsz` optical size if supported): one `woff2` file replaces 3–4 static weights, and `font-optical-sizing: auto` keeps small UI labels crisp while tightening large headings automatically.

---

## 4. Type scale, tracking, and rhythm

Hierarchy comes from **weight and color first, size second**. Keep a screen to **≤ 6 sizes** and **2–3 weights** (400 regular, 500 medium, 600 semibold). Skip 300 (light fails contrast) and 800–900 (shouts in app chrome).

| Role | Size / line-height | Weight | Tracking (`letter-spacing`) | Notes |
|---|---|---|---|---|
| **Micro / meta / badge** | `12px / 16px` (1.33) | 500 | `0` (`+0.04em` if uppercase) | Timestamps, table meta, chips. Never body paragraphs. |
| **UI default (dense tools)** | `14px / 20px` (1.43) | 400 / 500 | `0` | Table cells, menus, sidebar, buttons, desktop inputs. |
| **Body / consumer default** | `16px / 24px` (1.50) | 400 | `0` | Reading copy, empty states, form help, **all mobile inputs** (prevents iOS auto-zoom). |
| **Section / card title** | `18px / 26px` (1.44) | 600 | `-0.01em` | Card headers, settings group titles. |
| **Page title** | `22–24px / 28–32px` (1.28) | 600 | `-0.015em` | Primary screen heading; `text-wrap: balance`. |
| **Hero / KPI figure** | `28–36px / 34–40px` (1.15) | 600–700 | `-0.025em` | KPI figures (`tabular-nums`), auth headers, marketing hero. |

Rules that separate crafted type from default CSS:
- **Negative tracking scales with size:** Large display type looks loose at `letter-spacing: 0`. Pull `≥ 20px` headings slightly tighter (`-0.015em` to `-0.03em`); leave body copy at `0`.
- **Measure (line length):** Cap reading prose at `60–75ch` (`max-width: 65ch`). Full-width 1400px paragraphs are exhausting to scan.
- **Balancing & wrapping:** Apply `text-wrap: balance` to headings and short modal titles (stops ugly single orphan words) and `text-wrap: pretty` to paragraphs.
- **Fluid headings only when needed:** Use `clamp(1.375rem, 1.1rem + 1vw, 1.75rem)` for responsive page titles; keep dense UI control text fixed (`14px` desktop / `16px` mobile inputs) so controls stay predictable.
- **Consistent casing:** Default to **Sentence case** for headings, labels, tabs, and buttons ("Create invoice", "Team settings"). Title Case slows scanning and creates capitalization inconsistencies across screens.

---

## 5. Loading, fallbacks, and zero-CLS metrics

Web fonts are a common source of layout shift (CLS) and slow Largest Contentful Paint (LCP):

1. **Self-host `woff2` subsets** (or use framework font optimizers like `next/font` / `@fontsource-variable/*`) instead of render-blocking third-party stylesheet chains.
2. **Load only the weights you actually use** (typically 1 variable `woff2` or static 400 / 500 / 600). Don't ship 12 weights + italics for an admin tool.
3. **Use `font-display: swap`** for brand/display faces, or **`font-display: optional`** for ultra-fast UI shells where zero reflow matters more than seeing the webfont on the very first cold view.
4. **Match fallback metrics** so swapping from the system font to the webfont doesn't jump text lines:
   ```css
   @font-face {
     font-family: "UI Fallback";
     src: local("Arial");
     size-adjust: 102%;
     ascent-override: 92%;
     descent-override: 24%;
     line-gap-override: 0%;
   }
   :root {
     --font-sans: "Plus Jakarta Sans", "UI Fallback", ui-sans-serif, system-ui, sans-serif;
   }
   ```
5. **macOS light-on-dark smoothing:** Apply `-webkit-font-smoothing: antialiased` selectively on dark themes (or consistently if tested) so white-on-dark text doesn't bloat; avoid thinning light-mode body copy if it drops perceived contrast.

---

## 6. Multilingual (CJK, Cyrillic, Arabic/RTL)

- **Verify glyph coverage before choosing:** Many trendy display/geometric fonts lack full Latin Extended (Polish, Vietnamese, Czech), Cyrillic, or Greek glyphs — causing jarring system-font fallback mid-word.
- **CJK line-height & weight:** Chinese, Japanese, and Korean glyphs are denser than Latin; bump line-height to `1.6–1.75` for reading copy, avoid italicizing CJK text (use weight or subtle highlight instead), and rely on system CJK fallbacks (`"Hiragino Sans"`, `"Yu Gothic"`, `"PingFang SC"`, `"Noto Sans KR"`) unless dynamically subsetted.
- **RTL & logical properties:** Use CSS logical properties (`margin-inline-start`, `padding-inline`, `text-align: start`) so Arabic/Hebrew layouts mirror cleanly without overriding every rule; keep phone numbers, code, and LTR identifiers isolated with `dir="ltr"` / `unicode-bidi: isolate`.

---

## 7. Anti-patterns & review checklist

**Stop doing these:**
- Defaulting to `Inter` or `Roboto` on every greenfield app without a reason.
- Pairing two nearly identical sans-serifs (`Inter` + `DM Sans`).
- Using a display/geometric font with closed apertures or poor `1/l/I` clarity for financial tables or dev consoles.
- Leaving `≥ 24px` headings at `letter-spacing: 0` and `line-height: 1.5`.
- Using `font-weight: 300` or `< 12px` text for anything users must read.
- Hardcoding arbitrary pixel sizes (`13px`, `15px`, `19px`) outside the token scale.

**Checklist:**
- [ ] Font choice fits the product archetype (or explicitly inherits the codebase's existing brand font).
- [ ] ≤ 2 font families, ≤ 6 sizes, 2–3 weights (400 / 500 / 600) across the screen.
- [ ] `tabular-nums` applied to all numeric table columns, prices, counters, and timers.
- [ ] Mobile form inputs are ≥ 16px; reading prose capped at ~65ch.
- [ ] Headings use negative tracking and `text-wrap: balance`; sentence case is consistent.
- [ ] Webfonts are `woff2`, subsetted/variable, with metric-matched fallback and `font-display: swap|optional`.
