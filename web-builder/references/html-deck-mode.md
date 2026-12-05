# HTML Slide Deck Mode (Editorial × Ink & Swiss Internationalist)

Use single-file HTML horizontal slide decks (inspired by [`op7418/guizang-ppt-skill`](https://github.com/op7418/guizang-ppt-skill)) when delivering browser talks, AI product demos, or design reviews that benefit from interactive keyboard/touch paging, presenter dual-screen sync, and razor-sharp web typography.

---

## 1. Two Distinct Deck Families

| Family | Visual Grammar | Palette Tokens | Typography |
|---|---|---|---|
| **A. Editorial × Ink** (`Monocle` magazine + code) | Warm paper/porcelain canvas, restrained serif headlines + clean sans body + tabular monospace metadata, alternating light/dark every 2–3 slides (never >3 identical pages in a row) | Warm neutrals (`#f1efea` / `#f1f3f5`) + muted ink (`chroma ≤ 0.12`): `ink-classic`, `indigo-porcelain`, `forest-ink`, `kraft-paper`, `dune` | Serif display + sans body + mono metadata |
| **B. Swiss Internationalist** (Vignelli / Helvetica grid) | Exposed 1px grid lines, square (`0px`) photo frames with zero drop-shadows, ultra-tight left-aligned header axis, inverse display weight contrast | High-contrast paper (`#fafaf8`) + deep ink (`#0a0a0a`) + **single** functional accent (`#002FA7` IKB, `#FFD500` Lemon w/ `#7a5f00` small-text `--accent-ink` & `#0a0a0a` `--accent-on`, Lime, Safety Orange) | Sans throughout; inverse size-weight ladder |

> **Token role discipline:** Never reuse a raw bright accent (yellow/lime) directly on small body text — separate `--accent` (fills/rules), `--accent-ink` (small text contrast `≥ 4.5:1`), `--accent-display` (giant KPI numerals), and `--accent-on` (`#0a0a0a` vs `#ffffff` inside filled blocks).

---

## 2. Hard Typographic & Spatial Rules

- **Inverse Size-to-Weight Ladder:** Bigger = thinner, smaller = bolder:
  - `≥ 8vw`: weight `200`
  - `4–7.9vw`: weight `200–300`
  - `1.8–3.9vw`: weight `300–400`
  - `16–20px`: weight `400–500` (body floor `18px` for slides, captions/notes `≥ 16px`, mono kickers `≥ 14px`)
  - `13–15px`: weight `500–600` (**never `300` on `<= 16px` text**)
- **Dual Viewport Typographic Clamping (`min(Xvw, Yvh)`):** In 16:9 screens (`1vw : 1vh ≈ 1.78`), ensure `Y >= X × 1.6` (e.g., `min(11.6vw, 19vh)` hero, `min(7vw, 12vh)` section titles) so height caps do not silently shrink headlines on widescreen laptops.
- **Single Outer Axis & Kicker Stacking:** Keep header chrome, slide body, and footer on one shared outer edge (`5vw`) — never nest double `padding: 5vw` inside slide bodies. Stack small eyebrow kickers vertically *above* headlines (`flex-direction: column`), not horizontally beside them.
- **Non-duplicative Index Numbers:** When slide chrome already shows `01 / N`, omit decorative giant `01` numerals on covers/dividers.
- **Bottom Safe Zone & Overflow Measurement Ladder:** Keep lowest captions/KPIs `≥ 3vh` above bottom pagination (`nav-safe`), and fix overflows incrementally (`1–40px`: trim gaps only; `40–90px`: reduce padding/one module height; `90–160px`: tighten headline/body slightly; `160px+`: switch layout or split slide) without creating hollow bottom whitespace.

---

## 3. Media Slots, Screenshots & SVG Discipline

- **Standard Slots:** Lock containers to clean ratios (`21:9` hero strip, `16:10` / `4:3` split image, `16:9` showcase, `1:1` square grid) — never irregular source pixel aspect ratios.
- **Framing & Quiet Zones:** Use `object-fit: cover; object-position: center 35%` on photography (avoid `top center` slicing faces/interiors); use `object-fit: contain` on UI screenshots/diagrams (no arbitrary grey card borders behind white infographics). Require a ~30% low-detail quiet zone (or solid opaque placard) behind overlay headlines.
- **CleanShot-style Screenshot Framing Params:** Choose `ratio` (match slot), `background` (`paper` / `grid` / `plain`), `padding` (`standard` / `spacious`), `inset`, `shadow` (`editorial` in Editorial vs `none` in Swiss), `corners` (`small` vs `square` in Swiss), and `alignment` rather than redrawing crisp UI captures.
- **SVG Geometry Only:** Keep `<svg>` strictly for connectors, rings, arrows, and geometric charts; place readable diagram labels in real HTML Grid/Flex elements.

---

## 4. Presenter Mode Contract (Dual-Screen HTML Decks)

- **Keyed by stable `data-slide-id`:** Map `SPEAKER_NOTES` by slide ID so reordering slides never shifts presenter cues to the wrong page.
- **Dual 16:9 Previews + Audience Window:** Bind `P` in the corner control area to open Presenter Mode (`Current Slide` stacked above `Next Slide`, both synced via `postMessage` without reloading iframes, `"End of Presentation"` shown on the last slide's Next slot). Track link status (`Connecting` / `Synced` / `Disconnected` / `Popup blocked`) plus one-click `"Reopen audience screen"`.
- **Stage Controls:** Expose normalized-coordinate laser pointer & annotation drawing, `Black` / `White` / `Freeze` screen states, rehearsal elapsed vs per-slide timer (target planned talk total `≤ 90%` of slot duration to preserve Q&A buffer), optional auto-advance that pauses during overlays/annotations/disconnects, and explicit `First / Prev / Next / Last` controls.
