# Legal Disclosures, Captions, Licenses & Error Page Templates

## 1. Custom `404.html` / `500.html` / `maintenance.html` (§5)
- Always return real HTTP `404` status (never `200 OK` "soft 404"). Include site search or direct links back to `/`, top sections, and support contact.
- **`500.html`** / framework error boundary: apologize calmly without stack traces, offer retry + status-page/contact link, preserve brand shell.
- **`maintenance.html`**: serve HTTP `503 Service Unavailable` with `Retry-After` header and concrete expected restore window.

## 2. European Accessibility Act (EAA) Statement (§10 & §14)
Required for in-scope EU commercial SaaS, e-commerce, banking, and digital services from June 2025:
- **Standard claimed**: WCAG 2.1 Level AA (and EN 301 549 where applicable).
- **Status & date**: Partially / Fully Conformant, `<time datetime="YYYY-MM-DD">` review date.
- **Known limitations**: honest plain-language list + alternative accessible format/contact.
- **Feedback & enforcement**: direct email/phone (`a11y@...`), expected response SLA (<= 5 business days), plus national enforcement authority link.

## 3. Imprint / Impressum (§14 — DE / AT / CH Commercial Sites)
Required on business sites targeting Germany/Austria/Switzerland (`TMG §5` / `DDG §5`):
- Legal entity name & legal form (`Example GmbH`)
- Authorised representatives / Managing Directors
- Full physical street address (no P.O. Box only)
- Direct rapid electronic contact (email + phone/contact channel)
- Commercial register court + registration number + VAT ID (`USt-IdNr.`).

## 4. Age Restrictions & Children's Data (§14)
- If general consumer service not aimed at children: state minimum age cleanly (`13+` US/COPPA, `16` default or member-state age `13–16` under GDPR Art. 8, `18` under India DPDP without verifiable parental consent).
- Where a neutral age gate is needed, ask date/year of birth neutrally *without* nudging `"You must be 18 to continue"` (which encourages lying) and avoid persistent age-lockout traps on accidental typos before storage.

## 5. Third-Party Licenses & Attribution (`THIRD-PARTY-LICENSES.md`) (§14)
Document every external asset license before launch:
- Fonts (OFL-1.1 self-hosted Inter/Newsreader, or commercial font invoice seat count)
- Icons (MIT Lucide / Heroicons / Tabler — note attribution rules)
- Stock photography / illustrations (Unsplash / commercial license ID + creator attribution where CC-BY)
- Open-source packages (`npm` / `package-lock.json` reviewed for compatible permissive licenses).

## 6. Video Captions & Audio Transcripts (§10)
```html
<video controls width="960" height="540" poster="/video/demo-poster.jpg">
  <source src="/video/demo.mp4" type="video/mp4">
  <track kind="captions" src="/video/demo-en.vtt" srclang="en" label="English" default>
</video>
```
Silent decorative ambient background loops must set `muted loop playsinline aria-hidden="true"` without `controls` and respect `prefers-reduced-motion`.
