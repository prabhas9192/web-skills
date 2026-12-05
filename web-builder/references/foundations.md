# Foundations: tokens you can build on

Use this when a project has no design system yet, or to check an existing one for gaps.
If the project already has tokens, map these ideas onto its names instead of adding new ones.

## Contents
1. Spacing
2. Typography
3. Color (with light + dark starter set)
4. Radius
5. Elevation (borders and shadows)
6. Motion
7. Layout widths and breakpoints
8. Starter CSS
9. Tailwind mapping

---

## 1. Spacing

4px base. Use only these values for padding, margin, and gap:

| Token | px | Typical use |
|---|---|---|
| `--space-1` | 4 | icon-to-label gap, tight inline gaps |
| `--space-2` | 8 | gap between related controls, padding in small badges |
| `--space-3` | 12 | input/button horizontal padding (small), list item padding |
| `--space-4` | 16 | default component padding, gap between form fields |
| `--space-5` | 20 | card padding (compact) |
| `--space-6` | 24 | card padding, gap between groups inside a section |
| `--space-8` | 32 | gap between sections in a page |
| `--space-12` | 48 | gap between major page regions |
| `--space-16` | 64 | page top/bottom padding on large screens |

Rules:
- **Proximity = grouping.** Label→input: 6–8px. Field→field: 16–20px. Section→section: 32–48px.
  If those three are similar, the page looks like an undifferentiated list.
- **Padding scales with the container.** A 32px-tall button gets 12px side padding; a dialog gets
  24px; a page gets 24–32px (16px on mobile).
- 1px and 2px are allowed for borders and hairline offsets, not for layout spacing.

## 2. Typography

Pick a typeface deliberately for the product's voice and legibility — see `references/typography-and-fonts.md` for verified product-archetype pairings, optical metrics, OpenType numerals, and zero-CLS font loading. A second family is optional (mono for code/IDs/keys, or a display face for editorial headings). Never more than two families in a product UI.

Product UI scale (use `rem` so browser base font-size preferences scale cleanly for WCAG 1.4.4; mobile can drop the top two steps by one):

| Token | Size (`rem` @ 16px base) / line-height | Weight | Use |
|---|---|---|---|
| `--text-xs` | `0.75rem` (12px) / 1.33 | 500 | badges, table meta, timestamps (never body copy) |
| `--text-sm` | `0.875rem` (14px) / 1.43 | 400–500 | default UI text: table cells, inputs, buttons, menus |
| `--text-base` | `1rem` (16px) / 1.50 | 400 | reading text, form descriptions, empty-state body, mobile inputs |
| `--text-lg` | `1.125rem` (18px) / 1.44 | 600 | card / section titles |
| `--text-xl` | `1.375rem` (22px) / 1.28 | 600 | page titles in apps |
| `--text-2xl` | `1.875rem` (30px) / 1.20 | 600–700 | rare: dashboard hero numbers, auth screens |

Rules:
- Dense tools use 14px as the base; content/consumer apps use 16px. Inputs on mobile must be
  ≥16px or iOS zooms on focus.
- Weights: 400 regular, 500 medium (UI labels, buttons), 600 semibold (titles). Skip 300 and 800+
  in product UI — thin text fails contrast, heavy text shouts.
- Large text (≥24px) gets slightly negative letter-spacing (-0.01 to -0.02em). Small all-caps
  labels, if used at all, get +0.04em.
- Line length for reading: 60–75 characters (`max-width: 65ch`).
- `font-variant-numeric: tabular-nums` for anything numeric that aligns or updates.
- `text-wrap: balance` on headings, `text-wrap: pretty` on short paragraphs.

## 3. Color

Structure: **neutral ramp** (most of the UI) + **one accent ramp** (primary actions, selection,
links, focus) + **semantic ramps** (success, warning, danger, info — meaning only).

Each ramp has ~10–12 steps from very light to very dark. Assign by **role**, not by step number:

| Role | Light theme | Dark theme |
|---|---|---|
| App background | neutral-50 or white | neutral-950 |
| Surface (cards, panels) | white | neutral-900 |
| Subtle surface (hover rows, wells) | neutral-100 | neutral-800 |
| Border default | neutral-200 | neutral-800 |
| Border strong (inputs) | neutral-300 | neutral-700 |
| Text primary | neutral-900 | neutral-50 |
| Text secondary | neutral-600 | neutral-400 |
| Text tertiary / placeholder | neutral-500 (verify ≥4.5:1) | neutral-400 / custom step ≥4.5:1 (never raw 500 if <4.5:1) |
| Accent solid (primary button) | accent-600 | accent-500 |
| Accent text on neutral bg | accent-700 | accent-300 |
| Accent subtle bg (selected row) | accent-50 | accent-950 |

Rules:
- Verify contrast: body text ≥4.5:1, large text (≥24px, or ≥18.66px bold) and UI component
  boundaries ≥3:1. Text-tertiary on surface is the one most often failing — check it.
- Tint the neutrals very slightly toward the accent hue (or warm/cool on purpose); pure grey
  next to a saturated accent looks dead.
- Dark mode is **not** inverted light mode: use lighter surfaces for higher elevation, reduce
  saturation of accents, avoid pure #000 backgrounds and pure #fff text on large areas.
- Semantic colors carry meaning, so pair them with an icon or text ("Failed"), never color alone.
- Build ramps in OKLCH when generating new ones (even lightness steps, constant-ish chroma);
  ship hex or `oklch()` depending on browser targets.

## 4. Radius

Assign by role:

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 4–6px | badges, checkboxes, small chips |
| `--radius-md` | 6–8px | buttons, inputs, menu items |
| `--radius-lg` | 10–12px | cards, panels, popovers |
| `--radius-xl` | 14–16px | dialogs, sheets |
| `--radius-full` | 9999px | avatars, pills, toggles |

**Concentric rule:** an element nested inside a rounded container with padding `p` uses
`inner radius = outer radius − p` (minimum ~4px). Same radius inside and out looks bloated.

## 5. Elevation

Borders define structure; shadows mean "this floats above the page".

| Level | Treatment | Use |
|---|---|---|
| 0 | none — background color change only | page sections |
| 1 | 1px border (`--border`) | cards, tables, inputs |
| 2 | border + `0 1px 2px rgb(0 0 0 / .05)` | raised buttons, sticky headers on scroll |
| 3 | `0 4px 12px rgb(0 0 0 / .08), 0 1px 3px rgb(0 0 0 / .06)` | dropdowns, popovers, toasts |
| 4 | `0 16px 48px rgb(0 0 0 / .16), 0 2px 6px rgb(0 0 0 / .08)` | modals, command palette |

In dark mode shadows barely show — use a lighter surface plus a subtle border
(`rgb(255 255 255 / .06–.1)`) to show elevation.

## 6. Motion

| Token | Value | Use |
|---|---|---|
| `--duration-fast` | 120ms | hover, press, color changes |
| `--duration-base` | 180ms | dropdowns, tooltips, toggles |
| `--duration-slow` | 260ms | dialogs, drawers, page-level transitions |
| `--ease-out` | `cubic-bezier(.2, .8, .2, 1)` | things entering / responding |
| `--ease-in-out` | `cubic-bezier(.4, 0, .2, 1)` | things moving between positions |

Animate only `transform` and `opacity` (and colors). Exit faster than enter. Wrap non-essential
motion in `@media (prefers-reduced-motion: no-preference)`.

## 7. Layout widths and breakpoints

- Sidebar: 240–280px (collapsible to 56–64px icon rail).
- Reading column: 65ch. Forms: 480–640px max. Settings content: ~720px.
- Dialogs: 400–480 (confirm), 560–640 (form), 800–960 (complex).
- Page gutter: 16px mobile, 24px tablet, 32px desktop. Max content width 1200–1440px for apps
  with lots of data; let tables use the full width.
- Breakpoints: 640, 768, 1024, 1280, 1536 (Tailwind defaults are fine). Design and test at
  **320** (WCAG 1.4.10 Reflow floor), 375, 768, 1280, 1440.
- Header heights: 56–64px desktop, 48–56px mobile. Table rows: 40px (dense) / 48px (default) /
  56px (comfortable). Buttons/inputs: 32px (dense) / 36–40px (default) / 44px (touch).

## 8. Starter CSS

```css
:root {
  /* neutral (slightly cool) */
  --n-0:#ffffff; --n-50:#f8f9fb; --n-100:#f1f3f6; --n-200:#e3e6eb; --n-300:#cfd4dc;
  --n-400:#9aa3b0; --n-500:#6b7482; --n-600:#4f5764; --n-700:#3a414c; --n-800:#252a32;
  --n-900:#171a20; --n-950:#0e1014;
  /* accent — replace with the brand hue */
  --a-50:#eef4ff; --a-100:#dbe7ff; --a-300:#93b4fb; --a-500:#3d74f0; --a-600:#2c5fd9;
  --a-700:#234cb0; --a-950:#0f1d40;
  /* semantic (600 = text/solid on light) */
  --success-600:#15803d; --warning-600:#b45309; --danger-600:#c62828; --info-600:#0369a1;

  /* roles: light */
  --bg: var(--n-50); --surface: var(--n-0); --surface-subtle: var(--n-100);
  --border: var(--n-200); --border-strong: var(--n-300);
  --text: var(--n-900); --text-2: var(--n-600); --text-3: var(--n-500);
  --accent: var(--a-600); --accent-fg: #fff; --accent-text: var(--a-700); --accent-subtle: var(--a-50);
  --focus-ring: 0 0 0 2px var(--surface), 0 0 0 4px var(--a-500);
  --scroll-thumb: rgb(23 26 32 / 0.28); --scroll-thumb-hover: rgb(23 26 32 / 0.48);

  --space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px; --space-5:20px;
  --space-6:24px; --space-8:32px; --space-12:48px; --space-16:64px;
  --radius-sm:6px; --radius-md:8px; --radius-lg:12px; --radius-xl:16px;
  --shadow-1:0 1px 2px rgb(0 0 0 / .05);
  --shadow-3:0 4px 12px rgb(0 0 0 / .08), 0 1px 3px rgb(0 0 0 / .06);
  --shadow-4:0 16px 48px rgb(0 0 0 / .16), 0 2px 6px rgb(0 0 0 / .08);
  /* Replace the leading UI family with a deliberate choice from references/typography-and-fonts.md */
  --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, monospace;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: var(--n-950); --surface: var(--n-900); --surface-subtle: var(--n-800);
    --border: rgb(255 255 255 / .08); --border-strong: rgb(255 255 255 / .14);
    /* --text-3 uses #8b95a5 (5.76:1 on --surface #171a20, 6.29:1 on --bg #0e1014) — passes WCAG AA */
    --text: #eef0f3; --text-2: var(--n-400); --text-3: #8b95a5;
    --accent: var(--a-500); --accent-text: var(--a-300); --accent-subtle: var(--a-950);
    --scroll-thumb: rgb(255 255 255 / 0.24); --scroll-thumb-hover: rgb(255 255 255 / 0.44);
    color-scheme: dark;
  }
}
html { scroll-padding-top: 72px; scrollbar-gutter: stable; /* prevents sticky headers obscuring focused targets (WCAG 2.4.11) & scrollbar jump */ }
@supports not selector(::-webkit-scrollbar) {
  html, * { scrollbar-width: thin; scrollbar-color: var(--scroll-thumb) transparent; }
}
@supports selector(::-webkit-scrollbar) {
  ::-webkit-scrollbar { width: 8px; height: 8px; }
  ::-webkit-scrollbar-track, ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--scroll-thumb); border-radius: 9999px; border: 2px solid transparent; background-clip: padding-box; }
  ::-webkit-scrollbar-thumb:hover { background: var(--scroll-thumb-hover); border: 2px solid transparent; background-clip: padding-box; }
}
@media (forced-colors: active) { html, * { scrollbar-color: auto; } }
body { background: var(--bg); color: var(--text); font: 400 0.875rem/1.43 var(--font-sans);
  -webkit-font-smoothing: antialiased; }
[hidden] { display: none !important; } /* prevents .btn/.banner display:flex overriding [hidden] */
/* Transparent outline preserves box-shadow normally AND remains visible in Windows High Contrast (forced-colors) */
:focus-visible { outline: 2px solid transparent; outline-offset: 2px; box-shadow: var(--focus-ring); }
```

(Duplicate the dark block under `:root[data-theme="dark"]` if the app has a manual toggle.)

## 9. Tailwind mapping

With Tailwind, put the role tokens in the theme (`colors: { bg: 'var(--bg)', surface: ..., }`)
and use `bg-surface text-text-2 border-border` in components rather than raw `gray-500`
classes. Raw palette classes scattered through components are what make dark mode and
rebranding impossible later. Do not use arbitrary values (`p-[13px]`, `text-[15px]`) except for
a measured, commented reason. With shadcn/ui, its CSS variables already are role tokens — edit
those rather than overriding per component.
