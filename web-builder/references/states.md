# States: everything besides the happy path

Most of what makes a UI feel "real" lives here. Implement these and make each one reachable
(fixture data, `?state=` param, Storybook story, or a dev toggle) so it can actually be reviewed.

## Component state matrix

| State | What changes | Notes |
|---|---|---|
| Default | — | |
| Hover | background or border one step stronger | pointer devices only (`@media (hover: hover)`); never the only affordance |
| Active / pressed | one more step, or `scale(.98)` | gives tactile feedback |
| Focus-visible | 2px ring with 2px offset in accent | must be visible on every background, including inside colored buttons |
| Disabled | 40–50% opacity or muted colors, `cursor: not-allowed` | explain why nearby if non-obvious ("Add a payment method to continue"); prefer leaving submit enabled and validating |
| Loading | spinner inside the button, label kept or changed to "Saving…", width locked | prevent double submit; don't disable the whole form |
| Selected / current | accent-subtle bg + accent text, or a 2px indicator | `aria-current` / `aria-selected` |
| Invalid | danger border + message below the field | message says how to fix, linked with `aria-describedby` |
| Read-only | no border/background, still selectable | different from disabled |

## Screen-level states

### Loading
- **Skeletons** that match the real layout (same row heights, same column widths) for content
  that takes >300ms. A centered spinner on a blank page makes the app feel slow.
- Don't show a loader at all for <300ms responses (delay it), and keep it up for at least
  ~400ms once shown to avoid flicker.
- Keep the shell (nav, header, filters) interactive while content loads.
- For refetches of data already on screen, keep the old data and show a subtle progress
  indicator instead of blanking the view.

### Empty — three different situations
| Kind | When | Content |
|---|---|---|
| First use | user has never created anything | what this area is for, one primary action to create the first item, optional sample/import |
| No results | search/filter matched nothing | echo the query, offer "Clear filters", suggest spelling/broader terms |
| Cleared | user finished everything (inbox zero) | quiet confirmation; no call to action needed |

Empty states are compact: a small illustration or icon at most, a one-line title, one sentence,
one button. Not a giant hero.

### Error
- Say **what** happened in plain language, **why** if known, and **what to do**: "Couldn't load
  invoices. Check your connection and try again. [Retry]".
- Scope errors to the smallest region: a failed widget shows an error in that widget, not a
  full-page crash.
- Keep the user's input. Never clear a form on a failed submit.
- Don't apologize, don't blame the user, don't show raw stack traces or error codes as the
  main message (an error ID in small text for support is fine).

### Partial / degraded
Some data loaded, some didn't; stale data; read-only mode; feature unavailable on this plan.
Show what you have and label what's missing.

### Permissions
Hide actions the user can never take; show-but-explain actions they could unlock ("Only admins
can invite members"). Don't show a button that errors when clicked.

### Overflow and extremes
Test with: a 60-character name, a single word with no spaces (URLs, emails), 0, 1, and 10,000
items, a number like 1,234,567.89, negative values, missing optional fields (no avatar, no
description), right-to-left text if the product supports it.
- Text: truncate with ellipsis plus full text in a tooltip/title, or wrap — decide per field.
- Counts: abbreviate (12.4k) in badges, full numbers in tables.
- Lists: paginate or virtualize beyond ~50–100 rows.

## Feedback patterns

See `references/feedback-and-overlays.md` for full latency budgets, overlay selection, toast accessibility rules, and native Popover/Dialog patterns.

| Situation | Pattern |
|---|---|
| Instant, reversible action (archive, move) | do it immediately + persistent inline/banner **Undo** (never auto-dismissing an Undo action before keyboard/magnifier users can reach it) |
| Destructive, irreversible action | `alertdialog` naming the object and consequence; for high stakes, type-to-confirm |
| Background job / AI multi-step work | inline progress or real step milestones + Cancel; notify in activity log on completion |
| Successful save / copy | point-of-action inline feedback ("Saving…" → "Saved", button morph "Copy" → "Copied") |
| Optimistic update failure | roll back without clearing user input + persistent inline error with one-click **Retry** (never a vanishing error toast) |

Confirmation dialog copy: title is the question ("Delete project 'Atlas'?"), body states the
consequence ("This deletes 214 files and can't be undone."), buttons name the action ("Delete
project" / "Cancel") — never "Yes" / "No" / "OK".

## Forms

- Labels above inputs (fastest to scan); placeholder is an example, not the label.
- Validate on blur or on submit, not on every keystroke while the user is still typing; clear
  an error as soon as it's fixed.
- On submit failure: show a summary if the form is long, focus the first invalid field.
- Mark the minority: if most fields are required, mark the optional ones "(optional)".
- Right input types and `autocomplete` attributes; never block paste.
- Group long forms into titled sections; one column is almost always better than two.
- Primary button at the end of the form, aligned with the inputs' left edge (or right-aligned
  in dialogs, consistently across the app).
