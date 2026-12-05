---
name: ui-color
description: Use when a UI needs colors, an OKLCH palette, dark mode, brand-to-token ramp generation, chart palettes, or contrast fixes; when the user asks which colors go together or how to fix muddy, garish, low-contrast, inconsistent, or "AI purple" colors.
---

# UI Color

Most "ugly AI UI" color problems are not taste problems. They are structural:

- **No system** — a dozen unrelated greys (#999, #9ca3af, #aaa, #ccc…) and hex values typed inline.
- **Accent sprayed everywhere** — brand color on icons, headings, borders, badges and buttons, so
  nothing stands out.
- **Default hue** — indigo/violet gradients chosen because they're the model's default, not because
  they mean anything for this product.
- **Semantic collisions** — a green brand next to green "success" badges; a red brand that reads
  as "error".
- **Failing contrast** — light grey text on white "for elegance"; white text on a mid-tone brand color.
- **Inverted dark mode** — pure black, neon accents, the light theme's shadows.

This skill fixes the structure: **primitive ramps → role tokens → components**, generated and
contrast-checked by `scripts/palette.mjs`.

## The model: ramps, roles, budget

1. **Ramps (primitives).** Each hue is an 11-step ramp (50 → 950) built in OKLCH so steps look
   evenly spaced. You get: neutral, accent, success, warning, danger, info.
2. **Roles (semantic tokens).** Components never use `accent-600` directly; they use `--accent`,
   `--text-2`, `--border`, `--danger-text`. Light and dark themes map roles to different steps.
   Rebranding = change the accent ramp; dark mode = change the role mapping.
3. **Budget.** In product UI, neutrals do almost all the work:
   - ~80–90% neutral surfaces, borders, and text
   - ~5–10% accent: primary buttons, links, selection, focus ring, the one key highlight
   - semantic colors only where something *means* success / warning / danger / info

   If you squint at a screen and see the accent in more than a few places, it's overused.

## Workflow

### 1. Pick the accent with a reason
- **Brand color given?** Use it. The generator keeps it exact and builds around it.
- **No brand?** Derive it from the product's subject and audience, not from habit. See
  `references/combinations.md` for verified starting points by product type and what each signals.
- Avoid indigo/violet (#6366f1-ish) and purple→blue gradients *as a default*. They're fine when
  chosen on purpose; they read as "AI template" when they're not.
- Check for semantic collision: green brand vs. success, red/orange brand vs. danger, yellow brand
  vs. warning, blue brand vs. info. The generator warns; the fix is to always pair semantic colors
  with an icon or label, and keep semantic colors in subtle-background badge form.

### 2. Generate the system
```bash
node <skill>/scripts/palette.mjs --accent "#0f766e" --tint 0.01 --neutral-hue warm \
  --css tokens.css --tailwind theme.css --dtcg tokens.tokens.json --html palette-preview.html
```
- `--tint` (0–0.02): how much the greys lean toward a hue. 0 = pure grey (clinical), 0.006–0.012 =
  subtle and modern, 0.02 = noticeably tinted.
- `--neutral-hue`: `auto` (lean toward the accent — cohesive), `warm` (friendlier, editorial,
  consumer), `cool` (technical, finance, dev tools), or degrees.
- `--tailwind`: emits a Tailwind v4 `@theme inline` block wired directly to your role + `--chart-1..8` tokens.
- `--dtcg`: exports standard **W3C DTCG `2025.10`** JSON (`$type`, `$value`, aliases, light/dark modes) for Figma, Penpot, Tokens Studio, and Style Dictionary interop.
- Automatically generates **8 colorblind-safe chart tokens (`--chart-1..8`)**, simulates **Protanopia / Deuteranopia** collisions between accent and danger/success, and includes `prefers-contrast: more` + `forced-colors: active` CSS resilience.
- Monochrome / near-black accents (e.g. `#111111`, `#1f2937`) stay neutral ink — dark ink buttons
  in light mode, crisp light-ink buttons in dark mode — instead of injecting artificial color.
- Open `palette-preview.html` and look at it: ramps, chart swatches, a sample card in light and dark, and every
  role pair's contrast ratio.
- `node palette.mjs --check "#9ca3af" "#ffffff"` checks a single pair (WCAG 2.2 + APCA Lc advisory); `--help` prints all flags.

### 3. Wire it in
- Plain CSS: include `tokens.css`; use `var(--surface)`, `var(--text-2)`, etc.
- Tailwind: map roles in the theme (`colors: { surface: 'var(--surface)', 'text-2': 'var(--text-2)', accent: { DEFAULT: 'var(--accent)', fg: 'var(--accent-fg)' } }`).
- shadcn/ui: set its CSS variables (`--background`, `--foreground`, `--primary`, `--muted-foreground`,
  `--border`, `--ring`…) from these roles instead of editing components.
- If the project already has tokens, don't replace them wholesale. Run the generator on their
  accent, compare, and fix only failing pairs or missing roles.

### 4. Apply by role (what goes where)

| Element | Role |
|---|---|
| Page background | `--bg` |
| Cards, panels, table, inputs | `--surface` + `--border` |
| Row hover, wells, code blocks | `--surface-subtle` |
| Input / select / checkbox borders | `--border-input` (≥3:1, so the control is visible) |
| Headings, primary text, values | `--text` |
| Labels, descriptions, table headers | `--text-2` |
| Placeholders, timestamps, hints | `--text-3` |
| Primary button | `--accent` bg + `--accent-fg` text; hover `--accent-hover` |
| Secondary button | `--surface` + `--border-input` + `--text` |
| Links, active tab text | `--accent-text` |
| Selected row / nav item | `--accent-subtle` bg + `--accent-text` |
| Focus ring | `--focus-ring` |
| Status badges | `--{success,warning,danger,info}-subtle` bg + `-text` |
| Destructive button | `--danger-solid` + white |

### 5. Verify in the real UI
Run the ui-refine audit: `textColors` should be roughly the role count, and `contrastFailures` zero.
Check dark mode separately — every surface, every badge, every chart.

## Combination rules that hold up

- **Neutral + one accent** is the default for tools and dashboards. It's not boring; it's what
  makes the one accent mean "act here".
- **A second accent** only when there's a second job (e.g. a highlight color for search matches,
  or a marketing color distinct from the action color). Pick it analogous (±30–60° hue) for calm, or
  complementary (~180°) for a deliberate pop, and give it a far smaller budget than the first.
- **Same lightness, different hue looks flat** — when two colors sit next to each other (tags,
  chart series), vary lightness, not just hue.
- **Saturation follows area.** Big areas (backgrounds, sidebars) get low chroma; small things
  (buttons, dots, badges) can be saturated. A fully saturated large surface looks cheap.
- **Tinted neutrals** (`--tint` 0.006–0.012) make the accent feel integrated. Pure grey next to a
  saturated accent looks dead; heavily tinted grey looks dirty.
- **Gradients** are for brand moments (marketing hero, illustration, empty-state art), built from
  neighboring hues of one ramp. Not for buttons, cards, or page headers in a tool.
- **Status color is never alone.** "Failed" text + icon + danger tint; colorblind users and
  grayscale printouts must still get it.
- **Charts** need their own palette: categorical (up to ~6–8 distinguishable hues at similar
  lightness, colorblind-checked), sequential (one ramp light→dark), diverging (two ramps meeting at
  neutral). Use the dataviz skill if available. The accent marks the series that matters; comparison
  series stay neutral.

## Dark mode

- Not an inversion. Elevation goes **lighter** (bg 950 → surface 900 → subtle 800), not shadowed.
- Avoid pure #000 and pure #fff on large areas; the generator's 950/50 steps are already offset.
- Accents: the same hue, often one step lighter for text (`--accent-text` = 300 in dark); keep solid
  buttons the brand color if it passes contrast.
- Borders: low-alpha white or the 800 step. Shadows barely show — rely on surface steps.
- Check images, logos, and illustrations: transparent dark logos disappear on dark backgrounds.

## Contrast standards

WCAG 2.2 ratios are the normative baseline (and what the scripts check): 4.5:1 for normal text,
3:1 for large text (≥24px or ≥18.66px bold) and for UI component boundaries and focus indicators.
APCA (the perceptual model once proposed for WCAG 3) is a useful second opinion for thin or very
small text and dark mode, but as of late 2026 WCAG 3 is still a draft and its contrast method is
not settled — don't ship anything that fails WCAG 2 because APCA says it's fine.

## Reference files
- `references/combinations.md` — verified starting palettes by product type, with what each signals and pitfalls. Read it when no brand color is given or when the user asks "what colors should I use".
- `scripts/palette.mjs` — generator and contrast checker. Run with `--help`-style flags shown above; no dependencies (Node 18+).
