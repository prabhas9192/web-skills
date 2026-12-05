# Functional Integrity: Buttons, Forms, URL State & Zero Dead Clicks (Track B)

A UI that scores 100 on visual layout still fails immediately if a button does nothing when clicked, a `<button>` inside a form accidentally submits it, typing an email flashes premature red errors, or pressing the browser Back button loses the user's place.

## 1. Buttons & Controls (#6 — Zero Dead Clicks)

1. **Every control must produce an observable `<100ms` delta:** Never render decorative `"Export"`, `"Filter"`, `"Learn more"`, or pagination buttons without working handlers. If a feature is out of scope, **subtract the button** rather than shipping a dead click.
2. **Always declare `type` on `<button>`:** Unspecified `<button>` defaults to `type="submit"` in HTML! Inside `<form>`, every tag pill, clear button, password toggle, disclosure trigger, or tab **must** use `<button type="button">`.
3. **Width-locked pending state + idempotency (`aria-busy="true"`):** Guard async handlers against double-clicks and lock width with a single-cell CSS grid stack so neighboring buttons never shift:
   ```css
   .btn-async { display: inline-grid; grid-template-areas: "stack"; align-items: center; justify-items: center; }
   .btn-async > * { grid-area: stack; }
   .btn-async[aria-busy="true"] .btn-label { visibility: hidden; }
   .btn-async:not([aria-busy="true"]) .btn-spinner { visibility: hidden; }
   ```
4. **`disabled` vs. `aria-disabled="true"`:**
   - Use native `disabled` when unavailability is self-evident (`"Undo"` with empty history, `"Prev"` on page 1).
   - Prefer leaving form Submit **enabled** and validating on click (focusing the first invalid field). If a primary action must be gated (`"Deploy"` awaiting required check), use `aria-disabled="true"` + `aria-describedby` reason + JS click guard so keyboard users can still Tab to it and learn why.
5. **Stateful toggles must update ARIA synchronously:** Filter chips/toggles flip `aria-pressed="true|false"`, switches flip `aria-checked`, disclosures flip `aria-expanded`, and tabs flip `aria-selected` + roving `tabindex`.

## 2. Forms, Autofill & Input Preservation (#7)

1. **"Punish late, reward early" validation state machine (Baymard):**
   - **Never** show invalid red borders on `input` while the user is typing into a field for the first time.
   - Validate on **`blur`** (once non-empty or touched) and on **`submit`**.
   - Once a field is marked invalid (`aria-invalid="true"`), validate on **`input`** so the error disappears **the instant** the user fixes it:
   ```js
   const touched = new Set();
   form.querySelectorAll('input, textarea, select').forEach((el) => {
     el.addEventListener('blur', () => { if (el.value.trim()) { touched.add(el); validateField(el); } });
     el.addEventListener('input', () => { if (touched.has(el) && el.getAttribute('aria-invalid') === 'true') validateField(el); });
   });
   ```
2. **Never misuse `<input type="number">` for identifiers (GOV.UK GDS rule):**
   - Use `type="number"` **only** for countable quantities/measurements (`seats`, `budget`, `quantity`).
   - For **credit cards, postal/ZIP codes, phone numbers, OTPs, PINs, account/routing IDs**, use `<input type="text" inputmode="numeric">` (or `type="tel"` for phone) and strip spaces/hyphens before validating — prevents scroll-wheel value corruption, stripped leading zeros (`02138`), and `1e5` notation.
3. **Programmatic `autocomplete` tokens (WCAG 2.1 SC 1.3.5):**
   - Always set canonical `autocomplete` on personal fields: `name`, `given-name`, `family-name`, `email`, `tel`, `username`, `current-password`, `new-password`, `one-time-code`, `organization`, `street-address`, `postal-code`, `country-name`, `cc-name`, `cc-number`, `cc-exp`, `cc-csc`.
   - Never block `paste` (`onpaste="return false"` is a WCAG 3.3.8 violation).
4. **Zero data loss:**
   - **Never** clear or `form.reset()` valid fields when validation or network submission fails.
   - Link each field error via `aria-describedby="<err-id>"` + `aria-invalid="true"`, and `focus()` the first invalid input on submit.
   - On multi-field forms (`>= 4` inputs), persist non-secret draft values in `sessionStorage` and clear only after confirmed success.

## 3. Navigation, URL State & Back-Button Integrity (#8)

1. **`<a href>` for destinations, `<button>` for actions:** Any control that navigates to a page, section, or external URL uses `<a href="...">` so `Cmd/Ctrl+Click`, middle-click, and `"Copy link"` work natively.
2. **URL as shareable state (`pushState` vs. `replaceState`):**
   - **`history.pushState`:** Primary tab changes, view switches, pagination pages, and URL-addressable detail drawers (`?case=devbot-hub`) — pressing **Back** undoes the step or closes the drawer!
   - **`history.replaceState`:** Debounced search queries (`?q=...`), sort toggles (`?sort=spend`), and filter chips — keeps the URL reloadable/shareable without creating a 20-step Back-button trap!
   - Always hydrate initial UI state from `new URLSearchParams(location.search)` on load AND register `window.addEventListener('popstate', syncStateFromUrl)` so Back/Forward updates the DOM cleanly.
3. **"Where am I?" orientation (active nav must actually move!):**
   - Set `aria-current="page"` on the active `<nav>` link (or `aria-current="step"` in wizards).
   - For single-page hash navigation (`#spotlight`, `#research`, `#campuses`, `#admissions`, `#directory`), update `aria-current="page"` synchronously on link click **and** on scroll/`hashchange` so the active pill never stays frozen on the first tab (`stuckNavLinks === 0` in `interaction-audit.mjs`).
   - Update `document.title` when switching primary SPA views (`<Section> · <App Name>`).

## 4. Exhaustive Automated Interaction Crawler (#9)

Run `interaction-audit.mjs` alongside `audit-run.mjs` to click **every** enabled interactive control in Headless Chrome and verify observable state deltas, form input preservation, and `popstate` Back-button safety:

```bash
node ~/.claude/skills/ui-refine/scripts/interaction-audit.mjs <file.html | http://...> --strict
```
