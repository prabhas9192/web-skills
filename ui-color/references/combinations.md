# Verified starting palettes

Every accent below was run through `scripts/palette.mjs` with the listed settings: all role pairs
pass WCAG 2.2 AA in both light and dark themes. These are **starting points**: pick by what the
product needs to signal, then adjust the hue a few degrees so it's yours. If the product has a
brand color, use that instead.

Command pattern: `node palette.mjs --accent "<hex>" --tint <t> --neutral-hue <h> --html preview.html`

## By product type

| Product feel | Accent | Tint / neutral | Button text | Signals | Watch out |
|---|---|---|---|---|---|
| Finance, banking, B2B trust | Cobalt `#2450c9` | 0.008 cool | white 6.9:1 | stable, precise, serious | blue is common — make it distinct with a cooler neutral and confident type, not a gradient |
| Developer tools, infra | Signal orange `#d9480f` → button `#c63c00` | 0.006 cool | white 5.2:1 | energy on a graphite base, terminal-adjacent | close to danger: give errors red + icon, keep orange for actions only |
| Health, care, wellbeing | Teal `#0f766e` | 0.01 warm | white 5.5:1 | calm, clinical without being cold | teal on warm grey; avoid adding bright green success badges next to it |
| Sustainability, agriculture, outdoors | Forest `#2f6b3f` | 0.008 warm | white | grounded, natural | collides with success — shift success toward 160–170° or always use icons |
| Creative tools, community, lifestyle | Plum `#8e2c7f` | 0.01 warm | white 7.5:1 | expressive, a bit premium | keep it to actions; plum headings everywhere look heavy |
| Data, analytics, maps | Ocean `#0b6bcb` | 0.01 auto | white | clear, informational | close to info — use info sparingly or shift it to cyan (~210°) |
| Food, hospitality, marketplaces | Tomato `#c2410c` | 0.012 warm | white | appetite, warmth, urgency | close to danger; confirmations and errors need distinct treatment |
| Logistics, industrial, construction | Amber `#f59e0b` | 0.006 cool | dark `#141516` 8.5:1 | safety signage, attention | collides with warning; light accents need **dark** button text, never white |
| Productivity, notes, calm work | Slate blue `#3b5b8c` | 0.012 auto | white | quiet, focused, low-stimulation | can feel dull: rely on great typography and spacing |
| Luxury, editorial, heritage | Brass `#8a6a12` | 0.008 warm | white | crafted, premium | near warning hue; use serif display type and restraint, not gold gradients |
| AI / creative software (chosen on purpose) | Iris `#5b4fd6` | 0.012 auto | white 5.9:1 | imaginative, techy | this is the most overused AI-product hue — only if the brand truly calls for it |
| Youth, playful consumer | Lime `#84cc16` or Yellow `#f5c518` | 0.01 auto | dark text 9–11:1 | fresh, loud, fun | bright accents must use dark text; use the darker 700–800 steps for links |
| Monochrome / ink | Near-black `#1f2937` or `#111111` | 0 | white (light) / dark on light ink (dark) | minimal, editorial | with no hue, the primary action must win through weight and size; consider one small signal color |

## Neutral temperature cheat sheet

| Neutral | `--neutral-hue` | Good for |
|---|---|---|
| Pure grey (tint 0) | — | monochrome brands, photo-heavy UIs where images carry color |
| Cool (≈250°) | `cool` | finance, dev tools, analytics, enterprise |
| Warm (≈70°) | `warm` | health, consumer, editorial, food, education |
| Accent-tinted | `auto` | cohesive brand feel; the default when unsure |

## Pairings for a second accent (use sparingly)

Rotate the accent hue in OKLCH and generate a second ramp with `--accent` set to the result:
- **Analogous (±30–45°)** — calm, cohesive (teal + blue, plum + rose). Good for charts' 2nd series,
  tags, illustrations.
- **Complementary (~180°)** — strong pop (cobalt + amber, teal + coral). Use for one highlight,
  e.g. "new" markers or a marketing CTA — never as a second button color.
- **Split-complementary (180° ± 30°)** — contrast with less tension than a pure complement.

## Combinations that read as "AI template"

Fine when chosen deliberately; a red flag when they show up unasked:
- Indigo/violet → blue gradient on hero, buttons, or headers.
- Purple primary + green "+12%" pills + grey #9ca3af body text.
- Every card a different pastel (pink, mint, lavender, peach) with matching emoji.
- Near-black page with one neon (acid green, hot pink) accent on everything.
- Cream background + terracotta accent + serif display (the "editorial AI" look).
- Rainbow status pills where every status gets its own saturated color.
