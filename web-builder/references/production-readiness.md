# Production readiness: performance, legal a11y, assets, commerce & security

Everything that separates a clean single-file prototype from software that survives real users, Core Web Vitals, WCAG 2.2 / EAA legal audits, checkout funnels, and global scale.

## Contents
1. Core Web Vitals, images & zero-FOWT hydration
2. WCAG 2.2 legal floor (beyond color contrast)
3. Headless primitives: when NOT to hand-roll
4. Asset & photography sourcing protocol
5. Baymard commercial UX (checkout, search, enterprise grids, auth)
6. Frontend security, privacy & dark-pattern compliance
7. SEO, print stylesheets & true localization (L10n)

---

## 1. Core Web Vitals, images & zero-FOWT hydration

Targets (75th-percentile real-user field data): **`LCP ≤ 2.5s`**, **`INP ≤ 200ms`**, **`CLS ≤ 0.1`**, **`TTFB ≤ 800ms`**.

- **Hero / LCP image:** Always set `fetchpriority="high"` and explicit `width`/`height` (or `aspect-ratio`), ship `AVIF`/`WebP` with responsive `srcset`/`sizes`, and **never** put `loading="lazy"` on an above-the-fold image. Lazy-load below-the-fold images only.
- **Zero Flash of Wrong Theme (FOWT) in SSR/SPA:** Set `data-theme` synchronously in a tiny inline `<head>` script before first paint — never wait for React/Vue hydration:
  ```html
  <script>
    (() => {
      const saved = localStorage.getItem('theme');
      const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    })();
  </script>
  ```
- **INP & bundle discipline:** Never import entire icon/chart barrels (`import * as Icons`); tree-shake or inline SVGs. Keep synchronous click/input handlers under `50ms` (chunk heavy work via `requestAnimationFrame` / `useTransition` / Web Workers).

---

## 2. WCAG 2.2 AA legal floor (EAA 2025 / ADA Title II)

Beyond 4.5:1 text contrast and 3:1 UI boundaries, enforce these routinely missed requirements:

- **Landmarks & document metadata:** `<html lang="en">`, one `<main>`, `<nav>` paired with a visually-hidden-until-focused `"Skip to main content"` link (`WCAG 2.4.1`, `3.1.1`), zero duplicate DOM `id`s.
- **Reflow & text scaling (`1.4.4`, `1.4.10`):** Use `rem` (never lock `html { font-size: 14px }` in px) so browser base font overrides scale to `200%` cleanly; zero horizontal page scroll down to **`320px`** viewport width (`1280px` at 400% zoom).
- **Focus Not Obscured (`2.4.11`):** Whenever a sticky/fixed header or bottom bar exists, set `html { scroll-padding-top: <headerHeight + 16px>; }` (and `scroll-padding-bottom` if a sticky footer exists) so `Tab` never scrolls focused controls behind chrome. On mobile (`≤480px`), unstick tall multi-row headers (`position: static`) or increase `scroll-padding-top` to match their wrapped height.
- **Windows High Contrast (`forced-colors: active`):** Never write `:focus-visible { outline: none; box-shadow: ... }` — `box-shadow` vanishes in `forced-colors`. Always pair `outline: 2px solid transparent; outline-offset: 2px;` with `box-shadow`.
- **Dragging Movements (`2.5.7`):** Every drag-and-drop kanban card, carousel, range slider, or split resizer must also work via single-pointer clicks (e.g. Move Up/Down menu items, stepper buttons).
- **Redundant Entry (`3.3.7`) & Accessible Auth (`3.3.8`):** Auto-populate previously entered session data; never block password paste or password managers; support passkeys / magic links; never lock login behind cognitive-puzzle CAPTCHAs without an accessible fallback.

---

## 3. Headless primitives: when NOT to hand-roll

Hand-coded AI dropdowns, date pickers, and comboboxes routinely fail roving focus, screen-reader announcements, and mobile touch edge cases.

| Build natively (HTML/CSS) | Use a battle-tested headless primitive |
|---|---|
| Buttons, links, cards, banners, badges, static tables, standard `<input>`, `<dialog>`, Popover API tooltips/toggletips, disclosure `<details>` | **Combobox / autocomplete**, **multi-select**, **date / date-range picker**, **rich-text editor**, **virtualized >500-row grid**, **drag-and-drop sortable tree**, **nested context menus** |

Preferred headless stacks by ecosystem: **Radix UI / Base UI / React Aria / Ariakit** (React), **Reka UI / Melt UI** (Vue/Svelte), **TanStack Table + TanStack Virtual** (large data grids). Style them exclusively with your own role tokens.

---

## 4. Asset & photography sourcing protocol

Never invent fake external URLs (`unsplash.com/photo-...` guesses 404 in production) or drop crude clip-art SVGs into photo-led websites:
1. **Use real user/project assets first** (check `public/`, `assets/`, or media URLs provided in the brief).
2. **Generate or source real assets** with matching aspect ratio, lighting, and tone when an image tool is available:
   - Lock media slots to standard aspect ratios (`21:9`, `16:10`, `16:9`, `4:3`, `1:1`) — never arbitrary raw ratios like `2592/1798`.
   - Photography/portraits use `object-fit: cover; object-position: center 35%` (avoid blind `top center` cropping); UI screenshots, infographics, and diagrams use `object-fit: contain` inside quiet-toned containers matched to the surface (never put a white-bg diagram inside an arbitrary grey card).
   - Multi-image grids align every sibling tile to an identical aspect ratio & rendered height.
   - Text-over-image overlays require a ~30% low-detail **quiet zone** or a solid high-contrast placard (`≥ 7:1`), never full-bleed muddy gradient washes over busy textures or AI-baked fake image headers/footers.
3. **Icons:** Inline `currentColor` SVGs from **one** consistent library (Lucide, Phosphor, Heroicons, Tabler); never OS emoji.
4. **When no real photography is available:** Do not fake a photo gallery with empty grey boxes. Pivot the layout to a crisp **typographic, interactive UI-slice, or Swiss-grid** treatment that looks complete without stock filler; use clean initials avatars for missing user photos.

---

## 5. Baymard commercial UX essentials

- **Checkout & payment forms:** Target ≤12–14 total form elements (7–8 inputs). Offer **Guest Checkout first** (offer account creation *after* purchase). Auto-format credit card spaces and accept pasted spaces/hyphens cleanly. Explain *why* sensitive fields like phone or DOB are requested (*"For delivery SMS updates only"*). Disclose shipping/taxes upfront — never surprise users on the final step.
- **Search & faceted discovery:** Debounce search-as-you-type (~200–300ms), show facet item counts, reflect active filters/sort/page in the URL, provide one-click `"Clear all"`, and prefer **numbered pagination or "Load more"** over endless infinite scroll so users can reach the footer and keep Back-button scroll position.
- **Enterprise data grids:** Support server-side sort/filter, resizable/pinned key columns, multi-page bulk selection banner (*"25 selected on this page — Select all 1,284 matching?"*), and CSV export.
- **Session expiry recovery:** If auth expires while a user is filling a form or editing, open an inline re-auth modal that preserves all unsaved local draft state — never redirect to `/login` and wipe their work.

---

## 6. Security, privacy & dark-pattern compliance

- **XSS & external links:** Never render untrusted HTML/SVG/markdown raw — sanitize with `DOMPurify` (or safe markdown AST rendering). Put `rel="noopener noreferrer"` on `target="_blank"` links.
- **Symmetric consent, GPC & zero pre-consent leaks (GDPR / CPRA / India DPDP — full guide in `references/cookies-consent-and-privacy.md`):** Never load Google Fonts CDNs, analytics scripts, or YouTube/Map iframes before affirmative consent; honor `navigator.globalPrivacyControl === true` automatically; make Layer-1 *"Reject all"* equal in size/weight to *"Accept all"* with unchecked optional toggles and a persistent footer *"Cookie settings"* + *"Privacy Policy"* link; never store JWTs/tokens in `localStorage`, and wrap Web Storage in `try / catch` for private browsing. Cancellation flows must be as direct and legible as signup.
- **Secrets & OTP inputs:** Mask API keys/secrets with explicit click-to-reveal and auto-clearing copy feedback; use `autocomplete="one-time-code"` and `inputmode="numeric"` on 2FA inputs; never place PII or tokens in URL query parameters.

---

## 7. SEO, print stylesheets & true localization (L10n)

- **Public website SEO & sharing:** Semantic `<article>`/`<section>`/`<time datetime>`, unique `<title>` and `<meta name="description">`, canonical `<link rel="canonical">`, Open Graph (`og:title`, `og:description`, `og:image` `1200×630`) + JSON-LD structured data (`Organization`, `Product`, `Article`, `FAQPage`), and crawlable SSR/static HTML (not an empty client-only `<div id="root">`).
- **Print (`@media print`):** For invoices, receipts, tickets, and reports, hide nav/sidebars/buttons, force white background + crisp dark ink (`#111`), set `break-inside: avoid` on rows/cards, and expand scrollable tables cleanly.
- **Real L10n stress:** Design buttons, tabs, and nav labels to survive **+40% text expansion** (German/Finnish/Russian) without overflowing or clipping; accept single-field `"Full name"` (many cultures don't use First/Last); keep postal codes alphanumeric (not `type="number"`); store UTC and label displayed timezones explicitly (`14:30 IST`).
