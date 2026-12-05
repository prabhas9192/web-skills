# Critique rubric

Work top to bottom: the earlier sections are what users notice first. For each item, note a
finding only if it's actually wrong — this is a checklist to look through, not a form to fill.

## 0. Squint test (do this first, on each screenshot)
Blur your eyes (or mentally downscale the screenshot). What are the first three things you see?
They should be: the page's purpose (title), the primary content, the primary action — in that
order. If the first thing is a logo, a decorative gradient, a sidebar, or a row of identical
cards, hierarchy is wrong.

## 1. Does it work? (P0)
- Anything overflowing, overlapping, clipped, or cut off at 1440, 768, 375, or **320px** (WCAG 1.4.10 Reflow)?
- Are functional side scrollbars visible and draggable (`hiddenFunctionalScrollbar === 0`, never hidden with `scrollbar-width: none` / `display: none`) and do inner scrollers contain inertia (`overscroll-behavior: contain`, `scrollChainingTrap === 0`)?
- Any text unreadable (contrast, size, text over busy image/gradient where `contrastUnknownOverImages > 0`)?
- Any broken images (`brokenImages`), runtime JS console errors, or dead buttons?
- Can every control be reached and operated with the keyboard, with a visible focus ring (including `outline: 2px solid transparent` for `forced-colors`) that isn't hidden under a sticky header (`2.4.11`)?
- Do drag-and-drop interactions / sliders have single-pointer click fallbacks (`2.5.7`), and do auth forms allow password managers / paste (`3.3.8`)?
- Any state that leaves a blank screen or a raw error?
- Does dark mode have invisible text, white flashes (FOWT on reload), or light-only images/logos?

## 2. Hierarchy and clarity (P1)
- Is there exactly one primary action per view, visually dominant?
- Can you tell the page title from section titles from body text at a glance?
- Are labels quieter than the values they label?
- Is everything the same visual weight (all bold, all colored, all boxed)? Something must be quiet.
- Is any decoration competing with content (gradients, illustrations, big icons, colorful badges)?
- Are destructive actions visually distinct and not the default?

## 3. Layout, spacing, alignment (P1)
- Are spacing values consistent and from a scale? (Check the audit's `offScaleSpacing`.)
- Is space inside groups smaller than space between groups? Can you see the grouping without
  borders?
- Do elements share edges? Look for things that are almost but not quite aligned (2–6px off).
- Are cards used only where grouping is real? Nested cards inside cards? Can single-purpose wrapper borders, redundant eyebrow labels/status pills, or stacked `border + shadow + tint` on the same element be subtracted without losing function?
- Is content width sensible (reading text ≤75ch, forms not stretched across 1400px)?
- Does the mobile layout reflow intentionally, or is it the desktop layout squeezed?

## 4. Typography (P1)
- How many sizes and weights? (Audit `fontSizes`, `fontWeights`.) Can any be merged?
- Body text at least 14px in tools, 16px in reading contexts; nothing important under 12px.
- Line-height ~1.4–1.6 for body, tighter (~1.1–1.25) for large headings.
- Headings balanced (no single orphan word on the last line).
- Numbers in tables right-aligned and tabular.
- Consistent case: sentence case for UI labels and buttons (or whatever the product uses —
  but one convention).

## 5. Color (P1)
- How many distinct text and background colors? (Audit.) Do they map to roles?
- Is the accent color reserved for primary actions, links, selection, focus — or sprayed around?
- Semantic colors used only for meaning, and never as the only signal?
- Do greys harmonize (same temperature) or are there several unrelated greys?
- Dark mode: surfaces get lighter with elevation, accents not over-saturated.

## 6. Components and consistency (P1)
- Do all buttons of the same kind share height, radius, padding, font? Same for inputs.
- One icon set, one stroke weight, consistent size relative to text?
- Do similar things look similar and different things look different across screens?
- Radii consistent by role and concentric when nested?
- Borders and shadows consistent with the elevation model (shadows only on floating things)?

## 7. Visuals, graphs & data display (P1)
- Does the visual tier match the product? (Modern sites/apps use sleek UI-native strips, sparklines, rails, heatmaps, or live UI slices — not forced bar/pie charts; classic BI/finance uses rigorous zero-chartjunk charts.)
- Zero chartjunk: no outer chart borders, no heavy/vertical gridlines, no 45°-rotated axis labels, no >4-slice pie charts, no 3D/speedometer gauges?
- Bar charts start at 0; focus series uses `--accent` while comparison series stay neutral (or colorblind-safe categoricals); direct labels used over distant legends?
- Every chart/SVG has an accessible name (`chartsWithoutLabel === 0`) and remains readable at 375px?

## 8. States and content (P1)
- Populated, empty, loading, error, long-content states exist and look designed?
- Realistic data, no placeholder names/lorem, no suspiciously round numbers?
- Zero hype or cheerleading copy ("supercharge", "unlock your potential", "next-gen", "AI-powered" badges, "Woohoo! / You're all set!" toasts); confirmations stay calm and specific ("Saved", "3 invoices deleted · Undo")?
- Button labels say what happens; errors say how to recover; terminology consistent across
  screens ("project" vs. "workspace" vs. "space")?
- Dates, numbers, currencies formatted consistently for the locale?

## 9. Interaction feel, latency & overlays (P2 / P1 where broken)
- Hover, active, focus states on every interactive element; hover only where pointer exists?
- Every click/tap reacts within ~100ms; loaders delay ~150–300ms (no flash of spinner); buttons don't change width when loading?
- Transitions short (120–200ms) on specific properties — zero `transition: all` (check audit `transitionAll`)?
- Reversible actions use Undo instead of "Are you sure?" modals; errors and action buttons never vanish in auto-dismissing toasts?
- Tooltips contain plain text only (interactive help uses click-triggered toggletips/popovers); modals never stack?

## 10. Keyboard, menus & ambient surfaces (P1 / P2)
- Can every control and modal be operated completely via keyboard (`Tab`, `Enter`/`Space`, `Esc` returning focus to trigger)?
- Menus: items ordered by task type (workflow / frequency / split menu / A–Z lookup), ≤ 9 grouped items per tier, destructive actions isolated at bottom behind a separator, Safe Triangle on cascading hover submenus, `<nav>` dropdowns using Disclosure (`<button aria-expanded>`) rather than `role="menu"`, and 500ms typeahead on `role="menu"`?
- Ambient wallpapers / animated backgrounds: DPR capped `≤1.0×`, IGN dithering on dark gradients, pauses on `visibilitychange` + off-screen, `prefers-reduced-motion: reduce` freezes frame + explicit Pause control (`WCAG 2.2.2`), native pointer stays usable (`no cursor: none`), and foreground text clears `>= 4.5:1`?
- Do power-user shortcuts normalize `Mod` (`⌘` vs. `Ctrl`), guard IME/inputs, avoid Windows `Ctrl+Alt` (`AltGr`), and provide a WCAG 2.1.4 disable/remap mechanism for any single-character keys?
- Are keyboard hints shown cleanly as OS-aware `<kbd>` chips inside tooltips, menus, and `Mod+K` command palettes?
- **Side scrollbars & scrollers:** Does the page use a sleek tokenized `8px` pill / `thin` theme-synced side scrollbar (`chunkyDefaultScrollbar === 0`, `unstyledDarkScrollbar === 0`) rather than a thick `15px` OS chrome strip, with `scrollbar-gutter: stable` and `>= 1rem` clearance from any right-margin scrubber rail?

## 11. Craft details (P2)
See `polish-details.md`.

## Writing findings

One line each, specific enough to act on:

- ✅ "P1 · Invoices table, 1440 — 'Amount' column left-aligned and proportional digits; values
  don't line up. Right-align + tabular-nums."
- ❌ "The table could look more polished."
