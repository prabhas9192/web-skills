# Real-Codebase Mode (React, Next.js, Tailwind & shadcn/ui)

Single-file HTML demos start from a blank slate; production repositories already have tokens, primitives, routing, and build pipelines. Inventing a parallel token set or scattering arbitrary Tailwind classes (`p-[13px]`, `bg-[#6366f1]`, `bg-gray-500`) inside an existing app is the #1 tell of amateur AI edits.

## 1. Discover Before Touching Any Component

Run the static codebase scanner first:

```bash
node ~/.claude/skills/ui-refine/scripts/codebase-audit.mjs <project-dir>
```

Inspect its `stack` and `designSystem` output before writing JSX/CSS:
1. **Role tokens (`globals.css` / `app.css` / `tokens.css`):**
   - **shadcn/ui (`components.json`):** Uses `--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--muted-foreground`, `--accent`, `--destructive`, `--border`, `--input`, `--ring` (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`). Tune these OKLCH values in `:root` and `.dark` (verified with `palette.mjs`) — **never** bypass them with `bg-slate-900 dark:bg-slate-950` or `bg-[#141414]` in JSX!
   - **Tailwind v4 (`@theme` / `@theme inline`):** Map semantic CSS variables inside `@theme inline { --color-surface: var(--surface); ... }` so utility classes (`bg-surface`, `text-text-2`) stay single-source.
2. **Existing `components/ui/*` primitives:**
   - Reuse `<Button>`, `<Dialog>`, `<Sheet>`, `<DropdownMenu>`, `<Command>`, `<Table>`, `<Badge>`, `<Tabs>` from `components/ui/`. Do not hand-roll raw `<div onClick>` modals or custom `<button className="px-4 py-2 rounded...">` clones alongside an existing `<Button variant="outline" size="sm">`.
3. **React / Next.js architecture boundaries:**
   - Keep route layouts and data-fetching pages as **Server Components** where applicable; push `"use client"` down to interactive leaf islands (filter bars, command palettes, drawers, charts).
   - Never put dev state switchers (`Live | Loading | Empty | Error`) in the shipped page header. Wire empty/loading/error previews via URL search params (`?state=empty`), Storybook stories, or `Mod+K` dev commands gated behind `process.env.NODE_ENV === 'development'`.

## 2. Zero Token-Bypass Rules (Enforced by `codebase-audit.mjs --strict`)

| Forbidden in JSX/TSX/Vue/Svelte | Use instead |
|---|---|
| `p-[13px]`, `gap-[18px]`, `text-[15px]`, `rounded-[9px]` | Standard 4px scale (`p-3`, `gap-4`, `text-sm`, `rounded-md`) |
| `bg-[#6366f1]`, `text-[#888]`, `style={{ color: '#666' }}` | Semantic role classes (`bg-primary`, `text-muted-foreground`) |
| `bg-gray-100 dark:bg-gray-900`, `text-slate-500` | Role tokens (`bg-muted`, `bg-card`, `text-muted-foreground`) |
| `transition-all` | `transition-colors`, `transition-transform`, `transition-opacity` |
| `cursor-none` | Native pointer (`cursor-pointer` on custom controls if needed) |
| `overflow-y-auto scrollbar-none` | Slim themed side scrollbar (`polish-details.md`) + `overscroll-contain` |

## 3. Dual Verification Against the Running Dev Server

Always pass **both** static codebase hygiene and live rendered DOM + visual taste checks:

```bash
# 1. Static token & component hygiene
node ~/.claude/skills/ui-refine/scripts/codebase-audit.mjs <project-dir> --strict

# 2. Live multi-viewport + dark/light + deep interaction audit against the dev server
node ~/.claude/skills/ui-refine/scripts/audit-run.mjs http://localhost:3000/<route> \
  --widths 1440,375,320 --themes light,dark --screenshots ui-refine/shots --smoke --strict
```

Then run **`ui-critic`** via an independent subagent on `ui-refine/shots/*.png` to verify visual hierarchy, mobile chrome economy, and subtraction craft.
