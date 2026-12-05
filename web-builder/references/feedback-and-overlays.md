# Time, feedback, and overlays

Every interface spends two budgets: **time** (how long people wait, and how it feels) and
**attention** (how much a message or overlay interrupts them). Most "this feels janky / annoying"
problems are the wrong surface spent against the wrong budget: a spinner that flashes for 120ms,
a modal for something reversible, an error in a toast that vanishes before it's read.

## Contents
1. Response-time budgets
2. Loading feedback: what to show, and when
3. Long waits and AI/agent tasks
4. Choosing the surface (modal, drawer, popover, tooltip, toast, banner, inline)
5. Confirm vs. undo
6. Modal rules
7. Toasts
8. Tooltips vs. toggletips
9. Optimistic UI
10. Native platform first
11. Review checklist

---

## 1. Response-time budgets

| Time | What the user experiences | What the UI owes them |
|---|---|---|
| ≤ 16ms per frame | smooth motion | no dropped frames while scrolling/dragging/animating (animate transform/opacity only) |
| ≤ 100ms | "I did that" — direct manipulation | visible reaction to every click/tap/keypress: pressed state, optimistic change, inline pending |
| ≤ ~200ms | crisp | target for interaction-to-next-paint (INP); beyond ~500ms feels broken |
| 0.1–1s | noticeable but in flow | no loader needed for most actions if feedback was immediate |
| 1–10s | conscious waiting | show progress or a content-shaped skeleton; say what's happening |
| > 10s | attention leaves | determinate progress or steps, an estimate if possible, **Cancel**, and let them leave and come back (notify on completion) |

The rule that matters most: **acknowledge within 100ms even if the work takes 2 seconds.** A
click with no visible response causes double-clicks and duplicate submissions.

## 2. Loading feedback: what to show, and when

**Hysteresis — don't flash loaders.**
- Wait ~150–300ms before showing any loader. Fast responses go straight to the result.
- Once a loader is visible, keep it at least ~300–500ms so it doesn't strobe.

**Pick the indicator by what's loading:**
| Situation | Use |
|---|---|
| One control's action (Save, Send), short | inline spinner **inside the button**, width locked, label kept or "Saving…" |
| Structured content (table, feed, cards, dashboard) | skeleton matching the real geometry (same row heights/columns) so nothing shifts |
| Uploads, exports, imports, anything > ~3–5s with real milestones | determinate progress bar or step list |
| Refetching data already on screen | keep showing the old data + a subtle "Updating…" indicator (stale-while-revalidate) |

- Progress should never sprint to 99% and stall; a bar that eases toward completion feels faster
  than one that stalls. Never fake progress you don't have — use steps instead.
- Skeletons: subtle shimmer at most, static pulse under `prefers-reduced-motion`. A skeleton still
  on screen after ~10s looks broken — switch to an explanation or error.
- Explain the wait in domain words: "Checking invoice totals…" beats "Loading…".

## 3. Long waits and AI/agent tasks

Multi-step AI or agent work routinely takes 5–120s. Make the wait legible and controllable:
- **Narrate real milestones** mapped to backend events ("Read 3 files → Ran tests (2 failed) →
  Drafting fix…"). Never invent steps that aren't happening.
- **Stream prose, buffer structure.** Text can stream token by token; tables, cards, charts and
  JSON-driven UI should appear once valid, behind a layout-stable placeholder (no layout jumps).
- **Don't hijack scroll.** Auto-scroll only while the user is at the bottom; once they scroll up,
  stop and offer a "Jump to latest" control.
- **Always offer Stop/Cancel**, keep the user's request visible, and for tasks over ~30s let them
  navigate away and notify them when it's done.

## 4. Choosing the surface

Ask in order: Does work have to stop? Is it tied to a specific control? Does it need action? Must it persist?

| Surface | Blocks? | Best for | Anti-pattern |
|---|---|---|---|
| **Inline message** | no | validation errors, "Saved", contextual warnings next to the control | putting the error far from the field |
| **Banner (page/section)** | no | outage, offline, billing overdue, trial ending — persistent states | stacking 3–4 banners; dismissible banners for unresolved problems |
| **Toast / snackbar** | no | low-stakes confirmations of the user's own action ("Link copied") | errors, critical info, or action buttons in an auto-dismissing toast |
| **Tooltip** | no | short plain-text label for an icon button or shortcut | links/buttons inside it; essential instructions hidden in it |
| **Toggletip / popover** | no | click-to-open help with links, menus, pickers, quick filters | hover-only (fails on touch and keyboard); opening off-screen |
| **Drawer / side sheet / bottom sheet** | usually no | inspect/edit an item while keeping the list visible; filters | multi-page workflows crammed in with no URL |
| **Modal dialog** | yes | short focused task that must be isolated (≤ ~6 fields), re-auth | marketing pop-ups on page load; stacking modals |
| **Alert dialog** | yes | irreversible, high-impact confirmation | using it for reversible actions (use Undo) |
| **Full page** | — | long forms, multi-step flows, anything worth linking to | forcing these into a modal |
| **Notification center / activity log** | no | async results (exports finished), history of missed events | upsell spam with pulsing red badges |

Don't interrupt before delivering value: no newsletter/review/permission prompts on page load. Ask
for permissions right after an action that makes the value obvious (e.g. notifications after
placing an order, to track delivery). Every unnecessary interruption trains users to click through
the one warning that matters.

## 5. Confirm vs. undo

| Action | Pattern |
|---|---|
| Reversible (archive, move to trash, remove from cart, reorder) | do it immediately + **Undo** (soft delete with a retention window) — no "Are you sure?" |
| Hard to undo, moderate impact (publish, send to 500 people) | confirmation that summarizes the consequence, verb button: "Send to 512 subscribers" |
| Irreversible, high impact (delete workspace, revoke API key, transfer funds) | alert dialog with friction scaled to impact: type the resource name, or re-authenticate |

Buttons always name the action ("Delete workspace" / "Keep workspace"), never "Yes/No" or "OK/Cancel".

## 6. Modal rules

1. Use only when the flow can't continue without a decision, or the input must be isolated.
2. Never stack modals — turn the second step into an in-dialog step, a drawer, or a page.
3. Focus moves into the dialog on open; Tab cycles inside; the background is inert
   (`<dialog>.showModal()` gives you this, plus `::backdrop` and Esc).
4. Esc closes non-destructive dialogs; closing returns focus to the element that opened it.
5. Title names the task; buttons name the actions; primary action placement is consistent app-wide.
6. On small screens, become a bottom sheet or full-screen view with actions in thumb reach and
   above the on-screen keyboard.

## 7. Toasts

If a message matters, it shouldn't disappear on its own in a corner; if it doesn't matter, it
probably shouldn't interrupt at all. Auto-dismissing toasts are missed by screen-magnifier users,
slow readers, and keyboard users trying to reach an Undo button before it vanishes.

- Prefer feedback at the point of action: the button morphs "Copy" → "Copied" for ~2s; an inline
  "Saved" status near the editor header ("Saving…" → "Saved" → "Offline — changes queued").
- Keep tone calm and specific ("Saved", "3 invoices deleted · Undo") — never over-cheerful filler ("Woohoo! You're all set!").
- Errors and anything with an action (Undo, Retry) go inline or in a persistent banner/toast that
  stays until dismissed — and are also recorded somewhere recoverable (activity log).
- If a toast has a timer: ≥ 5s plus reading time, pauses on hover and focus-within, dismissible.
- Announce with a live region that exists at page load (`aria-live="polite"` container, text
  injected later) — newly mounted live regions are announced unreliably. Use `role="alert"`
  (assertive) only for genuine errors that need immediate attention.

## 8. Tooltips vs. toggletips

- **Tooltip**: plain text only, shown on hover **and** keyboard focus, linked with
  `aria-describedby` (or as the accessible name for icon-only buttons), stays open while the
  pointer moves onto it, dismissible with Esc (WCAG 1.4.13). Not the `title` attribute — it's
  invisible to keyboard and touch users.
- **Toggletip / disclosure popover**: a real `<button aria-expanded>` that opens on click/tap, can
  hold sentences, links and buttons, closes on Esc, outside click, or a second click.

## 9. Optimistic UI

Update local state immediately and reconcile in the background — this is why the best tools feel
instant. Rules:
- On failure, roll back **without destroying input**: restore the item in an editable error state
  with the user's text intact and a Retry action.
- Use client-generated IDs / idempotency keys so retries and double-clicks don't create duplicates.
- Never be optimistic about irreversible external effects: don't show "Payment succeeded" or
  "Sent" before the server confirms.
- Frameworks help: React 19 `useOptimistic` for optimistic state, `useTransition` to keep input
  responsive during heavy re-renders.

## 10. Native platform first

Before reaching for an overlay library or z-index escalation, use what browsers provide — and
check current support for your targets (caniuse / MDN), with a fallback for the newer items:
- `<dialog>` + `showModal()`: top layer, backdrop, inert background, focus handling, Esc.
- **Popover API** (`popover`, `popovertarget`): top layer, light dismiss, one-open-at-a-time with
  `popover="auto"`. Widely supported.
- `inert` attribute for anything that must be non-interactive while an overlay is open.
- **CSS anchor positioning** (`anchor-name`, `position-anchor`, `position-try-fallbacks`) to tether
  popovers to their trigger with collision flipping — newer; keep a JS (e.g. Floating UI) or
  simple-position fallback where unsupported.
- `@starting-style` + `transition-behavior: allow-discrete` for enter/exit animation of
  dialogs/popovers; `closedby` on `<dialog>` for declarative light dismiss (newer — verify support).
- **View Transitions** for continuity between states/pages; **Speculation Rules** to prerender
  likely next pages (Chromium; harmless elsewhere).

```html
<button popovertarget="billing-help" aria-expanded="false">Billing details</button>
<div id="billing-help" popover>
  Invoices settle on the 1st of each month. <a href="/billing">View policy</a>
</div>
```

## 11. Review checklist

- [ ] Every click/tap/keypress shows a reaction within ~100ms.
- [ ] Loaders wait ~150–300ms before appearing and stay ≥ ~300ms once shown; button spinners keep button width.
- [ ] Skeletons match real geometry; no layout shift when content arrives.
- [ ] Waits over ~3s say what's happening; over ~10s have progress/steps and Cancel.
- [ ] Reversible destructive actions use Undo, not "Are you sure?".
- [ ] Irreversible ones use an alert dialog with friction matched to impact and verb-labelled buttons.
- [ ] No errors or action buttons in auto-dismissing toasts; a polite live region exists from page load.
- [ ] Hover-only tooltips contain only plain text; anything interactive is a click toggletip/popover.
- [ ] Modals: never stacked, focus trapped, background inert, Esc closes, focus returns to trigger, bottom sheet on mobile.
- [ ] Views cover: ideal, empty, loading, partial, error, offline, stale/syncing, permission-denied, overflow.
