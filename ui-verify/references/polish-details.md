# Polish details (P2 craft)

Small things that, together, make an interface feel built by people who care. Apply after
P0/P1 are fixed. Each is cheap; pick the ones visible in the current UI.

## Shape and depth
- **Concentric radii**: inner radius = outer radius − padding. A 12px card with 8px padding holds
  4px-radius children, not 12px ones.
- **Border over shadow** for things that sit on the page; shadows for things that float.
  Layer shadows (a tight one + a soft one) instead of one big blur:
  `box-shadow: 0 1px 2px rgb(0 0 0 / .06), 0 4px 12px rgb(0 0 0 / .06);`
- **Borders on colored surfaces**: use translucent borders (`rgb(0 0 0 / .08)` or
  `rgb(255 255 255 / .08)` in dark) so they adapt to any background.
- **Images inside rounded containers** get `outline: 1px solid rgb(0 0 0 / .06); outline-offset: -1px`
  so light images don't bleed into a light background.

## Alignment
- **Optical alignment**: icons and play/arrow glyphs often look off-center when mathematically
  centered — nudge 1px. Buttons with a leading icon take slightly less padding on the icon side
  (e.g. `padding: 0 14px 0 12px`).
- **Text and icons**: align icons to the text's cap height / center, not the line box;
  `display: inline-flex; align-items: center; gap: 6px` usually fixes it.
- **Hanging alignment**: bullets and quote marks hang outside the text edge so text lines align.
- **Baselines**: inline items of different font sizes in a row align on the baseline
  (`align-items: baseline`), not the center.

## Typography
- `font-variant-numeric: tabular-nums` on tables, timers, counters, prices that change.
- `text-wrap: balance` on headings; `text-wrap: pretty` on paragraphs.
- Real typographic characters: … (ellipsis), “ ” curly quotes, – en dash in ranges, × for
  dimensions, non-breaking space between number and unit (`10&nbsp;MB`).
- `-webkit-font-smoothing: antialiased` on macOS for light-on-dark text.
- Truncation: `overflow: hidden; text-overflow: ellipsis; white-space: nowrap;` plus `title`
  attribute or tooltip with the full value; `min-width: 0` on the flex parent so it can shrink.
- Multi-line clamp: `display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;`
- Webfont fallback metrics: pair `font-display: swap|optional` with `size-adjust` / `ascent-override` on a local fallback `@font-face` so swapping fonts never shifts layout (CLS).
- Keycap (`<kbd>`) styling: atomic token for keyboard hints (`font: 500 11px/1 var(--font-mono); font-variant-numeric: tabular-nums; padding: 2px 5px; border-radius: 4px; background: var(--surface-subtle); border: 1px solid var(--border); box-shadow: inset 0 -1px 0 var(--border-strong);`).

## Interaction
- Transitions on specific properties only: `transition: background-color 120ms, border-color 120ms, box-shadow 120ms;`
  — never `transition: all` (animates layout and causes jank).
- Press feedback: `:active { transform: scale(.98) }` on buttons (skip for large surfaces).
- Hover only on hover-capable devices: wrap in `@media (hover: hover) and (pointer: fine)`.
- Focus ring that works everywhere (including Windows High Contrast / `forced-colors`):
  `outline: 2px solid transparent; outline-offset: 2px; box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--accent);`
  (never strip `outline: none` — `box-shadow` disappears in `forced-colors` mode).
- Sticky header focus safety (WCAG 2.4.11): set `html { scroll-padding-top: <header-height + 16px>; }`
  so tabbing to anchored controls never hides them behind a sticky bar.
- Buttons keep their width when switching to a loading spinner (lock `min-width` or overlay the
  spinner and set label `visibility: hidden`).
- Expand the hit area of small icons without changing layout:
  `.icon-btn { position: relative } .icon-btn::after { content:""; position:absolute; inset:-8px }`.
- `cursor: pointer` only on things that act; `user-select: none` on button labels and drag handles.

## Layout details
- Sticky headers gain a bottom border/shadow only once content scrolls under them.
- `scrollbar-gutter: stable` on scroll containers (and `html` when modal scroll-locking is used) to stop `8–15px` horizontal layout shift when scrollbars appear/disappear.
- Reserve space for async content (fixed heights, aspect-ratio on images) to avoid layout shift.
- Long tables scroll inside a container with a sticky first column on mobile when the
  identifying column matters.
- Give scroll containers `position: relative`. Absolutely positioned children (visually-hidden
  `.sr-only` labels, tooltips, badges) otherwise escape the container's clipping and silently
  widen the whole page on mobile, which makes phones zoom out.
- Tables in a narrow column: let the identifying column take the leftover width and truncate
  (`td:first-child { width: 100%; max-width: 0 }` + ellipsis on its children + `title`), and
  `white-space: nowrap` on short columns (IDs, dates, amounts) so they never wrap mid-value.

## Side scrollbars & scrollers
- **Never hide functional vertical scrollbars:** Never set `scrollbar-width: none` or `::-webkit-scrollbar { display: none; width: 0 }` on `html`, `body`, dialogs, dropdowns, code blocks, or tables that scroll (`scrollHeight > clientHeight + 4`). (Only bounded horizontal chip/carousel rails with explicit prev/next `<button>` controls may suppress horizontal rails.)
- **Theme-synced slim side scrollbars (avoid thick `15px` OS chrome boxes):** Style standard (`thin`) exclusively behind `@supports not selector(::-webkit-scrollbar)` (so Chromium does not override rounded `::-webkit-scrollbar` pills with native arrow steppers), pair with tokenized `--scroll-thumb` / `--scroll-thumb-hover` colors + `color-scheme`, and reset inside `forced-colors`:
  ```css
  :root { --scroll-thumb: rgb(23 26 32 / 0.28); --scroll-thumb-hover: rgb(23 26 32 / 0.48); color-scheme: light; }
  :root[data-theme="dark"] { --scroll-thumb: rgb(255 255 255 / 0.24); --scroll-thumb-hover: rgb(255 255 255 / 0.44); color-scheme: dark; }
  html { scrollbar-gutter: stable; scroll-padding-top: 72px; }
  @supports not selector(::-webkit-scrollbar) {
    html, * { scrollbar-width: thin; scrollbar-color: var(--scroll-thumb) transparent; }
  }
  @supports selector(::-webkit-scrollbar) {
    ::-webkit-scrollbar { width: 8px; height: 8px; }
    ::-webkit-scrollbar-track, ::-webkit-scrollbar-corner { background: transparent; }
    ::-webkit-scrollbar-thumb {
      background: var(--scroll-thumb); border-radius: 9999px;
      border: 2px solid transparent; background-clip: padding-box;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: var(--scroll-thumb-hover); border: 2px solid transparent; background-clip: padding-box;
    }
  }
  @media (forced-colors: active) { html, * { scrollbar-color: auto; } }
  ```
- **Isolate nested scroll chaining:** Add `overscroll-behavior: contain` to every internal scrolling box (`dialog`, `.drawer-body`, `.menu-panel`, `.cmd-list`, `<pre>`, sidebars) so hitting the bottom stops wheel/touch inertia from yanking the document behind it.
- **Custom side progress / section rails:** Keep right-margin indicators (`right: >= 1rem`) clear of the native side scrollbar, provide `>= 24×24px` clickable targets, and include real keyboard-focusable anchor links (WCAG 2.5.7 / 4.1.2).

## Color and theming
- `color-scheme: light dark` on `:root` so native controls and scrollbars match the theme.
- `<meta name="theme-color">` matching the header background.
- Custom `::selection` color using the accent at low opacity.
- Disabled states use muted tokens, not just opacity, when opacity makes text fail contrast.

## Finishing touches
- Favicon and a meaningful `<title>` per page ("Invoices · Acme Billing", not "React App").
- Empty and error states have the same care as the populated state.
- Tooltips on icon-only buttons; in power tools, show keyboard shortcuts cleanly inside menus/tooltips/palettes — never broadcast raw `(Ctrl+K)` / `(⌘K)` strings inside public website header buttons.
- Consistent date display: relative for recent ("2h ago") with absolute on hover.
- Remove leftover debug UI, console logs, and commented-out markup from what ships.
- **The Deletion Test:** Before shipping, inspect every badge, eyebrow label, divider, caption, and wrapper card: if removing it leaves comprehension and task completion intact, delete it. For primary editorial/marketing pages, check `summary.titleBodyRatio` (`>= 2.5` display-to-body scale).
- **Embedded & container scroll safety:** Inside previewable panels, drawers, or iframes, scroll the explicit container via `scrollContainer.scrollTo({ top, behavior })` rather than bare `el.scrollIntoView()` (which can scroll outer parent viewports unexpectedly).
- **Classic `<script>` namespace hygiene:** Scope interactive scripts in an IIFE or `<script type="module">`; never declare top-level `const styles = ...` alongside injected `<style>` / styling helpers in global script scope.
- **Screen-reader labels vs. `.skip-link`:** Never apply `.skip-link` (`position: absolute; top: -4rem`) to hidden form/search `<label>` elements — inside any `position: relative` wrapper (such as `.search-wrap`), `-4rem` renders a floating badge right over preceding headings or subtitles; always use a clipped `.sr-only` utility (`width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; white-space: nowrap;`) for visually hidden labels.
