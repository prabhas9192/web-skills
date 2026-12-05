# Layout patterns for product screens

Pick the pattern that fits the primary task, then adapt. Each entry: when to use, the shape,
and the mistakes that make it look amateur.

## Contents
- App shell
- Page header
- Data table / list
- Detail view
- Forms and settings
- Dashboard / overview
- Overlays: modal vs. drawer vs. popover vs. page
- Navigation
- Onboarding and auth
- Mobile adaptations

---

## App shell

```
┌──────────┬───────────────────────────────────────────┐
│ Logo     │ Page title            [secondary] [Primary]│
│          ├───────────────────────────────────────────┤
│ Nav      │                                           │
│ · Item   │  Content                                  │
│ · Item   │                                           │
│          │                                           │
│ ─────    │                                           │
│ Settings │                                           │
│ Account  │                                           │
└──────────┴───────────────────────────────────────────┘
```
- Sidebar for apps with 5+ sections; top nav for ≤5 sections or content-first products.
- Sidebar items: 32–36px tall, 14px medium text, 16–20px icons, current item clearly marked.
- Account/workspace switcher at top or bottom of the sidebar, settings near the bottom.
- Mistakes: logo larger than anything else on the screen; nav items with colored icons each in
  a different color; a sidebar and a top bar both carrying navigation.

## Page header

Title (left) + short description or breadcrumbs + actions (right). Tabs or filters sit directly
below and belong to the page, not floating elsewhere.
- One primary button. Group the rest into secondary buttons or an overflow (⋯) menu.
- Mistakes: a giant gradient banner atop a tool page; "Welcome back, John! 👋" as the title of a
  work screen.

## Data table / list

```
[Search…            ] [Status ▾] [Owner ▾]          [Export] [+ New]
──────────────────────────────────────────────────────────────────────
☐  Name ↓                 Status      Owner        Updated      Amount
☐  Northwind renewal Q3   ● Active    Priya Nair   2h ago     $12,400.00
☐  Halvorsen Logistics…   ○ Draft     —            May 14      $3,050.00
──────────────────────────────────────────────────────────────────────
1–25 of 1,284                                             ‹ 1 2 3 … ›
```
- The most important identifying column first, left-aligned. Numbers right-aligned, tabular.
- Status as small dot + text or a subtle badge — not a full-saturation pill on every row.
- Row actions on hover/focus at the right, or in a ⋯ menu; bulk actions appear when rows are
  selected.
- Sticky header for long tables; horizontal scroll inside the table container on mobile (or
  switch to a stacked card list), never the whole page.
- Filters reflected in the URL. Show active filter count and a "Clear" action.
- Mistakes: zebra stripes plus borders plus card wrapper all at once; every cell bold; dates in
  three formats; avatar + name + email crammed into every row when email isn't needed.

## Detail view

Header with the object's name, key status, and primary actions; then either:
- **Two columns** (≥1024px): main content (~2/3) + metadata sidebar (~1/3: owner, dates, tags).
- **Tabs** when the object has several large facets (Overview / Activity / Settings).
Metadata as a definition list: quiet label, prominent value, consistent label width.

## Forms and settings

- Settings: left sub-navigation (or tabs) by category; each section is a titled group with a
  short description; a single Save per section, or autosave with a visible "Saved" state.
- Alternative settings layout for wide screens: section title + description in a left column
  (~1/3), controls in the right column (~2/3).
- Danger zone (delete workspace) at the bottom, separated, with a clear destructive button.
- See `states.md` → Forms for validation and field rules.

## Dashboard / overview

Start from the questions the user asks every day ("Are we on track this month?", "What needs my
attention?") — not from "show some KPI cards and charts".
- Top: 3–5 key metrics, each with **context** (vs. last period, vs. target) and a defined time
  range shown once for the whole page.
- Then: the "needs attention" list (actionable items), then trends/charts.
- Charts: one clear message per chart, direct labels over legends, muted gridlines, the
  accent color for the series that matters and neutral for comparison series.
- Mistakes: 8 identical KPI cards; every card has a sparkline and a green arrow; pie charts with
  9 slices; decorative charts with no axis values.

## Overlays

See `references/feedback-and-overlays.md` for full surface selection rules, confirm-vs-undo, toast accessibility, tooltips vs. toggletips, and native `<dialog>` / Popover / CSS Anchor Positioning patterns.

| Use | When |
|---|---|
| Tooltip / toggletip | plain-text hover+focus hint (tooltip) vs. click-to-open rich help with links (toggletip) |
| Popover / dropdown | small choice or info anchored to a control |
| Modal dialog | short, focused task or confirmation that blocks the flow (≤ ~6 fields) |
| Drawer / side sheet | inspect or edit an item while keeping the list visible (bottom sheet on mobile) |
| Full page | long forms, multi-step flows, anything users may want to link to |

Modals: trap focus, inert background, close on Esc, return focus to the trigger, title that names the task,
actions bottom-right (primary rightmost) consistently across the app. Don't stack modals.

## Navigation

- Current location always visible (active nav item, breadcrumb, or page title).
- Back behavior works: URLs per view, tabs and filters in the URL.
- **Menus & item sorting:** See `references/navigation-menus.md` for how to order menu items (frequency, workflow sequence, Sears & Shneiderman Split Menus, semantic separators + danger last, A–Z only for lookups), Safe Triangle cascading submenus, and Disclosure `<nav>` vs. ARIA `role="menu"` boundaries.
- Command palette (`Mod+K`) and universal keyboard shortcuts for tools with frequent actions — see `references/keyboard-and-shortcuts.md` for the cross-platform grammar, Command Registry architecture, IME/`AltGr` guards, and WCAG 2.1.4 compliance.

## Onboarding and auth

- Auth: one centered column ~360–400px, logo, title, the form, one alternate path. No
  marketing carousel unless the product genuinely needs it.
- Onboarding: ask only what's needed to deliver first value; show progress for multi-step;
  let users skip and finish later; land them on a useful (not empty) screen.

## Mobile adaptations

- Sidebar → bottom tab bar (≤5 primary destinations) or a menu sheet.
- Tables → stacked list items showing the 2–3 most important fields; details on tap.
- Multi-column forms → single column. Page actions → sticky bottom bar for the primary action.
- Touch targets ≥44×44px, 8px spacing between adjacent targets, inputs ≥16px font.
- Respect safe areas: `padding-bottom: env(safe-area-inset-bottom)` for bottom bars.
